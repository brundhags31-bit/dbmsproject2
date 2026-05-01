const express = require("express");
const { pool } = require("../db");
const { authRequired } = require("../auth");

const router = express.Router();

// Simple explainable "AI-like" recommender:
// - Look at user's most borrowed categories
// - Recommend available books from those categories that the user hasn't borrowed yet
router.get("/me", authRequired, async (req, res) => {
  const userId = req.user.user_id;

  const [prefRows] = await pool.execute(
    `SELECT b.category, COUNT(*) AS c
     FROM borrows br
     JOIN books b ON b.book_id = br.book_id
     WHERE br.user_id = :userId
     GROUP BY b.category
     ORDER BY c DESC
     LIMIT 3`,
    { userId }
  );

  const categories = prefRows.map((r) => r.category);
  if (categories.length === 0) {
    // Cold start: fall back to globally popular available books
    const [rows] = await pool.execute(
      `SELECT b.book_id, b.title, b.author, b.category, b.available_copies
       FROM books b
       LEFT JOIN borrows br ON br.book_id = b.book_id
       GROUP BY b.book_id
       ORDER BY COUNT(br.borrow_id) DESC, b.available_copies DESC
       LIMIT 12`
    );
    return res.json({ strategy: "popular", categories: [], recommendations: rows });
  }

  const [rows] = await pool.execute(
    `SELECT b.book_id, b.title, b.author, b.category, b.available_copies
     FROM books b
     WHERE b.category IN (${categories.map((_, i) => `:c${i}`).join(",")})
       AND b.available_copies > 0
       AND b.book_id NOT IN (
         SELECT DISTINCT book_id FROM borrows WHERE user_id = :userId
       )
     ORDER BY b.available_copies DESC, b.title ASC
     LIMIT 12`,
    Object.assign({ userId }, Object.fromEntries(categories.map((c, i) => [`c${i}`, c])))
  );

  res.json({ strategy: "history_categories", categories, recommendations: rows });
});

module.exports = router;

