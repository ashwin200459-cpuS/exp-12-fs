const express = require("express");
const app = express();
const PORT = 3000;

app.use(express.json());

// ----- In-memory data store -----
const seats = {};
const TOTAL_SEATS = 10;
const LOCK_DURATION = 60 * 1000; // 1 minute

// Initialize seats
for (let i = 1; i <= TOTAL_SEATS; i++) {
  seats[i] = { status: "available", lockedBy: null, lockExpiresAt: null };
}

// ----- Utility Functions -----
function unlockExpiredSeats() {
  const now = Date.now();
  for (let id in seats) {
    const seat = seats[id];
    if (seat.status === "locked" && seat.lockExpiresAt <= now) {
      seat.status = "available";
      seat.lockedBy = null;
      seat.lockExpiresAt = null;
    }
  }
}

// Periodic cleanup every 10 seconds
setInterval(unlockExpiredSeats, 10000);

// ----- Routes -----

// GET /seats — View all seats
app.get("/seats", (req, res) => {
  unlockExpiredSeats();
  res.json({
    success: true,
    seats,
  });
});

// POST /lock — Lock a seat for a user
app.post("/lock", (req, res) => {
  const { seatId, userId } = req.body;

  if (!seatId || !userId) {
    return res.status(400).json({
      success: false,
      message: "seatId and userId are required.",
    });
  }

  unlockExpiredSeats();
  const seat = seats[seatId];
  if (!seat) {
    return res.status(404).json({ success: false, message: "Seat not found." });
  }

  if (seat.status === "booked") {
    return res.status(400).json({ success: false, message: "Seat already booked." });
  }

  if (seat.status === "locked") {
    return res.status(400).json({
      success: false,
      message: `Seat is currently locked by user ${seat.lockedBy}.`,
    });
  }

  seat.status = "locked";
  seat.lockedBy = userId;
  seat.lockExpiresAt = Date.now() + LOCK_DURATION;

  res.json({
    success: true,
    message: `Seat ${seatId} locked by user ${userId} for 1 minute.`,
    expiresAt: new Date(seat.lockExpiresAt).toLocaleTimeString(),
  });
});

// POST /confirm — Confirm booking for a seat
app.post("/confirm", (req, res) => {
  const { seatId, userId } = req.body;

  if (!seatId || !userId) {
    return res.status(400).json({
      success: false,
      message: "seatId and userId are required.",
    });
  }

  unlockExpiredSeats();
  const seat = seats[seatId];

  if (!seat) {
    return res.status(404).json({ success: false, message: "Seat not found." });
  }

  if (seat.status === "booked") {
    return res.status(400).json({ success: false, message: "Seat already booked." });
  }

  if (seat.status === "available") {
    return res.status(400).json({ success: false, message: "Seat not locked yet." });
  }

  if (seat.lockedBy !== userId) {
    return res.status(403).json({
      success: false,
      message: `Seat locked by another user (${seat.lockedBy}). Cannot confirm.`,
    });
  }

  // Confirm booking
  seat.status = "booked";
  seat.lockedBy = null;
  seat.lockExpiresAt = null;

  res.json({
    success: true,
    message: `Seat ${seatId} successfully booked by user ${userId}.`,
  });
});

// Root endpoint
app.get("/", (req, res) => {
  res.send("🎟️ Ticket Booking API Running!");
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

