import nodemailer from 'nodemailer';

export async function sendPortalEmail({ to, subject, text }) {
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD) {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
    });
    await transporter.sendMail({ from: process.env.SMTP_FROM, to, subject, text });
    return;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Email delivery is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASSWORD.');
  }
  console.info(`Development email to ${to}\nSubject: ${subject}\n${text}`);
}
