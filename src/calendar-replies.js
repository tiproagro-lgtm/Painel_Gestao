import ICAL from 'ical.js';
import { ImapFlow } from 'imapflow';

const maxBytes = 128 * 1024;
const choices = new Map([['ACCEPTED', 'Aceitou'], ['TENTATIVE', 'Talvez'], ['DECLINED', 'Recusou']]);

function calendarAddress(value) {
  if (typeof value !== 'string' || !/^mailto:/i.test(value)) return '';
  try { return decodeURIComponent(value.slice(7)).trim().toLowerCase(); }
  catch { return ''; }
}

export function parseCalendarReply(content, sender, organizer, received) {
  try {
    const calendar = new ICAL.Component(ICAL.parse(content.toString('utf8').replace(/^\uFEFF/, '')));
    if (calendar.name !== 'vcalendar' || String(calendar.getFirstPropertyValue('method')).toUpperCase() !== 'REPLY') return null;
    const events = calendar.getAllSubcomponents('vevent');
    if (events.length !== 1) return null;
    const event = events[0];
    const uid = event.getFirstPropertyValue('uid');
    if (typeof uid !== 'string' || !/^[a-z][a-z0-9-]{0,60}@calendario\.painel-do-gestor$/.test(uid) ||
        event.hasProperty('recurrence-id') || Number(event.getFirstPropertyValue('sequence') || 0) !== 0 ||
        calendarAddress(event.getFirstPropertyValue('organizer')) !== organizer) return null;
    const attendee = event.getAllProperties('attendee');
    if (attendee.length !== 1 || calendarAddress(attendee[0].getFirstValue()) !== sender) return null;
    const status = choices.get(String(attendee[0].getParameter('partstat')).toUpperCase());
    if (!status) return null;
    const sent = event.getFirstPropertyValue('dtstamp')?.toJSDate().getTime();
    return { uid, status, at: sent > 0 && sent <= received + 300_000 ? sent : received };
  } catch {
    return null;
  }
}

export function verifiedGmailSender(message) {
  if (message.envelope?.from?.length !== 1) return '';
  const email = message.envelope.from[0].address?.toLowerCase();
  if (!email) return '';
  const domain = email.split('@').at(-1);
  const header = message.headers?.toString('utf8').replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)
    .find((line) => /^Authentication-Results:\s*mx\.google\.com\s*;/i.test(line));
  if (!header) return '';
  const results = header.split(';');
  if (results.some((part) => /^\s*dmarc=pass\b/i.test(part) &&
      part.match(/\bheader\.from=([a-z0-9.-]+)/i)?.[1].toLowerCase() === domain)) return email;
  if (results.some((part) => /^\s*dkim=pass\b/i.test(part) &&
      (part.match(/\bheader\.d=([a-z0-9.-]+)/i)?.[1] ||
       part.match(/\bheader\.i=[^@\s;]*@([a-z0-9.-]+)/i)?.[1])?.toLowerCase() === domain)) return email;
  return '';
}

function calendarParts(node, parts = []) {
  if (!node || parts.length >= 4) return parts;
  if (node.childNodes?.length) {
    if (!['message/rfc822', 'multipart/digest'].includes(node.type)) {
      for (const child of node.childNodes) calendarParts(child, parts);
    }
    return parts;
  }
  const filename = node.dispositionParameters?.filename || node.parameters?.name || '';
  if ((['text/calendar', 'application/ics', 'application/icalendar'].includes(node.type) || /\.ics$/i.test(filename)) &&
      node.size <= maxBytes && parts.length < 4) parts.push(node.part || '1');
  return parts;
}

export function calendarReplies(db, auth) {
  const enabled = Boolean(auth);
  db.exec(`
    CREATE TABLE IF NOT EXISTS calendar_replies (
      meeting_id TEXT NOT NULL, uid TEXT NOT NULL, status TEXT NOT NULL,
      replied_at INTEGER NOT NULL, received_at INTEGER NOT NULL,
      PRIMARY KEY(meeting_id, uid)
    );
    CREATE TABLE IF NOT EXISTS calendar_mail_cursor (
      id INTEGER PRIMARY KEY CHECK(id=1), account TEXT NOT NULL, validity TEXT NOT NULL, last_uid INTEGER NOT NULL
    );
  `);
  const target = db.prepare("SELECT meeting_id,uid,queued_at FROM meeting_invites WHERE calendar_uid=? AND calendar_recipient=? AND status IN ('pendente','enviado')");
  const since = db.prepare("SELECT min(queued_at) AS oldest FROM meeting_invites WHERE calendar_uid IS NOT NULL AND status IN ('pendente','enviado')");
  const expectedSenders = db.prepare("SELECT DISTINCT calendar_recipient FROM meeting_invites WHERE calendar_uid IS NOT NULL AND status IN ('pendente','enviado')");
  const lookupCursor = db.prepare('SELECT * FROM calendar_mail_cursor WHERE id=1');
  const setCursor = db.prepare(`INSERT INTO calendar_mail_cursor VALUES(1,?,?,?)
    ON CONFLICT(id) DO UPDATE SET account=excluded.account,validity=excluded.validity,last_uid=excluded.last_uid
    WHERE excluded.account<>account OR excluded.validity<>validity OR excluded.last_uid>last_uid`);
  const save = db.prepare(`INSERT INTO calendar_replies (meeting_id,uid,status,replied_at,received_at) VALUES(?,?,?,?,?)
    ON CONFLICT(meeting_id,uid) DO UPDATE SET status=excluded.status,replied_at=excluded.replied_at,received_at=excluded.received_at
    WHERE excluded.replied_at>replied_at OR (excluded.replied_at=replied_at AND excluded.received_at>received_at)`);
  const history = db.prepare(`SELECT mi.meeting_id,mi.uid,r.status,r.replied_at
    FROM meeting_invites mi LEFT JOIN calendar_replies r ON r.meeting_id=mi.meeting_id AND r.uid=mi.uid
    WHERE mi.calendar_uid IS NOT NULL AND (mi.status='enviado' OR r.status IS NOT NULL)`);
  const drop = db.prepare('DELETE FROM calendar_replies WHERE meeting_id=? AND uid=?');
  const formatter = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short', timeStyle: 'short', timeZone: process.env.TZ || 'America/Fortaleza'
  });

  function register(content, message) {
    const sender = verifiedGmailSender(message);
    if (!sender || sender === auth.user) return;
    const received = new Date(message.internalDate).getTime();
    if (!Number.isFinite(received)) return;
    const reply = parseCalendarReply(content, sender, auth.user, received);
    if (!reply) return;
    const invite = target.get(reply.uid, sender);
    if (invite && reply.at >= invite.queued_at - 60_000 && received >= invite.queued_at - 60_000) {
      save.run(invite.meeting_id, invite.uid, reply.status, reply.at, received);
    }
  }

  function status(state) {
    const meetings = Object.create(null);
    for (const row of history.iterate()) {
      const meeting = state.reunioes.find((item) => item.id === row.meeting_id);
      if (!meeting?.participantes.some((person) => person.uid === row.uid)) continue;
      (meetings[row.meeting_id] ??= Object.create(null))[row.uid] = {
        status: row.status || 'Sem resposta', data: row.replied_at ? formatter.format(new Date(row.replied_at)) : ''
      };
    }
    return meetings;
  }

  let running = false;
  async function poll() {
    if (running) return;
    const { oldest } = since.get();
    if (oldest === null) return;
    running = true;
    const client = new ImapFlow({
      host: 'imap.gmail.com', port: 993, secure: true, auth, logger: false, disableAutoIdle: true,
      connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 30_000
    });
    client.on('error', () => {});
    let lock;
    try {
      await client.connect();
      lock = await client.getMailboxLock('INBOX', { readOnly: true });
      const validity = String(client.mailbox.uidValidity);
      const previous = lookupCursor.get();
      const last = previous?.account === auth.user && previous.validity === validity ? previous.last_uid : 0;
      const high = client.mailbox.uidNext - 1;
      if (last >= high) return;
      const found = await client.search({ uid: (last + 1) + ':' + high, since: new Date(oldest - 86_400_000) }, { uid: true });
      if (!Array.isArray(found)) throw new Error('IMAP não concluiu a busca');
      const ids = found.sort((a,b) => a-b).slice(0, 60);
      if (ids.length) {
        const expected = new Set(expectedSenders.all().map((row) => row.calendar_recipient));
        const messages = await client.fetchAll(ids, {
          envelope: true, internalDate: true, bodyStructure: true, headers: ['authentication-results']
        }, { uid: true });
        for (const message of messages) {
          if (!expected.has(verifiedGmailSender(message))) continue;
          const parts = calendarParts(message.bodyStructure);
          if (!parts.length) continue;
          const contents = await client.downloadMany(message.uid, parts, { uid: true, maxBytes });
          for (const part of Object.values(contents)) {
            if (part.content?.length && part.content.length < maxBytes) register(part.content, message);
          }
        }
      }
      setCursor.run(auth.user, validity, found.length > ids.length ? ids.at(-1) : high);
    } finally {
      lock?.release();
      client.close();
      running = false;
    }
  }

  function start() {
    if (!enabled) return;
    const check = () => poll().catch((error) => console.error('Falha ao consultar respostas de calendário.', error.code || 'IMAP'));
    check();
    setInterval(check, 30_000).unref();
  }
  return { enabled, start, status, drop: (id, uid) => drop.run(id, uid), register };
}
