// sendTestEmail.js
const transporter = require('./utils/mailer');
console.log("EMAIL_USER:", process.env.EMAIL_USER);
console.log("EMAIL_PASSWORD set:", !!process.env.EMAIL_PASSWORD);

async function run() {
  try {
    const info = await transporter.sendMail({
      from: `"BytesMA Marketplace" <${process.env.EMAIL_USER}>`,
      to: 'harish.ramesh99@gmail.com',
      subject: '✅ Test Email from Brevo SMTP',
      text: 'It works! You are live with transactional email now.',
    });
    console.log('📨 Email sent:', info.messageId);
  } catch (err) {
    console.error('❌ Email failed:', err);
  }
}

run();
