export interface DigitSample {
  id: string;
  pixels: number[]; // 784 values normalized [0, 1]
  label: number;    // 0-9
}

export type LayerType = 'flatten' | 'dense1' | 'dense2';

export interface ThreadState {
  id: string;
  name: string;
  layer: LayerType;
  status: 'idle' | 'running' | 'waiting' | 'completed';
  batchIdx: number;
  epoch: number;
  progress: number; // 0 to 100
}

export interface SemaphoreState {
  name: string;
  count: number;
  waitingThreads: string[]; // List of thread names/IDs currently waiting on this semaphore
}

export interface LogMessage {
  id: string;
  timestamp: string;
  epoch: number;
  batchIdx: number;
  text: string;
  type: 'info' | 'success' | 'warning' | 'error' | 'flatten' | 'dense1' | 'dense2';
}

export interface SimulationStats {
  epoch: number;
  batchIdx: number;
  totalBatches: number;
  loss: number;
  avgLoss: number;
  accuracy: number;
  isRunning: boolean;
  isPaused: boolean;
}

export interface SimulationConfig {
  numFlattenThreads: number;
  numDense1Threads: number;
  numDense2Threads: number;
  epochs: number;
  batchSize: number;
  speed: number; // multiplier for timing
}
