const express = require("express");
const bcrypt = require("bcrypt");
const { z } = require("zod");
const { pool } = require("../db");
const { signJwt } = require("../auth");

const router = express.Router();

const registerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().max(190),
  password: z.string().min(6).max(72),
});

router.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { name, email, password } = parsed.data;
  const password_hash = await bcrypt.hash(password, 10);

  try {
    const [result] = await pool.execute(
      "INSERT INTO users (name, email, role, password_hash) VALUES (:name, :email, 'USER', :password_hash)",
      { name, email, password_hash }
    );

    const user = { user_id: result.insertId, name, email, role: "USER" };
    const token = signJwt({ user_id: user.user_id, role: user.role, email: user.email, name: user.name });
    res.json({ user, token });
  } catch (e) {
    if (String(e?.message || "").includes("uq_users_email")) {
      return res.status(409).json({ error: "Email already registered" });
    }
    res.status(500).json({ error: "Registration failed" });
  }
});

const loginSchema = z.object({
  email: z.string().email().max(190),
  password: z.string().min(6).max(72),
});

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const { email, password } = parsed.data;
  const [rows] = await pool.execute("SELECT user_id, name, email, role, password_hash FROM users WHERE email = :email", {
    email,
  });
  const user = rows?.[0];
  if (!user) return res.status(401).json({ error: "Invalid credentials" });

  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return res.status(401).json({ error: "Invalid credentials" });

  const token = signJwt({ user_id: user.user_id, role: user.role, email: user.email, name: user.name });
  res.json({ user: { user_id: user.user_id, name: user.name, email: user.email, role: user.role }, token });
});

module.exports = router;

