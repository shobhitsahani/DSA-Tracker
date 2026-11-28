import nodemailer from "nodemailer";

export interface SendMagicLinkResult {
  delivered: boolean;
}

export async function sendMagicLinkEmail(
  email: string,
  url: string,
): Promise<SendMagicLinkResult> {
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();

  if (!smtpUser || !smtpPass) {
    console.info(`[auth:dev] Magic link for ${email}: ${url}`);
    return { delivered: false };
  }

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  });

  await transporter.sendMail({
    from: smtpUser,
    to: email,
    subject: "Sign in to DSA & Backend Tracker",
    text: `Click the link below to sign in (valid for 15 minutes):\n\n${url}\n\nIf you did not request this email, you can safely ignore it.`,
    html: `<p>Click the link below to sign in (valid for 15 minutes):</p><p><a href="${url}">${url}</a></p><p>If you did not request this email, you can safely ignore it.</p>`,
  });

  return { delivered: true };
}
