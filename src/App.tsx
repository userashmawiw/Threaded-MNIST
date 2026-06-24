import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Cpu,
  Bookmark,
  Zap,
  BookOpen,
  Info,
  Layers,
  Activity,
  Sliders,
  HelpCircle,
  HelpCircle as QuestionIcon
} from 'lucide-react';

import {
  ThreadState,
  SemaphoreState,
  LogMessage,
  SimulationConfig,
  SimulationStats,
  DigitSample
} from './types';

import {
  SimpleNeuralNetwork,
  generateDataset,
  generateProceduralDigit,
  getPretrainedNetwork
} from './utils/nn';

import ThreadVisualizer from './components/ThreadVisualizer';
import SemaphoreVisualizer from './components/SemaphoreVisualizer';
import DigitCanvas from './components/DigitCanvas';
import ConsolePanel from './components/ConsolePanel';
import TrainingChart from './components/TrainingChart';

export default function App() {
  // ============================================================================
  // Neural Network & Dataset State (Managed via Refs to prevent excessive re-renders)
  // ============================================================================
  const nnRef = useRef<SimpleNeuralNetwork>(new SimpleNeuralNetwork());
  const trainDatasetRef = useRef<DigitSample[]>([]);
  const testDatasetRef = useRef<DigitSample[]>([]);

  // ============================================================================
  // Config & Control State
  // ============================================================================
  const [config, setConfig] = useState<SimulationConfig>({
    numFlattenThreads: 20, // 20 threads for layer 1 as requested!
    numDense1Threads: 10,
    numDense2Threads: 5,
    epochs: 5,
    batchSize: 32,
    speed: 60 // 1 to 100 scale
  });

  const [stats, setStats] = useState<SimulationStats>({
    epoch: 0,
    batchIdx: 0,
    totalBatches: 0,
    loss: 0,
    avgLoss: 0,
    accuracy: 0,
    isRunning: false,
    isPaused: false
  });

  const [testAccuracy, setTestAccuracy] = useState<number | null>(null);

  // ============================================================================
  // Pipeline Threads & Semaphore States
  // ============================================================================
  const [threads, setThreads] = useState<ThreadState[]>([]);
  const [semFlatToD1, setSemFlatToD1] = useState<SemaphoreState>({
    name: 'sem_flat_to_d1',
    count: 0,
    waitingThreads: []
  });
  const [semD1ToD2, setSemD1ToD2] = useState<SemaphoreState>({
    name: 'sem_d1_to_d2',
    count: 0,
    waitingThreads: []
  });

  // ============================================================================
  // Logs and Charts
  // ============================================================================
  const [logs, setLogs] = useState<LogMessage[]>([]);
  const [history, setHistory] = useState<{ loss: number; accuracy: number; epoch: number; batchIdx: number }[]>([]);

  // ============================================================================
  // Digit Playground Classification State
  // ============================================================================
  const [isClassifying, setIsClassifying] = useState<boolean>(false);
  const [classificationResult, setClassificationResult] = useState<{
    prediction: number;
    probabilities: number[];
    correctLabel?: number;
  } | null>(null);

  // ============================================================================
  // Helper: Append terminal log message
  // ============================================================================
  const addLog = (text: string, type: LogMessage['type'] = 'info', epoch = 0, batchIdx = 0) => {
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setLogs((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).substring(7),
        timestamp: time,
        epoch,
        batchIdx,
        text,
        type
      }
    ]);
  };

  // Initialize datasets and pre-train slightly on mount
  useEffect(() => {
    trainDatasetRef.current = generateDataset(320); // 10 batches of 32
    testDatasetRef.current = generateDataset(60);

    // Initial state setup
    addLog('System initialized. MNIST dataset procedurally loaded.', 'success');
    addLog(`Train set: ${trainDatasetRef.current.length} samples. Test set: ${testDatasetRef.current.length} samples.`, 'info');
    addLog('Pre-loaded simple model weights with He Normal distribution.', 'info');

    // Run quick initial evaluation
    const initialEval = nnRef.current.evaluate(testDatasetRef.current);
    setTestAccuracy(initialEval.accuracy);
    addLog(`Initial model accuracy on test set: ${(initialEval.accuracy * 100).toFixed(1)}%`, 'success');
  }, []);

  // ============================================================================
  // Reset Network Weights
  // ============================================================================
  const handleResetNetwork = () => {
    nnRef.current = new SimpleNeuralNetwork();
    const initialEval = nnRef.current.evaluate(testDatasetRef.current);
    setTestAccuracy(initialEval.accuracy);
    setHistory([]);
    setStats((prev) => ({
      ...prev,
      epoch: 0,
      batchIdx: 0,
      loss: 0,
      avgLoss: 0,
      accuracy: initialEval.accuracy
    }));
    addLog('Neural network weights reset to He Normal distribution values.', 'warning');
    addLog(`Test set accuracy: ${(initialEval.accuracy * 100).toFixed(1)}%`, 'info');
  };

  // ============================================================================
  // Warp Train: Instantly trains model to high accuracy
  // ============================================================================
  const handleWarpTrain = () => {
    addLog('Executing high-speed pre-training (bypassing visual thread scheduler)...', 'warning');
    const nn = getPretrainedNetwork(400);
    nnRef.current = nn;
    const initialEval = nnRef.current.evaluate(testDatasetRef.current);
    setTestAccuracy(initialEval.accuracy);

    // Populate fake timeline history representing convergence
    const points = [];
    let l = 1.8;
    let acc = 0.12;
    for (let i = 0; i < 20; i++) {
      l = l * 0.75 + Math.random() * 0.08;
      acc = acc * 0.8 + initialEval.accuracy * 0.2 + Math.random() * 0.02;
      if (acc > initialEval.accuracy) acc = initialEval.accuracy;
      points.push({ loss: l, accuracy: acc, epoch: Math.floor(i / 4), batchIdx: i % 4 });
    }
    points.push({ loss: initialEval.loss, accuracy: initialEval.accuracy, epoch: 5, batchIdx: 0 });

    setHistory(points);
    setStats((prev) => ({
      ...prev,
      epoch: 5,
      batchIdx: 0,
      loss: initialEval.loss,
      avgLoss: initialEval.loss,
      accuracy: initialEval.accuracy
    }));

    addLog('Pre-training complete! Network is fully convergent.', 'success');
    addLog(`Accuracy achieved on test set: ${(initialEval.accuracy * 100).toFixed(1)}%`, 'success');
  };

  // ============================================================================
  // Thread Simulation Logic Engine (Runs in background loop)
  // ============================================================================
  const simStateRef = useRef({
    isRunning: false,
    isPaused: false,
    epoch: 0,
    batchIdx: 0,
    stage: 'flatten' as 'flatten' | 'dense1' | 'dense2' | 'complete',
    currentThreads: [] as ThreadState[],
    epochLossSum: 0,
    totalLossSum: 0,
    correctCount: 0,
    totalSamplesProcessed: 0
  });

  // Track config in ref for simulation ticks
  const configRef = useRef(config);
  useEffect(() => {
    configRef.current = config;
  }, [config]);

  // Handle Play/Pause
  const handleTogglePlay = () => {
    if (!stats.isRunning) {
      // Start fresh simulation
      simStateRef.current = {
        isRunning: true,
        isPaused: false,
        epoch: 0,
        batchIdx: 0,
        stage: 'flatten',
        currentThreads: [],
        epochLossSum: 0,
        totalLossSum: 0,
        correctCount: 0,
        totalSamplesProcessed: 0
      };

      setHistory([]);
      setStats({
        epoch: 0,
        batchIdx: 0,
        totalBatches: Math.floor(trainDatasetRef.current.length / config.batchSize),
        loss: 0,
        avgLoss: 0,
        accuracy: 0,
        isRunning: true,
        isPaused: false
      });

      addLog(`\n============================================================`, 'info');
      addLog(`MNIST Threaded Training Simulation Started`, 'success');
      addLog(`Layers : Flatten | Dense(32, relu) | Dense(10, softmax)`, 'info');
      addLog(`Epochs : ${config.epochs}  |  Batch size : ${config.batchSize}  |  Batches/epoch: ${Math.floor(trainDatasetRef.current.length / config.batchSize)}`, 'info');
      addLog(`Semaphores: sem_flat_to_d1 (0), sem_d1_to_d2 (0) — reused across epochs`, 'info');
      addLog(`============================================================\n`, 'info');

      // Setup initial threads for batch 0
      setupBatchThreads(0, 0);
    } else {
      // Toggle pause
      const nextPaused = !stats.isPaused;
      simStateRef.current.isPaused = nextPaused;
      setStats((prev) => ({ ...prev, isPaused: nextPaused }));
      addLog(nextPaused ? 'Simulation paused.' : 'Simulation resumed.', 'warning');
    }
  };

  const handleStopSimulation = () => {
    simStateRef.current.isRunning = false;
    setStats((prev) => ({ ...prev, isRunning: false, isPaused: false }));
    setThreads([]);
    setSemFlatToD1({ name: 'sem_flat_to_d1', count: 0, waitingThreads: [] });
    setSemD1ToD2({ name: 'sem_d1_to_d2', count: 0, waitingThreads: [] });
    addLog('Simulation stopped by user.', 'error');
  };

  // Helper to initialize thread representations for a batch
  const setupBatchThreads = (epoch: number, batchIdx: number) => {
    const numFlat = configRef.current.numFlattenThreads;
    const numD1 = configRef.current.numDense1Threads;
    const numD2 = configRef.current.numDense2Threads;

    const newThreads: ThreadState[] = [];

    // Flatten threads (starts in 'running' state)
    for (let i = 0; i < numFlat; i++) {
      newThreads.push({
        id: `flat_t_${i}`,
        name: `Flatten_T${i + 1}`,
        layer: 'flatten',
        status: 'running',
        batchIdx,
        epoch,
        progress: 0
      });
    }

    // Dense1 threads (starts in 'waiting' state, queued on sem_flat_to_d1)
    const d1WaitingNames: string[] = [];
    for (let i = 0; i < numD1; i++) {
      const name = `Dense1_T${i + 1}`;
      d1WaitingNames.push(name);
      newThreads.push({
        id: `d1_t_${i}`,
        name,
        layer: 'dense1',
        status: 'waiting',
        batchIdx,
        epoch,
        progress: 0
      });
    }

    // Dense2 threads (starts in 'waiting' state, queued on sem_d1_to_d2)
    const d2WaitingNames: string[] = [];
    for (let i = 0; i < numD2; i++) {
      const name = `Dense2_T${i + 1}`;
      d2WaitingNames.push(name);
      newThreads.push({
        id: `d2_t_${i}`,
        name,
        layer: 'dense2',
        status: 'waiting',
        batchIdx,
        epoch,
        progress: 0
      });
    }

    simStateRef.current.currentThreads = newThreads;
    simStateRef.current.stage = 'flatten';
    simStateRef.current.epoch = epoch;
    simStateRef.current.batchIdx = batchIdx;

    setThreads(newThreads);
    setSemFlatToD1({
      name: 'sem_flat_to_d1',
      count: 0,
      waitingThreads: d1WaitingNames
    });
    setSemD1ToD2({
      name: 'sem_d1_to_d2',
      count: 0,
      waitingThreads: d2WaitingNames
    });

    addLog(`\n  [Epoch ${epoch + 1} | Batch ${batchIdx + 1}] --- New Pipeline Batch ---`, 'info', epoch, batchIdx);
    addLog(`  [Epoch ${epoch + 1} | Batch ${batchIdx + 1}] Flatten-threads  : Spawning ${numFlat} threads concurrently to slice and flatten batch x_train`, 'flatten', epoch, batchIdx);
    addLog(`  [Epoch ${epoch + 1} | Batch ${batchIdx + 1}] Dense1-threads   : Spawning ${numD1} threads. All BLOCKED on sem_flat_to_d1.acquire()`, 'dense1', epoch, batchIdx);
    addLog(`  [Epoch ${epoch + 1} | Batch ${batchIdx + 1}] Dense2-threads   : Spawning ${numD2} threads. All BLOCKED on sem_d1_to_d2.acquire()`, 'dense2', epoch, batchIdx);
  };

  // Simulation execution loop
  useEffect(() => {
    let timer: NodeJS.Timeout;

    const tick = () => {
      const state = simStateRef.current;
      if (!state.isRunning || state.isPaused) return;

      const currentSpeed = configRef.current.speed;

      // "Warp" fast speed mode
      if (currentSpeed >= 95) {
        // Run multiple full batches instantly in one frame to speed up training
        const numBatches = Math.floor(trainDatasetRef.current.length / configRef.current.batchSize);
        let batchCountThisTick = 0;

        while (state.isRunning && batchCountThisTick < 4) {
          executeInstantBatch();
          batchCountThisTick++;
        }
        return;
      }

      // Visual tick speed delay
      const delay = Math.max(10, 1000 - currentSpeed * 9.5);

      // Perform state transition
      const updatedThreads = [...state.currentThreads];

      if (state.stage === 'flatten') {
        // Update random subset of running threads
        let allCompleted = true;
        updatedThreads.forEach((t) => {
          if (t.layer === 'flatten') {
            if (t.status === 'running') {
              const delta = 15 + Math.random() * 25;
              t.progress = Math.min(100, t.progress + delta);
              if (t.progress >= 100) {
                t.status = 'completed';
              } else {
                allCompleted = false;
              }
            }
          }
        });

        setThreads(updatedThreads);

        if (allCompleted) {
          // Release Semaphore 1
          setSemFlatToD1((prev) => ({ ...prev, count: 1, waitingThreads: [] }));
          addLog(`  [Epoch ${state.epoch + 1} | Batch ${state.batchIdx + 1}] Flatten-threads  : Finished processing batch. Signaling sem_flat_to_d1.release()`, 'flatten', state.epoch, state.batchIdx);

          // Unblock Dense1 threads
          updatedThreads.forEach((t) => {
            if (t.layer === 'dense1') {
              t.status = 'running';
            }
          });
          state.stage = 'dense1';
          addLog(`  [Epoch ${state.epoch + 1} | Batch ${state.batchIdx + 1}] Dense1-threads   : Acquired sem_flat_to_d1. Executing Layer 2 (128-node Dense ReLU)`, 'dense1', state.epoch, state.batchIdx);
        }
      } else if (state.stage === 'dense1') {
        let allCompleted = true;
        updatedThreads.forEach((t) => {
          if (t.layer === 'dense1') {
            if (t.status === 'running') {
              const delta = 15 + Math.random() * 25;
              t.progress = Math.min(100, t.progress + delta);
              if (t.progress >= 100) {
                t.status = 'completed';
              } else {
                allCompleted = false;
              }
            }
          }
        });

        setThreads(updatedThreads);

        if (allCompleted) {
          // Release Semaphore 2
          setSemD1ToD2((prev) => ({ ...prev, count: 1, waitingThreads: [] }));
          addLog(`  [Epoch ${state.epoch + 1} | Batch ${state.batchIdx + 1}] Dense1-threads   : Finished ReLU activation. Computing tape gradients. Signaling sem_d1_to_d2.release()`, 'dense1', state.epoch, state.batchIdx);

          // Unblock Dense2 threads
          updatedThreads.forEach((t) => {
            if (t.layer === 'dense2') {
              t.status = 'running';
            }
          });
          state.stage = 'dense2';
          addLog(`  [Epoch ${state.epoch + 1} | Batch ${state.batchIdx + 1}] Dense2-threads   : Acquired sem_d1_to_d2. Forward Softmax & applying backpropagation`, 'dense2', state.epoch, state.batchIdx);
        }
      } else if (state.stage === 'dense2') {
        let allCompleted = true;
        updatedThreads.forEach((t) => {
          if (t.layer === 'dense2') {
            if (t.status === 'running') {
              const delta = 15 + Math.random() * 25;
              t.progress = Math.min(100, t.progress + delta);
              if (t.progress >= 100) {
                t.status = 'completed';
              } else {
                allCompleted = false;
              }
            }
          }
        });

        setThreads(updatedThreads);

        if (allCompleted) {
          // Execution complete: Run actual math backprop step on this batch
          const startIdx = state.batchIdx * configRef.current.batchSize;
          const endIdx = startIdx + configRef.current.batchSize;
          const batchSamples = trainDatasetRef.current.slice(startIdx, endIdx);

          if (batchSamples.length > 0) {
            const batchX = batchSamples.map((s) => s.pixels);
            const batchY = batchSamples.map((s) => s.label);

            // Backprop and SGD
            const lossVal = nnRef.current.trainBatch(batchX, batchY, 0.15);
            state.epochLossSum += lossVal;
            state.totalLossSum += lossVal;

            // Track training batch accuracy
            let correct = 0;
            batchSamples.forEach((s) => {
              const out = nnRef.current.forward(s.pixels);
              const pred = out.a2.indexOf(Math.max(...out.a2));
              if (pred === s.label) correct++;
            });
            state.correctCount += correct;
            state.totalSamplesProcessed += batchSamples.length;

            const accuracy = state.correctCount / state.totalSamplesProcessed;

            addLog(`  [Epoch ${state.epoch + 1} | Batch ${state.batchIdx + 1}] Dense2-threads   : SGD gradient weights adjusted. Batch loss: ${lossVal.toFixed(4)}`, 'dense2', state.epoch, state.batchIdx);

            const numBatches = Math.floor(trainDatasetRef.current.length / configRef.current.batchSize);

            // Update stats & chart
            setStats((prev) => ({
              ...prev,
              epoch: state.epoch,
              batchIdx: state.batchIdx,
              loss: lossVal,
              avgLoss: state.epochLossSum / (state.batchIdx + 1),
              accuracy
            }));

            setHistory((prev) => [
              ...prev,
              {
                loss: lossVal,
                accuracy,
                epoch: state.epoch,
                batchIdx: state.batchIdx
              }
            ]);
          }

          state.stage = 'complete';
        }
      } else if (state.stage === 'complete') {
        const numBatches = Math.floor(trainDatasetRef.current.length / configRef.current.batchSize);

        if (state.batchIdx + 1 < numBatches) {
          // Next batch
          setupBatchThreads(state.epoch, state.batchIdx + 1);
        } else {
          // Epoch complete
          const avgLoss = state.epochLossSum / numBatches;
          addLog(`\n  ► Epoch ${state.epoch + 1} Complete — Average training loss: ${avgLoss.toFixed(4)}`, 'success', state.epoch);

          if (state.epoch + 1 < configRef.current.epochs) {
            // Next epoch
            state.epochLossSum = 0;
            setupBatchThreads(state.epoch + 1, 0);
          } else {
            // Simulation Complete
            state.isRunning = false;
            setStats((prev) => ({ ...prev, isRunning: false }));
            addLog(`\n============================================================`, 'info');
            addLog(`Simulation Training Complete! Run final evaluation...`, 'success');

            // Final test evaluation
            const finalEval = nnRef.current.evaluate(testDatasetRef.current);
            setTestAccuracy(finalEval.accuracy);
            addLog(`Final Test Loss     : ${finalEval.loss.toFixed(4)}`, 'info');
            addLog(`Final Test Accuracy : ${(finalEval.accuracy * 100).toFixed(1)}%`, 'success');
            addLog(`============================================================\n`, 'info');
          }
        }
      }

      timer = setTimeout(tick, delay);
    };

    // Helper: processes a batch instantly without thread animations
    const executeInstantBatch = () => {
      const state = simStateRef.current;
      const numBatches = Math.floor(trainDatasetRef.current.length / configRef.current.batchSize);

      const startIdx = state.batchIdx * configRef.current.batchSize;
      const endIdx = startIdx + configRef.current.batchSize;
      const batchSamples = trainDatasetRef.current.slice(startIdx, endIdx);

      if (batchSamples.length > 0) {
        const batchX = batchSamples.map((s) => s.pixels);
        const batchY = batchSamples.map((s) => s.label);

        const lossVal = nnRef.current.trainBatch(batchX, batchY, 0.15);
        state.epochLossSum += lossVal;
        state.totalLossSum += lossVal;

        let correct = 0;
        batchSamples.forEach((s) => {
          const out = nnRef.current.forward(s.pixels);
          const pred = out.a2.indexOf(Math.max(...out.a2));
          if (pred === s.label) correct++;
        });
        state.correctCount += correct;
        state.totalSamplesProcessed += batchSamples.length;

        const accuracy = state.correctCount / state.totalSamplesProcessed;

        setStats((prev) => ({
          ...prev,
          epoch: state.epoch,
          batchIdx: state.batchIdx,
          loss: lossVal,
          avgLoss: state.epochLossSum / (state.batchIdx + 1),
          accuracy
        }));

        setHistory((prev) => [
          ...prev,
          {
            loss: lossVal,
            accuracy,
            epoch: state.epoch,
            batchIdx: state.batchIdx
          }
        ]);
      }

      // Advance indices
      if (state.batchIdx + 1 < numBatches) {
        state.batchIdx++;
      } else {
        const avgLoss = state.epochLossSum / numBatches;
        addLog(`  ► Epoch ${state.epoch + 1} Complete — Average training loss: ${avgLoss.toFixed(4)}`, 'success', state.epoch);

        if (state.epoch + 1 < configRef.current.epochs) {
          state.epoch++;
          state.batchIdx = 0;
          state.epochLossSum = 0;
        } else {
          state.isRunning = false;
          setStats((prev) => ({ ...prev, isRunning: false }));
          addLog(`\n============================================================`, 'info');
          addLog(`Simulation Training Complete! Run final evaluation...`, 'success');

          const finalEval = nnRef.current.evaluate(testDatasetRef.current);
          setTestAccuracy(finalEval.accuracy);
          addLog(`Final Test Loss     : ${finalEval.loss.toFixed(4)}`, 'info');
          addLog(`Final Test Accuracy : ${(finalEval.accuracy * 100).toFixed(1)}%`, 'success');
          addLog(`============================================================\n`, 'info');
        }
      }
    };

    if (stats.isRunning && !stats.isPaused) {
      timer = setTimeout(tick, 10);
    }

    return () => clearTimeout(timer);
  }, [stats.isRunning, stats.isPaused]);

  // ============================================================================
  // Direct Classification Trigger (Digit Playground)
  // ============================================================================
  const handleDirectClassify = (pixels: number[], isUserDrawing: boolean, correctLabel?: number) => {
    setIsClassifying(true);
    setClassificationResult(null);

    addLog(`\n============================================================`, 'info');
    addLog(`Classifying target handwritten digit via 3-stage thread pipeline...`, 'success');

    // Simulate single-pass pipeline execution
    setTimeout(() => {
      addLog(`[Stage 1/3] Spawned specialized Flatten_Thread_Classify to flatten 28x28 matrix.`, 'flatten');
      addLog(`[Stage 1/3] Signaled sem_flat_to_d1.release()`, 'flatten');

      setTimeout(() => {
        addLog(`[Stage 2/3] Dense1_Thread_Classify acquired sem_flat_to_d1. Forward Dense Layer (128 neurons, ReLU)`, 'dense1');
        addLog(`[Stage 2/3] Signaled sem_d1_to_d2.release()`, 'dense1');

        setTimeout(() => {
          addLog(`[Stage 3/3] Dense2_Thread_Classify acquired sem_d1_to_d2. Applied Softmax normalization.`, 'dense2');

          // Compute prediction
          const result = nnRef.current.forward(pixels);
          const maxVal = Math.max(...result.a2);
          const pred = result.a2.indexOf(maxVal);

          addLog(`[Stage 3/3] Logits classification resolved. Predicted Label: ${pred} (Confidence: ${(maxVal * 100).toFixed(1)}%)`, 'success');
          addLog(`============================================================\n`, 'info');

          setClassificationResult({
            prediction: pred,
            probabilities: result.a2,
            correctLabel
          });
          setIsClassifying(false);
        }, 300);
      }, 300);
    }, 300);
  };

  const handleConfigChange = (key: keyof SimulationConfig, val: number) => {
    setConfig((prev) => ({ ...prev, [key]: val }));
  };

  const getStageDisplay = () => {
    if (!stats.isRunning) return 'IDLE';
    if (stats.isPaused) return 'PAUSED';
    const stage = simStateRef.current.stage;
    return stage.toUpperCase();
  };

  return (
    <div className="min-h-screen bg-[#050608] text-slate-300 flex flex-col justify-between selection:bg-emerald-500/20 font-sans">
      {/* Upper Navigation / Decorative System Rail */}
      <header id="app-header" className="bg-white/5 border-b border-white/10 backdrop-blur-md sticky top-0 z-50 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="bg-emerald-500/10 border border-emerald-500/30 p-2.5 rounded-xl shadow-lg shadow-emerald-500/10">
            <Cpu className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-sm font-bold tracking-widest text-white uppercase italic flex items-center gap-1.5">
                Threaded MNIST Simulator
                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.8)]"></span>
              </h1>

            </div>
            <p className="text-[10px] text-slate-500 font-mono mt-0.5 uppercase tracking-wider">
              Thread-per-Layer Pipeline with Minimum Semaphores Coordination
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3 text-xs font-mono">
          <div className="flex items-center space-x-2 bg-black/40 px-3.5 py-1.5 rounded-xl border border-white/5">
            <span className="text-[9px] text-slate-500 uppercase select-none tracking-wider">PIPELINE STATUS:</span>
            <span className={`text-[9px] font-bold uppercase tracking-wider ${
              stats.isPaused ? 'text-amber-400' : stats.isRunning ? 'text-emerald-400 animate-pulse' : 'text-slate-500'
            }`}>
              {getStageDisplay()}
            </span>
          </div>
          <div className="hidden sm:flex items-center space-x-2 bg-black/40 px-3.5 py-1.5 rounded-xl border border-white/5 text-[9px] tracking-wider">
            <span className="text-slate-500 select-none uppercase">TEST ACCURACY:</span>
            <span className="font-bold text-emerald-400">
              {testAccuracy !== null ? `${(testAccuracy * 100).toFixed(1)}%` : '---'}
            </span>
          </div>
        </div>
      </header>

      {/* Main Grid Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* ============================================================================
            LEFT COLUMN (4 spans): Control Center & Curves
            ============================================================================ */}
        <div className="lg:col-span-4 flex flex-col space-y-4">
          {/* Controls Panel */}
          <div id="controls-panel" className="bg-white/5 border border-white/10 rounded-xl p-6 backdrop-blur-md shadow-2xl flex flex-col justify-between">
            <div>
              <div className="flex items-center space-x-2 mb-4 pb-3 border-b border-white/10">
                <Sliders className="w-4 h-4 text-emerald-400" />
                <h2 className="text-xs font-bold tracking-widest uppercase text-white">Simulation Controls</h2>
              </div>

              {/* Simulation Parameters */}
              <div className="space-y-4 mb-4">
                {/* Threads Config input 1 */}
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <span className="font-mono text-[10px] text-slate-400 flex items-center uppercase tracking-wider">
                      <Layers className="w-3.5 h-3.5 mr-1.5 text-cyan-400" />
                      Flatten Layer Threads
                    </span>
                    <span className="font-mono font-bold text-cyan-400 text-xs bg-black/40 px-2 py-0.5 rounded border border-white/5">
                      {config.numFlattenThreads}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="32"
                    disabled={stats.isRunning}
                    value={config.numFlattenThreads}
                    onChange={(e) => handleConfigChange('numFlattenThreads', parseInt(e.target.value))}
                    className="w-full accent-cyan-400 h-1 rounded-lg bg-black cursor-pointer disabled:opacity-30"
                  />
                  <span className="text-[9px] text-slate-500 italic block mt-1">
                    (Cooperatively processes segments of the BATCH array concurrently)
                  </span>
                </div>

                {/* Threads Config input 2 */}
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <span className="font-mono text-[10px] text-slate-400 flex items-center uppercase tracking-wider">
                      <Layers className="w-3.5 h-3.5 mr-1.5 text-purple-400" />
                      Dense 1 Layer Threads
                    </span>
                    <span className="font-mono font-bold text-purple-400 text-xs bg-black/40 px-2 py-0.5 rounded border border-white/5">
                      {config.numDense1Threads}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="32"
                    disabled={stats.isRunning}
                    value={config.numDense1Threads}
                    onChange={(e) => handleConfigChange('numDense1Threads', parseInt(e.target.value))}
                    className="w-full accent-purple-500 h-1 rounded-lg bg-black cursor-pointer disabled:opacity-30"
                  />
                </div>

                {/* Threads Config input 3 */}
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <span className="font-mono text-[10px] text-slate-400 flex items-center uppercase tracking-wider">
                      <Layers className="w-3.5 h-3.5 mr-1.5 text-fuchsia-400" />
                      Dense 2 Layer Threads
                    </span>
                    <span className="font-mono font-bold text-fuchsia-400 text-xs bg-black/40 px-2 py-0.5 rounded border border-white/5">
                      {config.numDense2Threads}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="32"
                    disabled={stats.isRunning}
                    value={config.numDense2Threads}
                    onChange={(e) => handleConfigChange('numDense2Threads', parseInt(e.target.value))}
                    className="w-full accent-fuchsia-500 h-1 rounded-lg bg-black cursor-pointer disabled:opacity-30"
                  />
                </div>

                {/* Speed Slider */}
                <div>
                  <div className="flex justify-between items-center text-xs mb-1">
                    <span className="font-mono text-[10px] text-slate-400 flex items-center uppercase tracking-wider">
                      <Zap className="w-3.5 h-3.5 mr-1.5 text-amber-400" />
                      Simulation Speed
                    </span>
                    <span className="font-mono font-bold text-amber-400 text-xs bg-black/40 px-2 py-0.5 rounded border border-white/5">
                      {config.speed >= 95 ? 'WARP ⚡' : `${config.speed}%`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="100"
                    value={config.speed}
                    onChange={(e) => handleConfigChange('speed', parseInt(e.target.value))}
                    className="w-full accent-amber-500 h-1 rounded-lg bg-black cursor-pointer"
                  />
                  <span className="text-[9px] text-slate-500 italic block mt-1">
                    (Warp speed runs pipeline operations instantly)
                  </span>
                </div>

                {/* Epochs and Batch size (Simple row) */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[9px] font-mono text-slate-500 mb-1.5 uppercase tracking-wider">EPOCHS</label>
                    <select
                      disabled={stats.isRunning}
                      value={config.epochs}
                      onChange={(e) => handleConfigChange('epochs', parseInt(e.target.value))}
                      className="w-full bg-black/40 border border-white/10 text-slate-300 text-xs px-3 py-2 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-30 cursor-pointer"
                    >
                      <option value="2">2 Epochs</option>
                      <option value="5">5 Epochs</option>
                      <option value="10">10 Epochs</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[9px] font-mono text-slate-500 mb-1.5 uppercase tracking-wider">BATCH SIZE</label>
                    <select
                      disabled={stats.isRunning}
                      value={config.batchSize}
                      onChange={(e) => handleConfigChange('batchSize', parseInt(e.target.value))}
                      className="w-full bg-black/40 border border-white/10 text-slate-300 text-xs px-3 py-2 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-30 cursor-pointer"
                    >
                      <option value="16">16 Samples</option>
                      <option value="32">32 Samples</option>
                      <option value="64">64 Samples</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Main Action Control Buttons */}
              <div className="grid grid-cols-2 gap-2 mt-4 pt-4 border-t border-white/10">
                <button
                  onClick={handleTogglePlay}
                  className={`w-full py-2.5 px-4 rounded-xl font-mono text-xs font-bold transition-all duration-250 flex items-center justify-center space-x-2 cursor-pointer border-none shadow-[0_0_15px_rgba(16,185,129,0.2)] ${
                    stats.isPaused || !stats.isRunning
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-black hover:shadow-[0_0_20px_rgba(16,185,129,0.4)]'
                      : 'bg-amber-500 hover:bg-amber-400 text-black shadow-[0_0_15px_rgba(245,158,11,0.2)] hover:shadow-[0_0_20px_rgba(245,158,11,0.4)]'
                  }`}
                >
                  {stats.isPaused || !stats.isRunning ? (
                    <>
                      <Play className="w-4 h-4 fill-current mr-1" />
                      <span>{stats.isPaused ? 'RESUME' : 'RUN SIM'}</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-4 h-4 fill-current mr-1" />
                      <span>PAUSE</span>
                    </>
                  )}
                </button>

                {stats.isRunning ? (
                  <button
                    onClick={handleStopSimulation}
                    className="w-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 py-2.5 px-4 rounded-xl font-mono text-xs font-bold transition-all duration-200 flex items-center justify-center space-x-2 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>RESET</span>
                  </button>
                ) : (
                  <button
                    onClick={handleWarpTrain}
                    className="w-full bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 py-2.5 px-4 rounded-xl font-mono text-xs font-bold transition-all duration-200 flex items-center justify-center space-x-1.5 cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>WARP TRAIN</span>
                  </button>
                )}
              </div>
            </div>

            {/* Simulated Live Statistics */}
            {stats.isRunning && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 p-3.5 bg-black/40 rounded-xl border border-white/5 font-mono text-[10px] space-y-1.5"
              >
                <div className="flex justify-between">
                  <span className="text-slate-500">EPOCH PROGRESS:</span>
                  <span className="text-slate-300 font-bold">{stats.epoch + 1} / {config.epochs}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">BATCH PROGRESS:</span>
                  <span className="text-slate-300 font-bold">{stats.batchIdx + 1} / {stats.totalBatches}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">BATCH LOSS (CURRENT):</span>
                  <span className="text-cyan-400 font-bold">{stats.loss.toFixed(4)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">TRAINING ACCURACY:</span>
                  <span className="text-emerald-400 font-bold">{(stats.accuracy * 100).toFixed(1)}%</span>
                </div>
              </motion.div>
            )}

            {!stats.isRunning && (
              <div className="mt-4 flex space-x-2">
                <button
                  onClick={handleResetNetwork}
                  className="w-full bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] py-2 rounded-xl text-slate-400 hover:text-slate-200 font-mono transition duration-200 cursor-pointer"
                >
                  Re-initialize Weights
                </button>
              </div>
            )}
          </div>

          {/* Convergence curves */}
          <TrainingChart history={history} />
        </div>

        {/* ============================================================================
            MIDDLE COLUMN (5 spans): Pipeline Engine & Semaphores
            ============================================================================ */}
        <div className="lg:col-span-5 flex flex-col space-y-4">
          {/* Thread visualizer */}
          <ThreadVisualizer threads={threads.length > 0 ? threads : getDefaultStaticThreads(config)} />

          {/* Semaphore visualizer */}
          <SemaphoreVisualizer semFlatToD1={semFlatToD1} semD1ToD2={semD1ToD2} />
        </div>

        {/* ============================================================================
            RIGHT COLUMN (3 spans): Digit Playground
            ============================================================================ */}
        <div className="lg:col-span-3">
          <DigitCanvas
            onClassify={handleDirectClassify}
            isClassifying={isClassifying}
            classificationResult={classificationResult}
          />
        </div>
      </main>

      {/* Footer / Console Log panel */}
      <footer className="max-w-[1440px] w-full mx-auto px-4 pb-4 mt-2">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Terminal Console log output */}
          <div className="lg:col-span-8">
            <ConsolePanel logs={logs} onClear={() => setLogs([])} />
          </div>

          {/* Quick FAQ summary box */}
          <div className="lg:col-span-4 bg-white/5 border border-white/10 rounded-xl p-6 backdrop-blur-md shadow-2xl text-xs leading-normal flex flex-col justify-between">
            <div>
              <div className="flex items-center space-x-2 mb-4 pb-3 border-b border-white/10 text-emerald-400 font-mono font-bold">
                <BookOpen className="w-4 h-4" />
                <span className="text-xs uppercase tracking-widest text-white">OS Correlation Notes</span>
              </div>
              <ul className="space-y-3.5 text-slate-400 font-mono text-[10px] tracking-wide">
                <li className="relative pl-3">
                  <span className="absolute left-0 text-emerald-400">•</span>
                  <strong>Multithreading:</strong> When setting 20 threads for the Flatten Layer, all 20 threads cooperatively process slices of the BATCH array concurrently.
                </li>
                <li className="relative pl-3">
                  <span className="absolute left-0 text-emerald-400">•</span>
                  <strong>Semaforization (Minimum Set):</strong> We coordinate adjacent layers using exactly 2 semaphores ('sem_flat_to_d1' and 'sem_d1_to_d2') instead of locks on arrays, because write outputs from layer N are read-only inputs for layer N+1.
                </li>
                <li className="relative pl-3">
                  <span className="absolute left-0 text-emerald-400">•</span>
                  <strong>Thread Joins:</strong> Epoch threads run sequentially. Epoch $E+1$ can only begin after joining the Layer threads from Epoch $E$.
                </li>
              </ul>
            </div>

            <div className="mt-4 p-3 bg-black/25 rounded-xl border border-white/5 flex items-center text-[9px] text-slate-500 leading-relaxed">
              <Info className="w-4 h-4 mr-2 text-emerald-500/60 flex-shrink-0" />
              <span>Arshia Jafari</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

// Generate static list of placeholder threads to display when simulation is idle
function getDefaultStaticThreads(config: SimulationConfig): ThreadState[] {
  const threads: ThreadState[] = [];

  for (let i = 0; i < config.numFlattenThreads; i++) {
    threads.push({
      id: `flat_t_${i}`,
      name: `Flatten_T${i + 1}`,
      layer: 'flatten',
      status: 'idle',
      batchIdx: 0,
      epoch: 0,
      progress: 0
    });
  }

  for (let i = 0; i < config.numDense1Threads; i++) {
    threads.push({
      id: `d1_t_${i}`,
      name: `Dense1_T${i + 1}`,
      layer: 'dense1',
      status: 'idle',
      batchIdx: 0,
      epoch: 0,
      progress: 0
    });
  }

  for (let i = 0; i < config.numDense2Threads; i++) {
    threads.push({
      id: `d2_t_${i}`,
      name: `Dense2_T${i + 1}`,
      layer: 'dense2',
      status: 'idle',
      batchIdx: 0,
      epoch: 0,
      progress: 0
    });
  }

  return threads;
}
