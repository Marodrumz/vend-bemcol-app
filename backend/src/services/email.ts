import nodemailer from 'nodemailer';

const SMTP_HOST = process.env.SMTP_HOST || '';
const SMTP_PORT = Number(process.env.SMTP_PORT || '0');
const SMTP_USER = process.env.SMTP_USER || '';
const SMTP_PASS = process.env.SMTP_PASS || '';
const EMAIL_FROM = process.env.EMAIL_FROM || 'no-reply@example.com';

let transporter: nodemailer.Transporter | null = null;

function getTransport() {
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) return null;
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  return transporter;
}

type Extra = {
  /** Optional explicit Message-ID. If omitted, a unique one is generated. */
  messageId?: string;
  /** Optional extra headers (will ignore In-Reply-To / References). */
  headers?: Record<string, string | undefined>;
};

function generateMessageId(): string {
  const domain = EMAIL_FROM.includes('@') ? EMAIL_FROM.split('@')[1] : 'bemcol.ng';
  const rand = Math.random().toString(36).slice(2);
  return `tok-${Date.now()}-${rand}@${domain}`;
}

export async function sendEmail(
  to: string,
  subject: string,
  html: string,
  extra?: Extra
) {
  const tx = getTransport();
  if (!tx) return { skipped: true };

  // Build safe headers: never set In-Reply-To / References to avoid threading as replies.
  const headers: Record<string, string> = {
    'Auto-Submitted': 'auto-generated',
  };
  if (extra?.headers) {
    for (const [k, v] of Object.entries(extra.headers)) {
      if (v == null) continue;
      const kl = k.toLowerCase();
      if (kl === 'in-reply-to' || kl === 'references') continue;
      headers[k] = v;
    }
  }

  const info = await tx.sendMail({
    from: EMAIL_FROM,
    to,
    subject,           // Make this unique per purchase in your caller (e.g., include reference)
    html,
    headers,
    messageId: extra?.messageId || generateMessageId(),
    // Do NOT set replyTo / inReplyTo / references
  });

  return { sent: true, messageId: info.messageId };
}
