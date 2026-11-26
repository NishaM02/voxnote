
const pool = require("../config/db");

// Save a new transcription
const createTranscription = async (req, res) => {
  try {
    const {
      title,
      transcript_text,
      language,
      duration_seconds,
    } = req.body;

    if (!transcript_text || !transcript_text.trim()) {
      return res.status(400).json({
        success: false,
        message: "Transcript text is required",
      });
    }

    const result = await pool.query(
      `INSERT INTO transcriptions
       (title, transcript_text, language, duration_seconds)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [
        title || "Untitled Transcription",
        transcript_text.trim(),
        language || "Unknown",
        duration_seconds || 0,
      ]
    );

    res.status(201).json({
      success: true,
      message: "Transcription saved successfully",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Create transcription error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to save transcription",
    });
  }
};

// Get all transcriptions
const getAllTranscriptions = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM transcriptions
       ORDER BY created_at DESC`
    );

    res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error("Get transcriptions error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch transcriptions",
    });
  }
};




const getTranscriptionById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^\d+$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid transcription ID",
      });
    }

    const result = await pool.query(
      "SELECT * FROM transcriptions WHERE id = $1",
      [Number(id)]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Transcription not found",
      });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Get transcription by ID error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch transcription",
    });
  }
};


// Delete a transcription
const deleteTranscription = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      "DELETE FROM transcriptions WHERE id = $1 RETURNING *",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Transcription not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Transcription deleted successfully",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Delete transcription error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to delete transcription",
    });
  }
};

const updateTranscription = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      title,
      transcript_text,
      language,
      duration_seconds,
    } = req.body;

    if (!/^\d+$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid transcription ID",
      });
    }

    if (!transcript_text || !transcript_text.trim()) {
      return res.status(400).json({
        success: false,
        message: "Transcript text is required",
      });
    }

    const result = await pool.query(
      `UPDATE transcriptions
       SET title = $1,
           transcript_text = $2,
           language = $3,
           duration_seconds = $4,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5
       RETURNING *`,
      [
        title || "Untitled Transcription",
        transcript_text.trim(),
        language || "Unknown",
        duration_seconds || 0,
        Number(id),
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Transcription not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Transcription updated successfully",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Update transcription error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to update transcription",
    });
  }
};

module.exports = {
  createTranscription,
  getAllTranscriptions,
  getTranscriptionById,
    deleteTranscription,
   updateTranscription,
};
