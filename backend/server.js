
const express = require("express");
const cors = require("cors");
const http = require("http");
const { WebSocketServer } = require("ws");
const { startLiveTranscription } = require("./services/liveTranscription");

require("dotenv").config();
const pool = require("./config/db");
const app = express();
const server = http.createServer(app);

const wss = new WebSocketServer({
  server,
  path: "/live-transcription",
});

wss.on("connection", (socket) => {
  console.log("Browser connected for live transcription");
  startLiveTranscription(socket);
});

app.use(cors({
  origin: "http://localhost:5173"
}));

app.use(express.json());
const transcriptionRoutes = require("./routes/transcriptionRoutes");
app.use("/api/transcriptions", transcriptionRoutes);
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Welcome to VoxNote API!"
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "OK",
    application: "VoxNote"
  });
});

const PORT = process.env.PORT || 5000;

app.get("/api/db-test", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT NOW() AS current_time"
    );

    res.json({
      success: true,
      message: "Database connected successfully!",
      time: result.rows[0].current_time,
    });
  } catch (error) {
  console.error("Database error:", error);
  res.status(500).json({
    success: false,
    error: error.message,
  });
}
});

server.listen(PORT, () => {
  console.log(`VoxNote server running on port ${PORT}`);
});