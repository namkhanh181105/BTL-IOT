const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: Number(process.env.SMTP_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

async function sendAlertEmail(subject, text) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS || !process.env.ALERT_RECIPIENT_EMAIL) {
    return false;
  }
  try {
    await transporter.sendMail({
      from: `"Smart Poultry Alert" <${process.env.SMTP_USER}>`,
      to: process.env.ALERT_RECIPIENT_EMAIL,
      subject: `[Smart Poultry] ${subject}`,
      text,
    });
    return true;
  } catch (err) {
    console.error('[Mail] Failed to send email:', err.message);
    return false;
  }
}

module.exports = { sendAlertEmail };
