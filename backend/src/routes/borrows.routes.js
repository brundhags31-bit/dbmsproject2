const express = require("express");
const { z } = require("zod");
const { pool } = require("../db");
const { authRequired, requireRole } = require("../auth");

const router = express.Router();

router.get("/me", authRequired, async (req, res) => {
  const userId = req.user.user_id;
  const [rows] = await pool.execute(
    `SELECT br.borrow_id, br.issue_date, br.due_date, br.return_date, br.status,
            b.book_id, b.title, b.author, b.category
     FROM borrows br
     JOIN books b ON b.book_id = br.book_id
     WHERE br.user_id = :userId
     ORDER BY br.created_at DESC
     LIMIT 200`,
    { userId }
  );
  res.json({ borrows: rows });
});

// Issue a book (calls stored procedure)
const issueSchema = z.object({
  user_id: z.number().int().positive().optional(), // optional for librarians/admins
  book_id: z.number().int().positive(),
  issue_date: z.string().optional(), // YYYY-MM-DD; defaults to today
  loan_days: z.number().int().min(1).max(60).default(14),
});

router.post("/issue", authRequired, async (req, res) => {
  const parsed = issueSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { book_id, loan_days } = parsed.data;
  const userId =
    req.user.role === "LIBRARIAN" || req.user.role === "ADMIN"
      ? parsed.data.user_id || req.user.user_id
      : req.user.user_id;

  const issueDate = parsed.data.issue_date || new Date().toISOString().slice(0, 10);

  try {
    await pool.execute("CALL sp_issue_book(:userId, :bookId, :issueDate, :loanDays)", {
      userId,
      bookId: book_id,
      issueDate,
      loanDays: loan_days,
    });

    // Broadcast availability change
    const [bookRows] = await pool.execute(
      "SELECT book_id, available_copies, total_copies FROM books WHERE book_id = :bookId",
      { bookId: book_id }
    );
    req.app.get("io")?.emit("bookAvailability", bookRows?.[0] || { book_id: book_id });

    res.json({ ok: true });
  } catch (e) {
    const msg = String(e?.message || e);
    if (msg.includes("Book not available")) return res.status(409).json({ error: "Book not available" });
    if (msg.includes("Book not found")) return res.status(404).json({ error: "Book not found" });
    res.status(500).json({ error: "Issue failed" });
  }
});

// Return a book (calls stored procedure; trigger computes fine)
const returnSchema = z.object({
  borrow_id: z.number().int().positive(),
  return_date: z.string().optional(), // default today
});

router.post("/return", authRequired, async (req, res) => {
  const parsed = returnSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const returnDate = parsed.data.return_date || new Date().toISOString().slice(0, 10);

  // Optional: ensure the borrow belongs to the user unless librarian/admin
  const [brRows] = await pool.execute("SELECT borrow_id, user_id, book_id FROM borrows WHERE borrow_id = :borrowId", {
    borrowId: parsed.data.borrow_id,
  });
  const br = brRows?.[0];
  if (!br) return res.status(404).json({ error: "Borrow not found" });
  if (req.user.role === "USER" && Number(br.user_id) !== Number(req.user.user_id)) {
    return res.status(403).json({ error: "Forbidden" });
  }

  try {
    await pool.execute("CALL sp_return_book(:borrowId, :returnDate)", { borrowId: br.borrow_id, returnDate });

    const [fineRows] = await pool.execute(
      "SELECT fine_id, amount, status FROM fines WHERE borrow_id = :borrowId",
      { borrowId: br.borrow_id }
    );

    const [bookRows] = await pool.execute(
      "SELECT book_id, available_copies, total_copies FROM books WHERE book_id = :bookId",
      { bookId: br.book_id }
    );
    req.app.get("io")?.emit("bookAvailability", bookRows?.[0] || { book_id: br.book_id });

    res.json({ ok: true, fine: fineRows?.[0] || null });
  } catch (e) {
    const msg = String(e?.message || e);
    if (msg.includes("Already returned")) return res.status(409).json({ error: "Already returned" });
    res.status(500).json({ error: "Return failed" });
  }
});

// My fines
router.get("/me/fines", authRequired, async (req, res) => {
  const userId = req.user.user_id;
  const [rows] = await pool.execute(
    `SELECT f.fine_id, f.amount, f.status, f.updated_at,
            br.borrow_id, br.due_date, br.return_date,
            b.book_id, b.title
     FROM fines f
     JOIN borrows br ON br.borrow_id = f.borrow_id
     JOIN books b ON b.book_id = br.book_id
     WHERE br.user_id = :userId
     ORDER BY f.updated_at DESC
     LIMIT 200`,
    { userId }
  );
  res.json({ fines: rows });
});

module.exports = router;

