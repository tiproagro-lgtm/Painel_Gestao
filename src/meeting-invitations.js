import nodemailer from 'nodemailer';
import { DateTime } from 'luxon';
import { emailPattern, HttpError } from './state.js';
import { calendarReplies } from './calendar-replies.js';

const zone = process.env.TZ || 'America/Fortaleza';
const maxAttempts = 5;
const minute = 60_000;

export function smtpConfig() {
  const host = process.env.SMTP_HOST?.trim();
  const from = process.env.SMTP_FROM?.trim();
  if (!host && !from) return null;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !from || !emailPattern.test(from) || !Number.isInteger(port) || port < 1 || port > 65535 ||
      Boolean(user) !== Boolean(pass)) {
    console.error('Configuração SMTP incompleta ou inválida. Convites e e-mails de acesso não serão enviados.');
    return null;
  }
  const local = ['127.0.0.1', '::1', 'localhost'].includes(host);
  const secure = port === 465;
  const ignoreTLS = !secure && local && process.env.SMTP_LOCAL_SEM_TLS === '1';
  return { from, transport: nodemailer.createTransport({
    host, port, secure, ignoreTLS, requireTLS: !secure && !ignoreTLS, auth: user ? { user, pass } : undefined,
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: minute,
    disableFileAccess: true, disableUrlAccess: true
  }) };
}

const icalText = (value) => String(value).replace(/[\\;,\n\r\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,
  (char) => ({ '\\': '\\\\', ';': '\\;', ',': '\\,', '\n': '\\n', '\r': '' })[char] ?? '');
const stamp = (date) => date.toUTC().toFormat("yyyyMMdd'T'HHmmss'Z'");
const mailto = (address) => 'mailto:' + encodeURIComponent(address).replace('%40', '@');

function fold(line) {
  let bytes = 0;
  let result = '';
  for (const char of line) {
    const size = Buffer.byteLength(char);
    if (bytes + size > 75) {
      result += '\r\n ';
      bytes = 1;
    }
    result += char;
    bytes += size;
  }
  return result;
}

export function invitation(job, meeting, state, smtp, start, end, to, calendarUid) {
  const organizer = state.users.find((user) => user.id === meeting.organizador);
  const participants = meeting.participantes.map((person) => state.users.find((user) => user.id === person.uid));
  const project = state.projetos.find((item) => item.id === meeting.projetoId);
  const fromURI = mailto(smtp.from);
  const calendarOrganizer = calendarUid ? fromURI : mailto(organizer.email);
  const sentBy = !calendarUid && smtp.from.toLowerCase() !== organizer.email.toLowerCase() ? ';SENT-BY="' + fromURI + '"' : '';
  const text = [
    'Reunião: ' + meeting.titulo,
    'Tipo: ' + meeting.tipo,
    'Início: ' + start.toFormat('dd/MM/yyyy HH:mm') + ' (' + zone + ')',
    'Término: ' + end.toFormat('dd/MM/yyyy HH:mm') + ' (' + zone + ')',
    'Duração: ' + meeting.duracao + ' min',
    'Local ou link: ' + (meeting.local || 'A definir'),
    'Organizador: ' + organizer.nome + ' <' + organizer.email + '>',
    'Participantes: ' + participants.map((person) => person.nome).join(', '),
    project && 'Projeto: ' + project.nome,
    meeting.recorrencia && 'Recorrência no portal: ' + meeting.recorrencia,
    '\nPauta\n' + (meeting.pauta || 'A definir')
  ].filter(Boolean).join('\n');
  let url;
  try {
    const parsed = new URL(meeting.local);
    if (['https:', 'http:'].includes(parsed.protocol)) url = parsed.href;
  } catch {}
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Painel de Gestao//Reunioes//PT-BR', 'METHOD:REQUEST',
    'BEGIN:VEVENT', 'UID:' + (calendarUid || meeting.id + '@painel-do-gestor'), 'SEQUENCE:0',
    'DTSTAMP:' + stamp(DateTime.fromMillis(job.queued_at)), 'DTSTART:' + stamp(start), 'DTEND:' + stamp(end),
    'SUMMARY:' + icalText(meeting.titulo), 'LOCATION:' + icalText(meeting.local),
    'DESCRIPTION:' + icalText(text), 'ORGANIZER' + sentBy + ':' + calendarOrganizer,
    url && 'URL:' + url,
    ...participants.filter((person) => mailto(person.email) !== calendarOrganizer && person.id !== organizer.id)
      .map((person) => 'ATTENDEE;RSVP=TRUE;PARTSTAT=NEEDS-ACTION:' + mailto(person.email)),
    'STATUS:CONFIRMED', 'END:VEVENT', 'END:VCALENDAR'
  ];
  // O organizador pode ser o único destinatário. REQUEST exige pelo menos um ATTENDEE.
  if (participants.every((person) => person.id === organizer.id) || (calendarUid && mailto(organizer.email) !== fromURI)) {
    lines.splice(-3, 0, 'ATTENDEE;RSVP=FALSE;PARTSTAT=ACCEPTED:' + mailto(organizer.email));
  }
  return {
    from: { name: 'Painel de Gestão', address: smtp.from }, to: { name: to.nome, address: to.email },
    replyTo: { name: organizer.nome, address: organizer.email }, subject: 'Convite: ' + meeting.titulo.replace(/\s+/g, ' ').trim(),
    messageId: '<convite-' + (calendarUid ? 'rsvp-' : '') + meeting.id + '-' + job.id + '-' + job.queued_at + '@' + smtp.from.split('@').at(-1) + '>',
    text, icalEvent: { method: 'REQUEST', filename: 'convite.ics', content: lines.filter(Boolean).map(fold).join('\r\n') + '\r\n' }
  };
}

// As tabelas meeting_invites, calendar_replies e calendar_mail_cursor são criadas em db.js.
export async function meetingInvitations(db, workspace, demo) {
  const smtp = demo ? null : smtpConfig();
  const user = process.env.SMTP_USER?.trim().toLowerCase();
  const calendarAuth = smtp && process.env.CALENDAR_RSVP !== '0' && process.env.SMTP_HOST?.trim() === 'smtp.gmail.com' &&
    user === smtp.from.toLowerCase() && process.env.SMTP_PASS ? { user, pass: process.env.SMTP_PASS } : null;
  const replies = calendarReplies(db, calendarAuth);
  const statement = (sql, method = 'run') => ({ [method]: (...params) => db[method](sql, ...params) });
  const add = statement(`INSERT INTO meeting_invites (meeting_id, uid, queued_at, next_attempt) VALUES (?, ?, ?, ?)
    ON CONFLICT(meeting_id,uid) DO UPDATE SET queued_at=excluded.queued_at,next_attempt=excluded.next_attempt,attempts=0,
    status='pendente',calendar_uid=NULL,calendar_recipient=NULL`);
  const remove = statement('DELETE FROM meeting_invites WHERE meeting_id=? AND uid=?');
  const claim = statement(`UPDATE meeting_invites SET next_attempt=?, attempts=attempts+1 WHERE id=(
    SELECT id FROM meeting_invites WHERE status='pendente' AND next_attempt<=? ORDER BY next_attempt, id LIMIT 1
    FOR UPDATE SKIP LOCKED
  ) RETURNING *`, 'get');
  const finish = statement('UPDATE meeting_invites SET status=?, next_attempt=? WHERE id=? AND queued_at=? AND attempts=?');
  const grouped = statement('SELECT meeting_id, status, count(*) AS total FROM meeting_invites GROUP BY meeting_id,status', 'all');
  const track = statement('UPDATE meeting_invites SET calendar_uid=?,calendar_recipient=? WHERE id=? AND queued_at=? AND attempts=?');
  const legacy = statement("SELECT DISTINCT meeting_id FROM meeting_invites WHERE status='enviado' AND calendar_uid IS NULL", 'all');
  const requeue = statement(`UPDATE meeting_invites SET status='pendente',queued_at=?,next_attempt=?,attempts=0
    WHERE meeting_id=? AND status='enviado' AND calendar_uid IS NULL`);

  async function enqueue(before, after) {
    if (demo) return;
    const prior = new Map(before.reunioes.map((meeting) => [meeting.id, new Set(meeting.participantes.map((person) => person.uid))]));
    const now = Date.now();
    for (const meeting of after.reunioes) {
      const old = prior.get(meeting.id) ?? new Set();
      for (const { uid } of meeting.participantes) {
        if (!old.delete(uid)) await add.run(meeting.id, uid, now, now);
      }
      for (const uid of old) { await remove.run(meeting.id, uid); await replies.drop(meeting.id, uid); }
      prior.delete(meeting.id);
    }
    for (const [id, users] of prior) for (const uid of users) { await remove.run(id, uid); await replies.drop(id, uid); }
  }

  async function status(current) {
    const visible = new Set(current.state.reunioes.filter((meeting) =>
      ['Administrador', 'Gestor'].includes(current.user.perfil) || meeting.organizador === current.user.id).map((meeting) => meeting.id));
    const counts = Object.create(null);
    for (const row of await grouped.all()) {
      if (visible.has(row.meeting_id)) {
        counts[row.meeting_id] ??= {};
        counts[row.meeting_id][row.status] = row.total;
      }
    }
    return { emailConvites: Boolean(smtp), convites: counts, fusoReunioes: zone,
      respostasCalendario: await replies.status(current.state),
      convitesAntigos: replies.enabled ? (await legacy.all()).map((row) => row.meeting_id).filter((id) => visible.has(id)) : [] };
  }

  async function resend(current, id) {
    const meeting = current.state.reunioes.find((item) => item.id === id);
    if (!meeting) throw new HttpError(404, 'Reunião não encontrada.');
    if (!['Administrador', 'Gestor'].includes(current.user.perfil) &&
        (current.user.perfil !== 'Membro' || meeting.organizador !== current.user.id)) {
      throw new HttpError(403, 'Seu perfil não permite reenviar os convites.');
    }
    if (!replies.enabled) throw new HttpError(422, 'O retorno de calendário está desativado.');
    const now = Date.now();
    const end = DateTime.fromISO(meeting.data + 'T' + meeting.hora, { zone }).plus({ minutes: meeting.duracao });
    if (!end.isValid || end.toMillis() <= now) throw new HttpError(422, 'A reunião já terminou.');
    if (!(await requeue.run(now, now, id)).changes) throw new HttpError(409, 'Não há convites antigos para reenviar.');
  }

  let running = false;
  async function deliver() {
    if (running) return;
    running = true;
    try {
      const now = Date.now();
      const job = await claim.get(now + 5 * minute, now);
      if (!job) return;
      if (job.attempts > maxAttempts) {
        await finish.run('falhou', 0, job.id, job.queued_at, job.attempts);
        return;
      }
      const state = JSON.parse((await workspace()).data);
      const meeting = state.reunioes.find((item) => item.id === job.meeting_id);
      const recipient = state.users.find((user) => user.id === job.uid && user.ativo);
      const start = meeting && DateTime.fromISO(meeting.data + 'T' + meeting.hora, { zone });
      const end = start?.plus({ minutes: meeting.duracao });
      if (!meeting || !recipient || !meeting.participantes.some((person) => person.uid === job.uid) || end?.toMillis() <= now) {
        await finish.run('expirado', 0, job.id, job.queued_at, job.attempts);
        return;
      }
      try {
        if (!start.isValid || start.toFormat("yyyy-MM-dd'T'HH:mm") !== meeting.data + 'T' + meeting.hora) {
          await finish.run('falhou', 0, job.id, job.queued_at, job.attempts);
          return;
        }
        const calendarUid = job.calendar_uid || (replies.enabled ? meeting.id + '@calendario.painel-do-gestor' : null);
        if (calendarUid) await track.run(calendarUid, recipient.email.toLowerCase(), job.id, job.queued_at, job.attempts);
        await smtp.transport.sendMail(invitation(job, meeting, state, smtp, start, end, recipient, calendarUid));
        await finish.run('enviado', 0, job.id, job.queued_at, job.attempts);
      } catch (error) {
        const retry = job.attempts < maxAttempts && !(error.responseCode >= 500 && error.responseCode < 600);
        await finish.run(retry ? 'pendente' : 'falhou', retry ? Date.now() + minute * 2 ** (job.attempts - 1) : 0,
          job.id, job.queued_at, job.attempts);
        console.error('Falha no envio de convite da reunião ' + job.meeting_id + ' (' + (error.code || 'SMTP') + ').');
      }
    } finally {
      running = false;
    }
  }

  function start() {
    if (smtp) setInterval(() => deliver().catch((error) => console.error('Erro na fila de convites.', error.code)), 1000).unref();
    replies.start();
  }
  return { enqueue, status, resend, start };
}
