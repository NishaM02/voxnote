
import { useRef, useState } from "react";
import {
  Mic,
  ArrowLeft,
  Languages,
  CircleStop,
} from "lucide-react";
import "./Recording.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const WS_URL = API_URL.replace(/^http/, "ws") + "/live-transcription";

function Recording({ onClose }) {
  const [isRecording, setIsRecording] = useState(false);
  const [language, setLanguage] = useState("English + Hindi");
  const [duration, setDuration] = useState(0);
  const [audioUrl, setAudioUrl] = useState("");
  const [transcript, setTranscript] = useState("");
  const [interimText, setInterimText] = useState("");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const wsRef = useRef(null);
  const streamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioContextRef = useRef(null);
  const processorRef = useRef(null);
  const sourceRef = useRef(null);
  const gainRef = useRef(null);

  const chunksRef = useRef([]);
  const transcriptRef = useRef("");
  const startTimeRef = useRef(null);
  const readyRef = useRef(false);

  // Convert microphone audio to 16-bit PCM at 16 kHz
  const convertToPCM = (input, inputSampleRate) => {
    const outputSampleRate = 16000;

    if (inputSampleRate < outputSampleRate) {
      throw new Error("Unsupported microphone sample rate.");
    }

    const ratio = inputSampleRate / outputSampleRate;
    const outputLength = Math.floor(input.length / ratio);
    const output = new Int16Array(outputLength);

    for (let i = 0; i < outputLength; i++) {
      const start = Math.floor(i * ratio);
      const end = Math.min(
        Math.floor((i + 1) * ratio),
        input.length
      );

      let sum = 0;

      for (let j = start; j < end; j++) {
        sum += input[j];
      }

      const average = sum / (end - start);
      const sample = Math.max(-1, Math.min(1, average));

      output[i] =
        sample < 0
          ? sample * 32768
          : sample * 32767;
    }

    return output;
  };

  // Convert PCM data to Base64
  const pcmToBase64 = (pcmData) => {
    const bytes = new Uint8Array(
      pcmData.buffer,
      pcmData.byteOffset,
      pcmData.byteLength
    );

    let binary = "";

    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }

    return btoa(binary);
  };

  // Handle messages received from Gemini
  const handleServerMessage = (event) => {
    try {
      const message = JSON.parse(event.data);

      if (message.type === "interim") {
        setInterimText(message.text);
      }

      if (message.type === "final") {
        transcriptRef.current = [
          transcriptRef.current,
          message.text,
        ]
          .filter(Boolean)
          .join(" ");

        setTranscript(transcriptRef.current);
        setInterimText("");
      }

      if (message.type === "error") {
        setError(message.message);
      }
    } catch (err) {
      console.error("WebSocket message error:", err);
    }
  };

  // Connect to the backend and Gemini
  const connectWebSocket = () => {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(WS_URL);

      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);

          if (message.type === "connected") {
            readyRef.current = true;
            resolve();
            return;
          }

          if (message.type === "error") {
            reject(new Error(message.message));
            return;
          }

          handleServerMessage(event);
        } catch (err) {
          reject(err);
        }
      };

      ws.onerror = () => {
        reject(new Error("Unable to connect to the transcription server."));
      };

      ws.onclose = () => {
        readyRef.current = false;
      };
    });
  };

  // Start live microphone streaming
  const startAudioStreaming = (stream) => {
    const audioContext = new AudioContext();

    audioContextRef.current = audioContext;

    const source = audioContext.createMediaStreamSource(stream);
    sourceRef.current = source;

    const processor = audioContext.createScriptProcessor(
      4096,
      1,
      1
    );

    processorRef.current = processor;

    const gain = audioContext.createGain();
    gain.gain.value = 0;
    gainRef.current = gain;

    processor.onaudioprocess = (event) => {
      if (!readyRef.current) return;

      const input = event.inputBuffer.getChannelData(0);

      const pcmData = convertToPCM(
        input,
        audioContext.sampleRate
      );

      if (pcmData.length === 0) return;

      const base64Audio = pcmToBase64(pcmData);

      const ws = wsRef.current;

      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: "audio",
            data: base64Audio,
          })
        );
      }
    };

    source.connect(processor);
    processor.connect(gain);
    gain.connect(audioContext.destination);
  };

  // Start recording
  const startRecording = async () => {
    try {
      setError("");
      setAudioUrl("");
      setDuration(0);
      setTranscript("");
      setInterimText("");
      setIsSaving(false);

      transcriptRef.current = "";
      chunksRef.current = [];
      readyRef.current = false;

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });

      streamRef.current = stream;

      // Connect to Gemini first
      await connectWebSocket();

      // Start audio recording for preview
      const recorder = new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });

        setAudioUrl(URL.createObjectURL(audioBlob));
      };

      recorder.start();

      // Start PCM microphone streaming
      startAudioStreaming(stream);

      startTimeRef.current = Date.now();
      setIsRecording(true);
    } catch (err) {
      console.error("Recording error:", err);

      setError(
        err.message || "Unable to start live transcription."
      );

      cleanupRecording();
    }
  };

  // Save transcript to PostgreSQL
  const saveTranscript = async (elapsed) => {
    const finalText = transcriptRef.current.trim();

    if (!finalText) return;

    try {
      setIsSaving(true);

      const response = await fetch(
        `${API_URL}/api/transcriptions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            title: `Recording ${new Date().toLocaleString()}`,
            transcript_text: finalText,
            language,
            duration_seconds: elapsed,
          }),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to save transcription.");
      }
    } catch (err) {
      console.error("Save error:", err);
      setError("Transcription captured, but saving failed.");
    } finally {
      setIsSaving(false);
    }
  };

  // Clean up microphone and audio resources
  const cleanupRecording = () => {
    readyRef.current = false;

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }

    if (sourceRef.current) {
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }

    if (gainRef.current) {
      gainRef.current.disconnect();
      gainRef.current = null;
    }

    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  // Stop recording and save transcript
  const stopRecording = async () => {
    const elapsed = Math.floor(
      (Date.now() - startTimeRef.current) / 1000
    );

    setDuration(elapsed);
    setIsRecording(false);

    const ws = wsRef.current;

    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "stop" }));
    }

    const recorder = mediaRecorderRef.current;

    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }

    cleanupRecording();

    // Allow Gemini to return the final transcript
    await new Promise((resolve) => setTimeout(resolve, 1500));

    await saveTranscript(elapsed);

    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.close();
    }

    wsRef.current = null;
  };

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(
      remainingSeconds
    ).padStart(2, "0")}`;
  };

  return (
    <div className="recording-page">
      <button className="back-button" onClick={onClose}>
        <ArrowLeft size={18} /> Back to Dashboard
      </button>

      <div className="recording-card">
        <span className="recording-label">VOXNOTE STUDIO</span>

        <h1>New Recording</h1>

        <p>
          Capture your voice and convert it into text in real time.
        </p>

        <div className="language-selector">
          <Languages size={18} />

          <select
            value={language}
            disabled={isRecording}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option>English + Hindi</option>
            <option>English</option>
            <option>Hindi</option>
            <option>Kannada</option>
          </select>
        </div>

        <div className={`microphone-circle ${isRecording ? "active" : ""}`}>
          <Mic size={42} />
        </div>

        <h2>
          {isRecording ? "Listening to your voice..." : "Ready to record?"}
        </h2>

        <h2 className="recording-timer">
          {formatTime(duration)}
        </h2>

        <p>
          {isRecording
            ? "Your speech is being transcribed live."
            : "Click below to start your recording."}
        </p>

        {!isRecording ? (
          <button className="record-button" onClick={startRecording}>
            <Mic size={18} /> Start Recording
          </button>
        ) : (
          <button className="record-button stop" onClick={stopRecording}>
            <CircleStop size={18} /> Stop Recording
          </button>
        )}

        <div className="recording-status">
          <span className={`status-dot ${isRecording ? "active" : ""}`} />

          {isRecording
            ? "Live transcription in progress"
            : "Microphone is inactive"}
        </div>

        {error && <p className="recording-error">{error}</p>}

        {isSaving && <p>Saving transcription...</p>}

        <div className="transcription-result">
          <h3>Live Transcription</h3>

          <div className="transcription-text">
            {transcript || interimText ? (
              <>
                <span>{transcript}</span>{" "}
                <span className="interim-text">{interimText}</span>
              </>
            ) : (
              <span className="transcription-placeholder">
                Your spoken words will appear here...
              </span>
            )}
          </div>
        </div>

        {audioUrl && (
          <div className="audio-preview">
            <h3>Recording Preview</h3>
            <audio controls src={audioUrl} />
          </div>
        )}
      </div>
    </div>
  );
}

export default Recording;
