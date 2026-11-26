
const express = require("express");
const cors = require("cors");
const http = require("http");
const { WebSocketServer } = require("ws");

require("dotenv").config();

const pool = require("./config/db");
const { startLiveTranscription } = require("./services/liveTranscription");
const transcriptionRoutes = require("./routes/transcriptionRoutes");

const app = express();
const server = http.createServer(app);

const allowedOrigins = [
  "http://localhost:5173",
  ...(process.env.FRONTEND_URL || "")
    .split(",")
    .map((url) => url.trim().replace(/\/$/, ""))
    .filter(Boolean),
];
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    callback(new Error("Not allowed by CORS"));
  },
}));

app.use(express.json());

app.use("/api/transcriptions", transcriptionRoutes);

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Welcome to VoxNote API!",
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "OK",
    application: "VoxNote",
  });
});

app.get("/api/db-test", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW() AS current_time");

    res.json({
      success: true,
      message: "Database connected successfully!",
      time: result.rows[0].current_time,
    });
  } catch (error) {
    console.error("Database error:", error.message);
    res.status(500).json({
      success: false,
      error: "Database connection failed",
    });
  }
});

const wss = new WebSocketServer({
  server,
  path: "/live-transcription",
});

wss.on("connection", (socket) => {
  console.log("Browser connected for live transcription");
  startLiveTranscription(socket);
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`VoxNote server running on port ${PORT}`);
});
