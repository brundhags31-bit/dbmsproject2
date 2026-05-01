const express = require("express");
const { z } = require("zod");
const { pool } = require("../db");
const { authRequired } = require("../auth");

const router = express.Router();

router.get("/", async (req, res) => {
  const q = String(req.query.q || "").trim();
  const category = String(req.query.category || "").trim();

  const where = [];
  const params = {};
  if (q) {
    where.push("(title LIKE :like OR author LIKE :like OR category LIKE :like)");
    params.like = `%${q}%`;
  }
  if (category) {
    where.push("category = :category");
    params.category = category;
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const [rows] = await pool.execute(
    `SELECT book_id, title, author, category, isbn, total_copies, available_copies
     FROM books
     ${whereSql}
     ORDER BY title ASC
     LIMIT 200`,
    params
  );
  res.json({ books: rows });
});

router.get("/categories", async (req, res) => {
  const [rows] = await pool.execute("SELECT DISTINCT category FROM books ORDER BY category ASC");
  res.json({ categories: rows.map((r) => r.category) });
});

router.get("/:bookId", async (req, res) => {
  const bookId = Number(req.params.bookId);
  const [rows] = await pool.execute(
    `SELECT book_id, title, author, category, isbn, total_copies, available_copies
     FROM books WHERE book_id = :bookId`,
    { bookId }
  );
  const book = rows?.[0];
  if (!book) return res.status(404).json({ error: "Not found" });

  const [agg] = await pool.execute(
    `SELECT AVG(rating) AS avg_rating, COUNT(*) AS review_count
     FROM book_reviews
     WHERE book_id = :bookId`,
    { bookId }
  );

  res.json({ book, stats: agg?.[0] || { avg_rating: null, review_count: 0 } });
});

// "Eco-score": approximate paper saved by using digital issues (1 borrow = 1 paper slip avoided)
router.get("/me/eco-score", authRequired, async (req, res) => {
  const userId = req.user.user_id;
  const [rows] = await pool.execute("SELECT COUNT(*) AS borrow_count FROM borrows WHERE user_id = :userId", { userId });
  const borrowCount = Number(rows?.[0]?.borrow_count || 0);
  const paperSavedPages = borrowCount; // simple, explainable assumption
  res.json({
    borrowCount,
    paperSavedPages,
    ecoScore: Math.min(100, Math.round((paperSavedPages / 50) * 100)), // 50 pages => 100 score
  });
});

module.exports = router;

