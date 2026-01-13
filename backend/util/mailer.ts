import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: 'smtp.office365.com',
  port: 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export const sendOTPEmail = async (to: string, otp: string) => {
  await transporter.sendMail({
    from: `"Mozaic Radar" <${process.env.SMTP_USER}>`,
    to,
    subject: 'Your Mozaic Login Code',
    html: `
      <p>Your one-time login code:</p>
      <h2 style="letter-spacing: 2px">${otp}</h2>
      <p>This code expires in 5 minutes.</p>
    `,
  });
};
