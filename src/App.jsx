import { useState, useRef } from "react";
import "./App.css";

function App() {
  const [isTooLoud, setIsTooLoud] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [sensitivity, setSensitivity] = useState(50);
  const rafRef = useRef(null);
  const contextRef = useRef(null);
  const streamRef = useRef(null);

  const dbToLoudness = (db) => {
    const minDb = -60;
    const maxDb = -10;
    const normalized = (db - minDb) / (maxDb - minDb);
    return Math.min(1, Math.max(0, normalized)) * 100;
  };

  const checkVolume = (analyser, dataArray, bufferLength, sensitivityRef) => {
    analyser.getByteTimeDomainData(dataArray);
    let sum = 0;
    for (let i = 0; i < bufferLength; i++) {
      const normalized = (dataArray[i] - 128) / 128;
      sum += normalized * normalized;
    }
    const rms = Math.sqrt(sum / bufferLength);
    const db = 20 * Math.log10(Math.max(rms, 0.00001));
    const loudness = dbToLoudness(db);
    const threshold = 100 - sensitivityRef.current;
    setIsTooLoud(loudness > threshold);

    rafRef.current = requestAnimationFrame(() =>
      checkVolume(analyser, dataArray, bufferLength, sensitivityRef),
    );
  };

  const startListening = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const audioContext = new AudioContext();
    await audioContext.resume();
    const source = audioContext.createMediaStreamSource(stream);
    const analyser = audioContext.createAnalyser();
    source.connect(analyser);
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const sensitivityRef = { current: sensitivity };
    streamRef.current = stream;
    contextRef.current = audioContext;
    contextRef.current._sensitivityRef = sensitivityRef; // store for onChange

    setIsListening(true);
    rafRef.current = requestAnimationFrame(() =>
      checkVolume(analyser, dataArray, bufferLength, sensitivityRef),
    );
  };

  const stopListening = () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    contextRef.current?.close();
    setIsListening(false);
    setIsTooLoud(false);
  };

  return (
    <main>
      <div className="container">
        <div className="sound-card">
          <div className={`bell ${isTooLoud ? "shake" : ""}`}>🔔</div>
          {!isListening ? (
            <button onClick={startListening}>Start Listening</button>
          ) : (
            <div className="controls">
              <label>Sensitivity</label>
              <input
                type="range"
                min="0"
                max="100"
                value={sensitivity}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setSensitivity(val);
                  if (contextRef.current?._sensitivityRef) {
                    contextRef.current._sensitivityRef.current = val;
                  }
                }}
              />
              <div className="slider-labels">
                <span>Less</span>
                <span>More</span>
              </div>
              <p>Sensitivity: {sensitivity}</p>
              <button onClick={stopListening}>Stop</button>
            </div>
          )}
          <p className="loud-warning">{isTooLoud ? "LOUD!" : ""}</p>
        </div>
      </div>
    </main>
  );
}

export default App;
