const nodemailer = require('nodemailer');

let transporter;
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
  }
  return transporter;
}

async function sendEmail({ to, subject, text }) {
  // In development without SMTP configured, print the email instead
  if (!process.env.SMTP_HOST && process.env.NODE_ENV !== 'production') {
    console.log(`[dev email] to=${to} subject=${subject}\n${text}`);
    return;
  }
  await getTransporter().sendMail({ from: process.env.MAIL_FROM, to, subject, text });
}

module.exports = { sendEmail };
