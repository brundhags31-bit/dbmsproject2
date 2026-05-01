const express = require("express");
const { pool } = require("../db");
const { authRequired, requireRole } = require("../auth");

const router = express.Router();

router.get("/overview", authRequired, requireRole("LIBRARIAN", "ADMIN"), async (req, res) => {
  const [[books]] = await pool.query("SELECT COUNT(*) AS total_books FROM books");
  const [[users]] = await pool.query("SELECT COUNT(*) AS total_users FROM users");
  const [[issued]] = await pool.query("SELECT COUNT(*) AS active_issues FROM borrows WHERE status='ISSUED'");
  const [[fines]] = await pool.query("SELECT IFNULL(SUM(amount),0) AS total_unpaid FROM fines WHERE status='UNPAID'");

  res.json({
    totals: {
      books: Number(books.total_books || 0),
      users: Number(users.total_users || 0),
      activeIssues: Number(issued.active_issues || 0),
      unpaidFines: Number(fines.total_unpaid || 0),
    },
  });
});

router.get("/most-borrowed", authRequired, requireRole("LIBRARIAN", "ADMIN"), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT b.book_id, b.title, COUNT(*) AS borrow_count
     FROM borrows br
     JOIN books b ON b.book_id = br.book_id
     GROUP BY b.book_id, b.title
     ORDER BY borrow_count DESC
     LIMIT 10`
  );
  res.json({ items: rows });
});

router.get("/active-users", authRequired, requireRole("LIBRARIAN", "ADMIN"), async (req, res) => {
  const [rows] = await pool.query(
    `SELECT u.user_id, u.name, u.email, COUNT(*) AS borrow_count
     FROM borrows br
     JOIN users u ON u.user_id = br.user_id
     GROUP BY u.user_id, u.name, u.email
     ORDER BY borrow_count DESC
     LIMIT 10`
  );
  res.json({ items: rows });
});

module.exports = router;

