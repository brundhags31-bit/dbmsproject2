const express = require("express");
const { z } = require("zod");
const { pool } = require("../db");
const { authRequired } = require("../auth");

const router = express.Router();

router.get("/book/:bookId", async (req, res) => {
  const bookId = Number(req.params.bookId);
  const [rows] = await pool.execute(
    `SELECT r.review_id, r.rating, r.review_text, r.created_at,
            u.user_id, u.name
     FROM book_reviews r
     JOIN users u ON u.user_id = r.user_id
     WHERE r.book_id = :bookId
     ORDER BY r.created_at DESC
     LIMIT 100`,
    { bookId }
  );
  res.json({ reviews: rows });
});

const upsertSchema = z.object({
  book_id: z.number().int().positive(),
  rating: z.number().int().min(1).max(5),
  review_text: z.string().max(5000).optional().nullable(),
});

router.post("/", authRequired, async (req, res) => {
  const parsed = upsertSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const userId = req.user.user_id;
  const { book_id, rating, review_text } = parsed.data;

  await pool.execute(
    `INSERT INTO book_reviews (user_id, book_id, rating, review_text)
     VALUES (:userId, :bookId, :rating, :reviewText)
     ON DUPLICATE KEY UPDATE rating = VALUES(rating), review_text = VALUES(review_text)`,
    { userId, bookId: book_id, rating, reviewText: review_text || null }
  );

  res.json({ ok: true });
});

module.exports = router;

