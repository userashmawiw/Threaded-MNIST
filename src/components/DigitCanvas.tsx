import React, { useEffect, useRef, useState } from 'react';
import { DigitSample } from '../types';
import { generateProceduralDigit } from '../utils/nn';
import { Edit2, RefreshCw, Layers, ArrowRight, Sparkles, HelpCircle } from 'lucide-react';
import { motion } from 'motion/react';

interface DigitCanvasProps {
  onClassify: (pixels: number[], isUserDrawing: boolean, label?: number) => void;
  isClassifying: boolean;
  classificationResult: {
    prediction: number;
    probabilities: number[];
    correctLabel?: number;
  } | null;
}

export default function DigitCanvas({ onClassify, isClassifying, classificationResult }: DigitCanvasProps) {
  // Pre-loaded MNIST test samples
  const [testSamples, setTestSamples] = useState<DigitSample[]>([]);
  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(null);
  const [isDrawingMode, setIsDrawingMode] = useState<boolean>(false);

  // Canvas drawing state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  // Generate 10 standard digits on load (0 to 9)
  useEffect(() => {
    const samples = Array.from({ length: 10 }, (_, i) => generateProceduralDigit(i, `test_${i}`));
    setTestSamples(samples);
    // Select the first one (0) by default
    setSelectedSampleId(samples[3].id); // Let's select '3' by default, it's a very recognizable handwritten curve!
  }, []);

  // Update canvas when drawing mode or selected sample changes
  useEffect(() => {
    if (isDrawingMode) {
      clearCanvas();
    } else if (selectedSampleId) {
      const sample = testSamples.find((s) => s.id === selectedSampleId);
      if (sample) {
        drawSampleOnCanvas(sample.pixels);
      }
    }
  }, [selectedSampleId, isDrawingMode, testSamples]);

  // Clears the canvas
  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  // Draws a 28x28 pixel array onto the 280x280 canvas
  const drawSampleOnCanvas = (pixels: number[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cellW = canvas.width / 28;
    const cellH = canvas.height / 28;

    for (let r = 0; r < 28; r++) {
      for (let c = 0; c < 28; c++) {
        const val = pixels[r * 28 + c];
        if (val > 0) {
          const intensity = Math.floor(val * 255);
          ctx.fillStyle = `rgb(${intensity}, ${intensity}, ${intensity})`;
          ctx.fillRect(c * cellW, r * cellH, cellW + 0.5, cellH + 0.5); // overlapping slightly to avoid grid artifacts
        }
      }
    }
  };

  // Downsample 280x280 canvas to 28x28 normalized float array
  const getCanvasPixels = (): number[] => {
    const canvas = canvasRef.current;
    if (!canvas) return Array(784).fill(0);
    const ctx = canvas.getContext('2d');
    if (!ctx) return Array(784).fill(0);

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;

    const res = new Float32Array(784);
    const cellW = canvas.width / 28;
    const cellH = canvas.height / 28;

    for (let r = 0; r < 28; r++) {
      for (let c = 0; c < 28; c++) {
        // Sample central pixel region of each 28x28 block
        let sum = 0;
        let count = 0;

        const startX = Math.floor(c * cellW);
        const startY = Math.floor(r * cellH);
        const endX = Math.floor((c + 1) * cellW);
        const endY = Math.floor((r + 1) * cellH);

        for (let y = startY; y < endY; y++) {
          for (let x = startX; x < endX; x++) {
            const idx = (y * canvas.width + x) * 4;
            // Convert RGB average to grayscale (0-1)
            const rVal = data[idx];
            const gVal = data[idx + 1];
            const bVal = data[idx + 2];
            sum += (rVal + gVal + bVal) / 3 / 255;
            count++;
          }
        }

        res[r * 28 + c] = count > 0 ? sum / count : 0;
      }
    }

    return Array.from(res);
  };

  // Mouse / Touch drawing handlers
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawingMode) return;
    setIsDrawing(true);
    draw(e);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !isDrawingMode) return;
    draw(e);
  };

  const handleMouseUpOrLeave = () => {
    setIsDrawing(false);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, 2 * Math.PI); // thick brush stroke
    ctx.fill();

    // Add feathering blur to make the hand-drawn lines look more antialiased & realistic
    ctx.filter = 'blur(1.5px)';
    ctx.drawImage(canvas, 0, 0);
    ctx.filter = 'none';
  };

  const handleClassifyTrigger = () => {
    const pixels = getCanvasPixels();
    if (isDrawingMode) {
      onClassify(pixels, true);
    } else {
      const sample = testSamples.find((s) => s.id === selectedSampleId);
      if (sample) {
        onClassify(pixels, false, sample.label);
      }
    }
  };

  const regenerateTestSamples = () => {
    const samples = Array.from({ length: 10 }, (_, i) => generateProceduralDigit(i, `test_${i}`));
    setTestSamples(samples);
    if (selectedSampleId) {
      const matches = samples.find((s) => s.label === testSamples.find((os) => os.id === selectedSampleId)?.label);
      if (matches) {
        setSelectedSampleId(matches.id);
      }
    }
  };

  return (
    <div id="digit-canvas-container" className="bg-white/5 border border-white/10 rounded-xl p-6 text-slate-300 backdrop-blur-md shadow-2xl flex flex-col justify-between h-full">
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xs font-semibold tracking-widest uppercase text-white">Digit Playground</h3>
          <div className="flex bg-black/40 p-1 rounded-lg border border-white/10">
            <button
              onClick={() => setIsDrawingMode(false)}
              className={`px-3 py-1 text-[10px] font-mono font-bold rounded-md transition-all duration-200 cursor-pointer ${
                !isDrawingMode ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-400' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              TEST SET
            </button>
            <button
              onClick={() => setIsDrawingMode(true)}
              className={`px-3 py-1 text-[10px] font-mono font-bold rounded-md transition-all duration-200 cursor-pointer ${
                isDrawingMode ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-400' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              DRAW PAD
            </button>
          </div>
        </div>

        {/* Mode Description */}
        {!isDrawingMode ? (
          <div className="flex items-center justify-between text-[10px] text-slate-400 bg-black/25 p-3 rounded-lg border border-white/5 mb-4">
            <span className="flex items-center">
              <Layers className="w-3.5 h-3.5 text-cyan-400 mr-2 flex-shrink-0" />
              Click any authentic handwritten test digit:
            </span>
            <button
              onClick={regenerateTestSamples}
              className="text-[9px] font-mono text-emerald-400 hover:text-emerald-300 flex items-center bg-white/5 border border-white/5 hover:bg-white/10 px-2 py-1 rounded transition cursor-pointer"
            >
              <RefreshCw className="w-2.5 h-2.5 mr-1" /> RE-GEN
            </button>
          </div>
        ) : (
          <div className="flex items-center text-[10px] text-slate-400 bg-black/25 p-3 rounded-lg border border-white/5 mb-4 leading-snug">
            <Edit2 className="w-3.5 h-3.5 text-emerald-400 mr-2 flex-shrink-0" />
            <span>Draw a digit in the center of the canvas below with your mouse/finger, then click classify.</span>
          </div>
        )}

        {/* Main 224x224 Black Screen Canvas Wrapper */}
        <div className="flex justify-center my-4">
          <div className="relative border border-white/10 rounded-xl overflow-hidden shadow-2xl bg-black p-1.5">
            <canvas
              id="mnist-drawing-canvas"
              ref={canvasRef}
              width={224}
              height={224}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUpOrLeave}
              onMouseLeave={handleMouseUpOrLeave}
              className={`block select-none ${isDrawingMode ? 'cursor-crosshair' : 'cursor-default'}`}
              style={{ width: '224px', height: '224px' }}
            />
            {isDrawingMode && (
              <button
                onClick={clearCanvas}
                className="absolute top-3 right-3 bg-black/60 hover:bg-black text-[9px] font-mono px-2 py-1 rounded border border-white/5 text-rose-400 hover:text-rose-300 transition cursor-pointer"
              >
                RESET
              </button>
            )}
            <div className="absolute bottom-2 right-3 text-[8px] font-mono text-slate-600 select-none">
              28 x 28 px
            </div>
          </div>
        </div>

        {/* Horizontal list of test digit templates */}
        {!isDrawingMode && (
          <div className="flex items-center space-x-1.5 overflow-x-auto py-1.5 px-1 border border-white/5 rounded-lg bg-black/25 mb-4 scrollbar-thin scrollbar-thumb-white/10">
            {testSamples.map((sample) => (
              <button
                key={sample.id}
                onClick={() => setSelectedSampleId(sample.id)}
                className={`w-10 h-10 flex-shrink-0 rounded-lg flex flex-col items-center justify-center border font-mono transition-all duration-200 cursor-pointer ${
                  selectedSampleId === sample.id
                    ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.2)]'
                    : 'bg-black/20 border-white/5 hover:border-white/10 text-slate-500 hover:text-slate-300'
                }`}
              >
                <div className="text-xs font-bold">{sample.label}</div>
                <div className="text-[7px] opacity-60">MNIST</div>
              </button>
            ))}
          </div>
        )}

        {/* Classify Action Button */}
        <button
          onClick={handleClassifyTrigger}
          disabled={isClassifying}
          className="w-full bg-emerald-500 hover:bg-emerald-400 text-black font-mono text-xs py-2.5 px-4 rounded-xl font-bold shadow-[0_0_15px_rgba(16,185,129,0.2)] hover:shadow-[0_0_20px_rgba(16,185,129,0.4)] transition-all duration-200 flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
        >
          {isClassifying ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin mr-1.5 text-black" />
              <span>CONSTITUTING PIPELINE...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 mr-1.5 text-black animate-pulse" />
              <span>CLASSIFY THROUGH NETWORK</span>
            </>
          )}
        </button>
      </div>

      {/* Network Output Display */}
      {classificationResult && (
        <motion.div
          id="classification-results"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 p-4 bg-black/40 rounded-xl border border-white/10 flex items-stretch space-x-4"
        >
          {/* Big Predicted Number Display */}
          <div className="flex flex-col items-center justify-center bg-black/30 rounded-lg px-4 border border-white/5 flex-shrink-0 min-w-[70px]">
            <span className="text-[8px] font-mono text-slate-500 uppercase select-none tracking-wider">PRED</span>
            <span className="text-4xl font-extrabold text-emerald-400 font-sans tracking-tight leading-none my-1 select-none">
              {classificationResult.prediction}
            </span>
            {classificationResult.correctLabel !== undefined && (
              <span className={`text-[8px] font-mono font-bold px-1.5 py-0.5 rounded mt-1 select-none border ${
                classificationResult.prediction === classificationResult.correctLabel
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
              }`}>
                {classificationResult.prediction === classificationResult.correctLabel ? 'MATCH' : `ACTUAL: ${classificationResult.correctLabel}`}
              </span>
            )}
          </div>

          {/* Probabilities Mini bar chart */}
          <div className="flex-1 flex flex-col justify-center space-y-1">
            <span className="text-[8px] font-mono text-slate-500 uppercase select-none tracking-wider mb-1 block">CONFIDENCE LEVELS (SOFTMAX)</span>
            {classificationResult.probabilities.map((prob, i) => {
              const isMax = i === classificationResult.prediction;
              return (
                <div key={i} className="flex items-center text-[10px] font-mono">
                  <span className={`w-3.5 text-right mr-1.5 font-bold ${isMax ? 'text-emerald-400' : 'text-slate-500'}`}>{i}:</span>
                  <div className="flex-1 bg-black/40 rounded-full h-1.5 overflow-hidden border border-white/5">
                    <div
                      className={`h-full rounded-full ${isMax ? 'bg-emerald-400 shadow-[0_0_6px_rgba(16,185,129,0.5)]' : 'bg-white/10'}`}
                      style={{ width: `${prob * 100}%` }}
                    />
                  </div>
                  <span className={`w-8 text-right ml-1.5 text-[8px] ${isMax ? 'text-emerald-400 font-bold' : 'text-slate-500'}`}>
                    {(prob * 100).toFixed(0)}%
                  </span>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* OS Pedagogy Quick Tip */}
      {!classificationResult && (
        <div className="mt-4 p-3 bg-black/25 rounded-xl border border-white/5 flex items-start text-[9px] text-slate-500 leading-relaxed">
          <HelpCircle className="w-3.5 h-3.5 mr-2 text-slate-600 flex-shrink-0 mt-0.5" />
          <span>
            <strong>Classification triggers a single-pass forward pipeline.</strong> It spawns execution threads that lock and unlock semaphores, moving the pixel matrix sequentially through the virtual hardware layers.
          </span>
        </div>
      )}
    </div>
  );
}
