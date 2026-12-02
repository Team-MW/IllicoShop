import nodemailer from 'nodemailer';

type Transporter = ReturnType<typeof nodemailer.createTransport>;

// Envoi d'e-mails par SMTP (Gmail ou autre). Sans réglages SMTP, rien n'est envoyé et rien ne casse :
// l'appelant reçoit simplement { ok: false } avec la raison.

export function mailConfigured(): boolean {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD);
}

let transport: Transporter | null = null;

function getTransport(): Transporter {
  if (transport) return transport;
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465;
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    // Les mots de passe d'application Gmail s'affichent par groupes de 4 lettres : les espaces ne font pas partie du mot de passe.
    auth: { user: process.env.SMTP_USER, pass: (process.env.SMTP_PASSWORD ?? '').replace(/\s+/g, '') },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return transport;
}

export interface MailResult {
  ok: boolean;
  error: string | null;
}

export async function sendMail(message: { to: string; subject: string; html: string; text: string; replyTo?: string | null }): Promise<MailResult> {
  if (!mailConfigured()) return { ok: false, error: 'envoi d’e-mails non configuré (réglages SMTP absents)' };
  try {
    await getTransport().sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
      ...(message.replyTo ? { replyTo: message.replyTo } : {}),
    });
    return { ok: true, error: null };
  } catch (e) {
    console.error('[mail]', e);
    const msg = (e as Error).message ?? '';
    // Message lisible pour l'agence, sans détail technique superflu.
    if (/Invalid login|535|BadCredentials|Username and Password not accepted/i.test(msg)) return { ok: false, error: 'identifiants SMTP refusés (vérifiez le mot de passe d’application)' };
    if (/ETIMEDOUT|ECONNREFUSED|ENOTFOUND|timeout/i.test(msg)) return { ok: false, error: 'serveur d’e-mail injoignable' };
    return { ok: false, error: msg.slice(0, 160) || 'erreur inconnue' };
  }
}
