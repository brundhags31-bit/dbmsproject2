const express = require("express");
const { z } = require("zod");
const { pool } = require("../db");
const { authRequired, requireRole } = require("../auth");

const router = express.Router();

router.use(authRequired, requireRole("LIBRARIAN", "ADMIN"));

router.get("/users", async (req, res) => {
  const [rows] = await pool.query("SELECT user_id, name, email, role, created_at FROM users ORDER BY created_at DESC LIMIT 200");
  res.json({ users: rows });
});

const createBookSchema = z.object({
  title: z.string().min(1).max(220),
  author: z.string().min(1).max(180),
  category: z.string().min(1).max(120),
  isbn: z.string().max(20).optional().nullable(),
  total_copies: z.number().int().positive(),
});

router.post("/books", async (req, res) => {
  const parsed = createBookSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const data = parsed.data;
  const [result] = await pool.execute(
    `INSERT INTO books (title, author, category, isbn, total_copies, available_copies)
     VALUES (:title, :author, :category, :isbn, :totalCopies, :totalCopies)`,
    {
      title: data.title,
      author: data.author,
      category: data.category,
      isbn: data.isbn || null,
      totalCopies: data.total_copies,
    }
  );
  res.status(201).json({ book_id: result.insertId });
});

const updateBookSchema = z.object({
  title: z.string().min(1).max(220).optional(),
  author: z.string().min(1).max(180).optional(),
  category: z.string().min(1).max(120).optional(),
  total_copies: z.number().int().positive().optional(),
  available_copies: z.number().int().min(0).optional(),
});

router.put("/books/:bookId", async (req, res) => {
  const bookId = Number(req.params.bookId);
  const parsed = updateBookSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const d = parsed.data;

  await pool.execute(
    `UPDATE books
     SET title = COALESCE(:title, title),
         author = COALESCE(:author, author),
         category = COALESCE(:category, category),
         total_copies = COALESCE(:totalCopies, total_copies),
         available_copies = COALESCE(:availableCopies, available_copies)
     WHERE book_id = :bookId`,
    {
      title: d.title ?? null,
      author: d.author ?? null,
      category: d.category ?? null,
      totalCopies: d.total_copies ?? null,
      availableCopies: d.available_copies ?? null,
      bookId,
    }
  );
  res.json({ ok: true });
});

router.delete("/books/:bookId", async (req, res) => {
  const bookId = Number(req.params.bookId);
  await pool.execute("DELETE FROM books WHERE book_id = :bookId", { bookId });
  res.json({ ok: true });
});

module.exports = router;
