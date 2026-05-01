require("dotenv").config();

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const http = require("http");
const { Server } = require("socket.io");

const { healthcheck } = require("./db");

const authRoutes = require("./routes/auth.routes");
const bookRoutes = require("./routes/books.routes");
const borrowRoutes = require("./routes/borrows.routes");
const adminRoutes = require("./routes/admin.routes");
const analyticsRoutes = require("./routes/analytics.routes");
const reviewRoutes = require("./routes/reviews.routes");
const qrRoutes = require("./routes/qr.routes");
const recommendRoutes = require("./routes/recommend.routes");

const { startReminderScheduler } = require("./services/reminders");

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

const allowedOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
app.use(
  cors({
    origin: allowedOrigin,
    credentials: true,
  })
);

app.get("/api/health", async (req, res) => {
  try {
    const ok = await healthcheck();
    res.json({ ok, service: "smart-library-backend" });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e?.message || e) });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/books", bookRoutes);
app.use("/api/borrows", borrowRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/recommend", recommendRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/qr", qrRoutes);

app.use((err, req, res, next) => {
  // Central error handler
  console.error(err);
  res.status(500).json({ error: "Server error" });
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: allowedOrigin, credentials: true },
});

io.on("connection", (socket) => {
  socket.emit("hello", { ok: true });
});

// Lightweight realtime broadcast helper (used by routes)
app.set("io", io);

startReminderScheduler();

const port = Number(process.env.PORT || 5000);
server.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
