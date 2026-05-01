const express = require("express");
const QRCode = require("qrcode");
const { z } = require("zod");
const { authRequired } = require("../auth");

const router = express.Router();

// Generates QR payload for issue/return actions
// Payload can be scanned by the frontend scanner and sent to borrow endpoints.
router.post("/generate", authRequired, async (req, res) => {
  const schema = z.object({
    action: z.enum(["ISSUE", "RETURN"]),
    user_id: z.number().int().positive().optional(),
    book_id: z.number().int().positive().optional(),
    borrow_id: z.number().int().positive().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

  const payload = {
    type: "SMART_LIBRARY_QR",
    ...parsed.data,
    ts: Date.now(),
  };
  const data = JSON.stringify(payload);
  const dataUrl = await QRCode.toDataURL(data);
  res.json({ payload, dataUrl });
});

module.exports = router;
