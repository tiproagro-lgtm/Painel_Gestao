// Gerador de planilhas .xlsx (Office Open XML) sem dependências.
// Monta o pacote ZIP no próprio navegador e devolve um Blob pronto para download.
// Uso: Xlsx.gerar({aba, titulo, subtitulo, colunas:[{nome, largura, tipo}], linhas:[[...]]})
// tipos de coluna: 'texto' (padrão), 'data' (AAAA-MM-DD), 'pct' (0–100), 'numero', 'status'.
(function () {
  'use strict';
  const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const enc = new TextEncoder();

  // Remove caracteres que o XML não aceita e escapa os especiais.
  function esc(valor) {
    return String(valor ?? '')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // Nome de coluna da planilha: 0 → A, 26 → AA.
  function letra(i) {
    let s = '';
    for (i += 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
    return s;
  }

  // Data AAAA-MM-DD → número de série do Excel (dias desde 30/12/1899).
  function serial(data) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(data || ''));
    if (!m) return null;
    return Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 86400000);
  }

  // Estilos (índices de cellXfs abaixo).
  const S = { titulo: 1, subtitulo: 2, cabecalho: 3, texto: 4, data: 5, pct: 6, numero: 7,
    concluida: 8, atrasada: 9, andamento: 10, cancelada: 11, centro: 12 };
  const STATUS = { 'Concluída': S.concluida, 'Concluído': S.concluida, 'Atrasada': S.atrasada,
    'Em andamento': S.andamento, 'Cancelada': S.cancelada, 'Cancelado': S.cancelada };

  const estilos = XML + `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts>
<fonts count="6">
<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="14"/><color rgb="FF00703C"/><name val="Calibri"/><family val="2"/></font>
<font><i/><sz val="10"/><color rgb="FF5F6B7A"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FF1F2937"/><name val="Calibri"/><family val="2"/></font>
<font><sz val="11"/><color rgb="FF1F2937"/><name val="Calibri"/><family val="2"/></font>
</fonts>
<fills count="7">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF00703C"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE5F5EC"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFFDE2E1"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE3ECFD"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFEEF0F4"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color rgb="FFD5DBE1"/></left><right style="thin"><color rgb="FFD5DBE1"/></right><top style="thin"><color rgb="FFD5DBE1"/></top><bottom style="thin"><color rgb="FFD5DBE1"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="13">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="5" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="164" fontId="5" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>
<xf numFmtId="9" fontId="5" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>
<xf numFmtId="0" fontId="5" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>
<xf numFmtId="0" fontId="4" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>
<xf numFmtId="0" fontId="4" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>
<xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>
<xf numFmtId="0" fontId="4" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>
<xf numFmtId="0" fontId="5" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top" wrapText="1"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

  function celTexto(ref, valor, estilo) {
    const t = esc(valor);
    return t ? `<c r="${ref}" s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${t}</t></is></c>` : `<c r="${ref}" s="${estilo}"/>`;
  }
  function celNumero(ref, n, estilo) {
    return Number.isFinite(n) ? `<c r="${ref}" s="${estilo}"><v>${n}</v></c>` : `<c r="${ref}" s="${estilo}"/>`;
  }

  function celula(ref, valor, tipo) {
    if (tipo === 'data') { const n = serial(valor); return n === null ? celTexto(ref, valor, S.data) : celNumero(ref, n, S.data); }
    if (tipo === 'pct') { const n = Number(valor); return celNumero(ref, valor === '' || valor == null || !Number.isFinite(n) ? NaN : n / 100, S.pct); }
    if (tipo === 'numero') { const n = Number(valor); return valor === '' || valor == null ? `<c r="${ref}" s="${S.numero}"/>` : Number.isFinite(n) ? celNumero(ref, n, S.numero) : celTexto(ref, valor, S.numero); }
    if (tipo === 'status') return celTexto(ref, valor, STATUS[valor] || S.centro);
    if (tipo === 'centro') return celTexto(ref, valor, S.centro);
    return celTexto(ref, valor, S.texto);
  }

  function planilha({ titulo, subtitulo, colunas, linhas }) {
    const ultima = letra(colunas.length - 1);
    const rows = [];
    let r = 0;
    if (titulo) { r++; rows.push(`<row r="${r}" ht="22" customHeight="1">${celTexto('A' + r, titulo, S.titulo)}</row>`); }
    if (subtitulo) { r++; rows.push(`<row r="${r}">${celTexto('A' + r, subtitulo, S.subtitulo)}</row>`); }
    if (r) r++;
    const cab = ++r;
    rows.push(`<row r="${cab}" ht="24" customHeight="1">${colunas.map((c, i) => celTexto(letra(i) + cab, c.nome, S.cabecalho)).join('')}</row>`);
    for (const linha of linhas) {
      r++;
      rows.push(`<row r="${r}">${colunas.map((c, i) => celula(letra(i) + r, linha[i], c.tipo)).join('')}</row>`);
    }
    const cols = colunas.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.largura || 14}" customWidth="1"/>`).join('');
    const merges = [titulo && 1, subtitulo && (titulo ? 2 : 1)].filter(Boolean)
      .map((n) => `<mergeCell ref="A${n}:${ultima}${n}"/>`);
    return XML + `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<dimension ref="A1:${ultima}${Math.max(r, 1)}"/>
<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${cab}" topLeftCell="A${cab + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${cab + 1}" sqref="A${cab + 1}"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols>${cols}</cols>
<sheetData>${rows.join('')}</sheetData>
${linhas.length ? `<autoFilter ref="A${cab}:${ultima}${r}"/>` : ''}
${merges.length ? `<mergeCells count="${merges.length}">${merges.join('')}</mergeCells>` : ''}
<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>
<pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;
  }

  // ---- ZIP (método "stored", sem compressão) ----
  const CRC = new Uint32Array(256).map((_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(arquivos) {
    const partes = [], central = [];
    let offset = 0;
    const agora = new Date();
    const hora = (agora.getHours() << 11) | (agora.getMinutes() << 5) | (agora.getSeconds() >> 1);
    const dia = ((agora.getFullYear() - 1980) << 9) | ((agora.getMonth() + 1) << 5) | agora.getDate();
    for (const [nome, conteudo] of arquivos) {
      const n = enc.encode(nome), d = enc.encode(conteudo), crc = crc32(d);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, hora, true); h.setUint16(12, dia, true); h.setUint32(14, crc, true);
      h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true); h.setUint16(28, 0, true);
      partes.push(h, n, d);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(10, 0, true); c.setUint16(12, hora, true); c.setUint16(14, dia, true); c.setUint32(16, crc, true);
      c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, n.length, true);
      c.setUint32(42, offset, true);
      central.push(c, n);
      offset += 30 + n.length + d.length;
    }
    const tamCentral = central.reduce((s, p) => s + p.byteLength, 0);
    const fim = new DataView(new ArrayBuffer(22));
    fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true);
    fim.setUint32(12, tamCentral, true); fim.setUint32(16, offset, true);
    return new Blob([...partes, ...central, fim], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  // Nome de aba: até 31 caracteres, sem : \ / ? * [ ]
  function nomeAba(nome) {
    return (String(nome || 'Planilha').replace(/[:\\/?*[\]]/g, ' ').trim() || 'Planilha').slice(0, 31);
  }

  function gerar(opcoes) {
    const aba = esc(nomeAba(opcoes.aba));
    const criado = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const extras = (opcoes.titulo ? 1 : 0) + (opcoes.subtitulo ? 1 : 0);
    const cab = extras ? extras + 2 : 1, col = letra(opcoes.colunas.length - 1);
    const filtro = opcoes.linhas.length ? `$A$${cab}:$${col}$${cab + opcoes.linhas.length}` : '';
    return zip([
      ['[Content_Types].xml', XML + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`],
      ['_rels/.rels', XML + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`],
      ['docProps/core.xml', XML + `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(opcoes.titulo || aba)}</dc:title><dc:creator>Painel de Gestão</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${criado}</dcterms:created></cp:coreProperties>`],
      ['docProps/app.xml', XML + `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Painel de Gestão</Application></Properties>`],
      ['xl/workbook.xml', XML + `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets><sheet name="${aba}" sheetId="1" r:id="rId1"/></sheets>${filtro ? `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${aba.replace(/'/g, "''")}'!${filtro}</definedName></definedNames>` : ''}</workbook>`],
      ['xl/_rels/workbook.xml.rels', XML + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', estilos],
      ['xl/worksheets/sheet1.xml', planilha(opcoes)],
    ]);
  }

  function baixar(blob, nomeArquivo) {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = nomeArquivo; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  window.Xlsx = { gerar, baixar, nomeArquivo: (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 60) };
})();
