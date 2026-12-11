// 1.17.0: envio das credenciais de primeiro acesso (e de senha redefinida) por e-mail.
// 1.18.0: também envia a senha temporária pedida em "Esqueci minha senha" (kind = 'recuperacao').
// A senha temporária só existe em memória até o envio; no banco fica apenas o hash.
const html = (value) => String(value).replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const oneLine = (value) => String(value).replace(/[\r\n\t]+/g, ' ').trim();

export function accessMail(smtp) {
  function message(user, password, origin, kind) {
    const first = oneLine(user.nome).split(' ')[0];
    const reset = kind === 'redefinida';
    const recovery = kind === 'recuperacao';
    const intro = recovery
      ? 'Recebemos um pedido de recuperação de senha ("Esqueci minha senha") para a sua conta no Painel de Gestão.'
      : reset ? 'Sua senha de acesso ao Painel de Gestão foi redefinida pela administração.'
        : 'Seu acesso ao Painel de Gestão foi criado.';
    const next = recovery
      ? 'Ela vale por 1 hora. Ao entrar com ela, o painel vai pedir que você crie uma nova senha. Sua senha atual continua funcionando até você usar esta.'
      : 'No primeiro acesso, o painel vai pedir que você crie uma nova senha pessoal.';
    const warning = recovery
      ? 'Se não foi você que pediu, ignore este e-mail: sua senha atual continua valendo.'
      : 'Não compartilhe estes dados. Se você não esperava este e-mail, avise a administração do painel.';
    const text = [
      `Olá, ${first}.`, '', intro, '',
      `Endereço do painel: ${origin}`,
      `Login (e-mail): ${user.email}`,
      `Senha temporária: ${password}`, '',
      next, warning
    ].join('\n');
    const row = (label, value, mono) => `<tr><td style="padding:6px 12px 6px 0;color:#5b6b61">${label}</td>` +
      `<td style="padding:6px 0;font-weight:700${mono ? ';font-family:Consolas,Menlo,monospace;font-size:17px;letter-spacing:.04em' : ''}">${html(value)}</td></tr>`;
    const body = `<div style="font-family:Arial,Helvetica,sans-serif;color:#1d2b22;max-width:560px">
<p>Olá, ${html(first)}.</p><p>${intro}</p>
<table style="border-collapse:collapse;background:#f2f7f3;border-radius:8px;padding:8px 16px;display:block;margin:16px 0">
${row('Login (e-mail)', user.email)}${row('Senha temporária', password, true)}</table>
<p><a href="${html(origin)}" style="display:inline-block;background:#00703c;color:#fff;text-decoration:none;padding:10px 18px;border-radius:6px;font-weight:700">Acessar o painel</a></p>
<p style="font-size:13px;color:#5b6b61">${next}<br>
${warning}</p></div>`;
    return {
      from: { name: 'Painel de Gestão', address: smtp.from },
      to: { name: oneLine(user.nome), address: user.email },
      subject: recovery ? 'Painel de Gestão: recuperação de senha'
        : reset ? 'Painel de Gestão: nova senha temporária' : 'Painel de Gestão: seu acesso',
      text, html: body
    };
  }

  // Devolve 'enviado', 'falhou' ou 'sem-smtp'. Nunca lança erro: o cadastro já foi salvo.
  async function send(user, password, origin, kind = 'criada') {
    if (!smtp) return 'sem-smtp';
    try {
      await smtp.transport.sendMail(message(user, password, origin, kind));
      return 'enviado';
    } catch (error) {
      console.error('Falha no envio das credenciais de acesso (' + (error.code || error.responseCode || 'SMTP') + ').');
      return 'falhou';
    }
  }
  return { enabled: Boolean(smtp), send, message };
}
