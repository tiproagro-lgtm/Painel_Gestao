// 1.19.0: CAPTCHA próprio da tela de login e de "Esqueci minha senha".
// O código (5 algarismos) é desenhado aqui no servidor como imagem PNG, com traços tortos e ruído,
// e só o servidor sabe a resposta. Não depende de serviço externo, chave ou biblioteca nova.
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { crc32, deflateSync } from 'node:zlib';

const LENGTH = 5;
const TTL = 5 * 60 * 1000;
const MAX_PENDING = 5000;
const WIDTH = 400;
const HEIGHT = 120;

// Algarismos desenhados à mão numa grade de 20 × 30 (M = mover, L = reta, C = curva).
const GLYPHS = {
  0: 'M10 2 C1 2 1 28 10 28 C19 28 19 2 10 2',
  1: 'M4 8 L11 2 L11 28 M5 28 L17 28',
  2: 'M3 8 C3 0 17 0 17 8 C17 15 3 20 3 28 L17 28',
  3: 'M3 5 C6 0 17 0 16 8 C15 13 10 14 8 14 C14 14 18 17 17 22 C16 30 5 30 3 25',
  4: 'M14 28 L14 2 L2 20 L18 20',
  5: 'M17 2 L4 2 L3 13 C8 10 17 11 17 19 C17 28 6 30 3 25',
  6: 'M15 3 C8 0 3 8 3 18 C3 30 17 30 17 20 C17 12 6 12 3 18',
  7: 'M3 2 L17 2 L8 28',
  8: 'M10 14 C2 13 3 2 10 2 C17 2 18 13 10 14 C1 15 2 28 10 28 C18 28 19 15 10 14',
  9: 'M17 12 C14 18 3 18 3 10 C3 0 17 0 17 10 C17 20 13 28 5 27'
};

const rand = (min, max) => min + (randomInt(0, 1_000_000) / 1_000_000) * (max - min);

// Converte o desenho em linhas (as curvas viram 16 retas) já com uma pequena variação em cada ponto.
function strokes(path, jitter) {
  const tokens = path.match(/[MLC]|-?\d+(\.\d+)?/g);
  const lines = [];
  let line;
  let at;
  const point = () => [Number(tokens[i++]) + rand(-jitter, jitter), Number(tokens[i++]) + rand(-jitter, jitter)];
  let i = 0;
  while (i < tokens.length) {
    const command = tokens[i++];
    if (command === 'M') {
      at = point();
      line = [at];
      lines.push(line);
    } else if (command === 'L') {
      at = point();
      line.push(at);
    } else {
      const [a, b, c] = [point(), point(), point()];
      for (let step = 1; step <= 16; step++) {
        const t = step / 16;
        const u = 1 - t;
        line.push([u * u * u * at[0] + 3 * u * u * t * a[0] + 3 * u * t * t * b[0] + t * t * t * c[0],
          u * u * u * at[1] + 3 * u * u * t * a[1] + 3 * u * t * t * b[1] + t * t * t * c[1]]);
      }
      at = c;
    }
  }
  return lines;
}

function canvas() {
  const pixels = new Float32Array(WIDTH * HEIGHT * 3);
  const base = [rand(238, 250), rand(242, 252), rand(236, 248)];
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const k = (y * WIDTH + x) * 3;
      const shade = Math.round(6 * Math.sin(x / 37 + y / 23) - 3);
      pixels[k] = base[0] + shade;
      pixels[k + 1] = base[1] + shade;
      pixels[k + 2] = base[2] + shade;
    }
  }
  return pixels;
}

// Desenha uma reta grossa com borda suavizada (cobertura pela distância do pixel até o segmento).
function segment(pixels, [x1, y1], [x2, y2], width, color, opacity = 1) {
  const r = width / 2;
  const minX = Math.max(0, Math.floor(Math.min(x1, x2) - r - 1));
  const maxX = Math.min(WIDTH - 1, Math.ceil(Math.max(x1, x2) + r + 1));
  const minY = Math.max(0, Math.floor(Math.min(y1, y2) - r - 1));
  const maxY = Math.min(HEIGHT - 1, Math.ceil(Math.max(y1, y2) + r + 1));
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length2 = dx * dx + dy * dy || 1;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / length2));
      const distance = Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
      const alpha = Math.max(0, Math.min(1, r + 0.5 - distance)) * opacity;
      if (!alpha) continue;
      const k = (y * WIDTH + x) * 3;
      // Mantém o mais escuro: traços que se cruzam não somam opacidade.
      for (let c = 0; c < 3; c++) pixels[k + c] = Math.min(pixels[k + c], pixels[k + c] * (1 - alpha) + color[c] * alpha);
    }
  }
}

function polyline(pixels, points, width, color, opacity) {
  for (let i = 1; i < points.length; i++) segment(pixels, points[i - 1], points[i], width, color, opacity);
}

const palette = () => [[rand(10, 40), rand(70, 110), rand(40, 70)], [rand(30, 60), rand(40, 70), rand(60, 100)],
  [rand(80, 110), rand(40, 60), rand(20, 40)], [rand(20, 45), rand(25, 45), rand(25, 45)]][randomInt(0, 4)];

function draw(code) {
  const pixels = canvas();
  // Onda que entorta a imagem inteira, diferente a cada desafio.
  const wave = { ax: rand(3, 7), fx: rand(14, 24), px: rand(0, 6), ay: rand(3, 6), fy: rand(30, 50), py: rand(0, 6) };
  const warp = ([x, y]) => [x + wave.ax * Math.sin(y / wave.fx + wave.px), y + wave.ay * Math.sin(x / wave.fy + wave.py)];

  for (let n = 0; n < 4; n++) {
    const y0 = rand(10, HEIGHT - 10);
    const points = [];
    const amplitude = rand(8, 28);
    const frequency = rand(30, 90);
    const phase = rand(0, 6);
    const slope = rand(-0.15, 0.15);
    for (let x = -10; x <= WIDTH + 10; x += 8) points.push([x, y0 + slope * x + amplitude * Math.sin(x / frequency + phase)]);
    polyline(pixels, points.map(warp), rand(1.5, 3.2), palette(), rand(0.45, 0.8));
  }

  const slot = (WIDTH - 40) / code.length;
  [...code].forEach((digit, index) => {
    const scale = rand(2.4, 2.9);
    const angle = rand(-0.38, 0.38);
    const skew = rand(-0.25, 0.25);
    const cx = 20 + slot * (index + 0.5) + rand(-8, 8);
    const cy = HEIGHT / 2 + rand(-6, 6);
    const color = palette();
    const width = rand(5.5, 8);
    for (const line of strokes(GLYPHS[digit], 1.1)) {
      const points = line.map(([x, y]) => {
        const gx = (x - 10 + skew * (y - 15)) * scale * rand(0.97, 1.03);
        const gy = (y - 15) * scale;
        return warp([cx + gx * Math.cos(angle) - gy * Math.sin(angle), cy + gx * Math.sin(angle) + gy * Math.cos(angle)]);
      });
      polyline(pixels, points, width, color, 1);
    }
  });

  for (let n = 0; n < 2; n++) {
    const points = [];
    const y0 = rand(25, HEIGHT - 25);
    const amplitude = rand(10, 22);
    const frequency = rand(25, 60);
    const phase = rand(0, 6);
    for (let x = rand(0, 60); x <= WIDTH - rand(0, 60); x += 6) points.push([x, y0 + amplitude * Math.sin(x / frequency + phase)]);
    polyline(pixels, points.map(warp), rand(2, 3), palette(), 0.9);
  }
  for (let n = 0; n < 140; n++) {
    const x = rand(0, WIDTH);
    const y = rand(0, HEIGHT);
    segment(pixels, [x, y], [x + rand(-2, 2), y + rand(-2, 2)], rand(1.5, 3.5), palette(), rand(0.3, 0.8));
  }
  return png(pixels);
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function png(pixels) {
  const raw = Buffer.alloc((WIDTH * 3 + 1) * HEIGHT);
  for (let y = 0; y < HEIGHT; y++) {
    const row = y * (WIDTH * 3 + 1);
    raw[row] = 0;
    for (let i = 0; i < WIDTH * 3; i++) raw[row + 1 + i] = Math.max(0, Math.min(255, Math.round(pixels[y * WIDTH * 3 + i])));
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(WIDTH, 0);
  header.writeUInt32BE(HEIGHT, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

export function captcha() {
  // Desafios pendentes ficam só na memória: cada um vale uma tentativa e expira em 5 minutos.
  const pending = new Map();
  const sweep = () => {
    const now = Date.now();
    for (const [id, entry] of pending) {
      if (entry.expires <= now) pending.delete(id);
    }
    // Limite de memória: descarta os mais antigos (o Map guarda a ordem de criação).
    for (const id of pending.keys()) {
      if (pending.size < MAX_PENDING) break;
      pending.delete(id);
    }
  };
  setInterval(sweep, 60_000).unref();

  return {
    create() {
      sweep();
      const code = Array.from({ length: LENGTH }, () => randomInt(0, 10)).join('');
      const id = randomBytes(18).toString('base64url');
      pending.set(id, { code, expires: Date.now() + TTL });
      return { id, imagem: `data:image/png;base64,${draw(code).toString('base64')}` };
    },
    // Retorna true só para a resposta certa de um desafio válido; o desafio é descartado em qualquer caso.
    check(id, answer) {
      if (typeof id !== 'string' || typeof answer !== 'string' || id.length > 64) return false;
      const entry = pending.get(id);
      pending.delete(id);
      const typed = answer.replace(/\s+/g, '');
      if (!entry || entry.expires <= Date.now() || !/^\d+$/.test(typed) || typed.length !== entry.code.length) return false;
      return timingSafeEqual(Buffer.from(typed), Buffer.from(entry.code));
    }
  };
}
