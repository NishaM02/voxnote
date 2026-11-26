const express = require("express");
const router = express.Router();

const {
  createTranscription,
  getAllTranscriptions,
  getTranscriptionById,
  updateTranscription,
  deleteTranscription,
} = require("../controllers/transcriptionController");

// CREATE
router.post("/", createTranscription);

// READ all
router.get("/", getAllTranscriptions);

// READ one
router.get("/:id", getTranscriptionById);

// UPDATE
router.put("/:id", updateTranscription);

// DELETE
router.delete("/:id", deleteTranscription);

module.exports = router;