const cron = require("node-cron");
const nodemailer = require("nodemailer");
const { pool } = require("../db");

let transporter = null;
if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: false,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

async function sendDueSoonReminders() {
  if (!transporter) return;

  const [rows] = await pool.query(
    `SELECT u.email, u.name, b.title, br.due_date
     FROM borrows br
     JOIN users u ON u.user_id = br.user_id
     JOIN books b ON b.book_id = br.book_id
     WHERE br.status = 'ISSUED'
       AND br.due_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 2 DAY)
     LIMIT 200`
  );

  for (const r of rows) {
    try {
      await transporter.sendMail({
        from: process.env.FROM_EMAIL || "no-reply@smartlibrary.local",
        to: r.email,
        subject: "Library reminder: due date approaching",
        text: `Hi ${r.name},\n\nYour book "${r.title}" is due on ${r.due_date}. Please return/renew it on time.\n\n- Smart Library`,
      });
    } catch (e) {
      console.warn("Reminder email failed:", e?.message || e);
    }
  }
}

function startReminderScheduler() {
  // Every day at 09:00 server local time
  cron.schedule("0 9 * * *", () => {
    sendDueSoonReminders().catch((e) => console.error("Reminder job failed:", e));
  });
}

module.exports = { startReminderScheduler, sendDueSoonReminders };
