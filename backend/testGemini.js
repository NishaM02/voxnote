require("dotenv").config();

const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    timeout: 30000,
  },
});

async function testGemini() {
  console.log("Connecting to Gemini...");

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: "Reply with only the word SUCCESS.",
    });

    console.log("Gemini Response:", response.text);
  } catch (error) {
    console.error("Error:", error.message);
  }
}

testGemini();