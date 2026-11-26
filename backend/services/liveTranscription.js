
require("dotenv").config();

const { GoogleGenAI } = require("@google/genai");

const MODEL = "gemini-3.5-transcribe-live";

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing from .env");
  }

  return new GoogleGenAI({ apiKey });
}

async function startLiveTranscription(browserSocket) {
  let session;

  try {
    const ai = createGeminiClient();

    session = await ai.live.connect({
      model: MODEL,
      config: {
        responseModalities: ["TEXT"],
        inputAudioTranscription: {
          mode: "verbatim",
        },
      },
      callbacks: {
        onopen: () => {
          console.log("Gemini Live connected");
        },

        onmessage: (message) => {
          const content = message.serverContent;

          if (!content || browserSocket.readyState !== 1) return;

          if (content.interimInputTranscription?.text) {
            browserSocket.send(
              JSON.stringify({
                type: "interim",
                text: content.interimInputTranscription.text,
              })
            );
          }

          if (content.inputTranscription?.text) {
            browserSocket.send(
              JSON.stringify({
                type: "final",
                text: content.inputTranscription.text,
              })
            );
          }
        },

        onerror: (error) => {
          console.error("Gemini Live error:", error.message);

          if (browserSocket.readyState === 1) {
            browserSocket.send(
              JSON.stringify({
                type: "error",
                message: error.message,
              })
            );
          }
        },

        onclose: () => {
          console.log("Gemini Live session closed");
        },
      },
    });

    if (browserSocket.readyState !== 1) {
      session.close();
      return;
    }

    browserSocket.send(
      JSON.stringify({
        type: "connected",
        message: "Live transcription is ready!",
      })
    );

    browserSocket.on("message", (data) => {
      try {
        const message = JSON.parse(data.toString());

        if (message.type === "audio" && message.data) {
          session.sendRealtimeInput({
            audio: {
              data: message.data,
              mimeType: "audio/pcm;rate=16000",
            },
          });
        }

        if (message.type === "stop") {
          session.sendRealtimeInput({
            audioStreamEnd: true,
          });
        }
      } catch (error) {
        console.error("Browser message error:", error.message);
      }
    });

    browserSocket.on("close", () => {
      if (session) session.close();
    });

    browserSocket.on("error", (error) => {
      console.error("Browser WebSocket error:", error.message);

      if (session) session.close();
    });
  } catch (error) {
    console.error("Live transcription setup failed:", error);

    if (browserSocket.readyState === 1) {
      browserSocket.send(
        JSON.stringify({
          type: "error",
          message: "Unable to start live transcription.",
        })
      );
    }

    if (session) session.close();
  }
}

module.exports = { startLiveTranscription };
