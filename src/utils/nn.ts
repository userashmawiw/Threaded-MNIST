import { DigitSample } from '../types';

// ============================================================================
// Procedural Handwritten Digit Generator (Simulated MNIST)
// ============================================================================

interface Point {
  x: number;
  y: number;
}

interface Segment {
  p1: Point;
  p2: Point;
}

// Ideal stroke skeleton structures for digits 0-9 in a [0, 1] coordinate system
const DIGIT_SKELETONS: Record<number, Point[][]> = {
  0: [
    // Oval loop
    [
      { x: 0.5, y: 0.15 },
      { x: 0.7, y: 0.25 },
      { x: 0.72, y: 0.5 },
      { x: 0.7, y: 0.75 },
      { x: 0.5, y: 0.85 },
      { x: 0.3, y: 0.75 },
      { x: 0.28, y: 0.5 },
      { x: 0.3, y: 0.25 },
      { x: 0.5, y: 0.15 }
    ]
  ],
  1: [
    // Simple vertical stroke with minor top flag
    [
      { x: 0.42, y: 0.22 },
      { x: 0.5, y: 0.15 },
      { x: 0.5, y: 0.85 }
    ]
  ],
  2: [
    // Loop top, diagonal down, horizontal base
    [
      { x: 0.3, y: 0.28 },
      { x: 0.4, y: 0.18 },
      { x: 0.62, y: 0.18 },
      { x: 0.7, y: 0.28 },
      { x: 0.7, y: 0.42 },
      { x: 0.3, y: 0.82 },
      { x: 0.72, y: 0.82 }
    ]
  ],
  3: [
    // Two half-loops on the right side
    [
      { x: 0.3, y: 0.2 },
      { x: 0.68, y: 0.2 },
      { x: 0.68, y: 0.48 },
      { x: 0.45, y: 0.48 },
      { x: 0.68, y: 0.48 },
      { x: 0.68, y: 0.78 },
      { x: 0.3, y: 0.78 }
    ]
  ],
  4: [
    // L-shape and cross-stroke
    [
      { x: 0.6, y: 0.15 },
      { x: 0.3, y: 0.55 },
      { x: 0.75, y: 0.55 }
    ],
    [
      { x: 0.6, y: 0.15 },
      { x: 0.6, y: 0.85 }
    ]
  ],
  5: [
    // Top bar, short left vertical, bottom loop
    [
      { x: 0.68, y: 0.2 },
      { x: 0.32, y: 0.2 },
      { x: 0.32, y: 0.46 },
      { x: 0.66, y: 0.46 },
      { x: 0.68, y: 0.62 },
      { x: 0.62, y: 0.8 },
      { x: 0.32, y: 0.8 }
    ]
  ],
  6: [
    // Left curve leading into bottom loop
    [
      { x: 0.62, y: 0.18 },
      { x: 0.35, y: 0.32 },
      { x: 0.3, y: 0.55 },
      { x: 0.32, y: 0.78 },
      { x: 0.52, y: 0.84 },
      { x: 0.68, y: 0.75 },
      { x: 0.68, y: 0.55 },
      { x: 0.52, y: 0.48 },
      { x: 0.32, y: 0.55 }
    ]
  ],
  7: [
    // Horizontal top bar, elegant diagonal cross
    [
      { x: 0.3, y: 0.2 },
      { x: 0.7, y: 0.2 },
      { x: 0.45, y: 0.85 }
    ]
  ],
  8: [
    // Figure-8 crossing curves
    [
      { x: 0.5, y: 0.5 },
      { x: 0.34, y: 0.35 },
      { x: 0.5, y: 0.18 },
      { x: 0.66, y: 0.35 },
      { x: 0.5, y: 0.5 },
      { x: 0.3, y: 0.68 },
      { x: 0.5, y: 0.85 },
      { x: 0.7, y: 0.68 },
      { x: 0.5, y: 0.5 }
    ]
  ],
  9: [
    // Circle at top, long stem straight down right with minor loop/curve
    [
      { x: 0.5, y: 0.52 },
      { x: 0.32, y: 0.45 },
      { x: 0.32, y: 0.25 },
      { x: 0.5, y: 0.18 },
      { x: 0.68, y: 0.25 },
      { x: 0.68, y: 0.52 },
      { x: 0.5, y: 0.52 }
    ],
    [
      { x: 0.68, y: 0.25 },
      { x: 0.68, y: 0.82 },
      { x: 0.45, y: 0.85 }
    ]
  ]
};

// Calculate squared distance from point p to segment p1-p2
function getSqDistanceToSegment(p: Point, p1: Point, p2: Point): number {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const lenSq = dx * dx + dy * dy;

  if (lenSq === 0) {
    return (p.x - p1.x) * (p.x - p1.x) + (p.y - p1.y) * (p.y - p1.y);
  }

  // Project p onto segment
  let t = ((p.x - p1.x) * dx + (p.y - p1.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));

  const projX = p1.x + t * dx;
  const projY = p1.y + t * dy;

  const diffX = p.x - projX;
  const diffY = p.y - projY;

  return diffX * diffX + diffY * diffY;
}

/**
 * Procedurally generates a 28x28 normalized grayscale handwritten-like digit.
 * Recreates authentic variation (shear, translation, scaling, stroke thickness, noise)
 * similar to MNIST.
 */
export function generateProceduralDigit(label: number, id = ''): DigitSample {
  const pixels = new Float32Array(784);
  const skeletons = DIGIT_SKELETONS[label] || DIGIT_SKELETONS[0];

  // Random variations to mimic actual human handwriting
  const scaleX = 0.75 + Math.random() * 0.15;
  const scaleY = 0.75 + Math.random() * 0.15;
  const angle = (Math.random() - 0.5) * 0.25; // in radians
  const transX = (Math.random() - 0.5) * 0.08;
  const transY = (Math.random() - 0.5) * 0.08;
  const strokeThickness = 0.045 + Math.random() * 0.02;

  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);

  // Transform point
  const transform = (pt: Point): Point => {
    // 1. Center to origin (0.5, 0.5)
    let cx = pt.x - 0.5;
    let cy = pt.y - 0.5;

    // 2. Scale
    cx *= scaleX;
    cy *= scaleY;

    // 3. Rotate
    const rx = cx * cosA - cy * sinA;
    const ry = cx * sinA + cy * cosA;

    // 4. Translate back and shift
    return {
      x: rx + 0.5 + transX,
      y: ry + 0.5 + transY
    };
  };

  // Pre-transform all strokes
  const transformedStrokes: Point[][] = skeletons.map((stroke) => stroke.map(transform));

  // Build segments list
  const segments: Segment[] = [];
  for (const stroke of transformedStrokes) {
    for (let i = 0; i < stroke.length - 1; i++) {
      segments.push({ p1: stroke[i], p2: stroke[i + 1] });
    }
  }

  // Draw onto 28x28 grid
  for (let r = 0; r < 28; r++) {
    const py = r / 27; // 0 to 1
    for (let c = 0; c < 28; c++) {
      const px = c / 27; // 0 to 1
      const currentPoint: Point = { x: px, y: py };

      // Find minimum distance to any stroke segment
      let minSqDist = Infinity;
      for (const seg of segments) {
        const sqD = getSqDistanceToSegment(currentPoint, seg.p1, seg.p2);
        if (sqD < minSqDist) {
          minSqDist = sqD;
        }
      }

      const dist = Math.sqrt(minSqDist);

      // Convert distance to pixel intensity with smooth decay
      let intensity = 0;
      if (dist < strokeThickness) {
        intensity = 1.0;
      } else if (dist < strokeThickness + 0.07) {
        // Linear decay
        intensity = 1.0 - (dist - strokeThickness) / 0.07;
      }

      // Add a bit of noise (fine grain and subtle distortion)
      const noise = (Math.random() - 0.4) * 0.08;
      intensity = Math.max(0, Math.min(1.0, intensity + noise));

      // Clip extremely faint background noise to maintain clean look
      if (intensity < 0.05) intensity = 0.0;

      pixels[r * 28 + c] = intensity;
    }
  }

  return {
    id: id || Math.random().toString(36).substring(7),
    pixels: Array.from(pixels),
    label
  };
}

/**
 * Generates a full dataset of balanced samples.
 */
export function generateDataset(size: number): DigitSample[] {
  const dataset: DigitSample[] = [];
  for (let i = 0; i < size; i++) {
    const label = i % 10; // balanced digits 0-9
    dataset.push(generateProceduralDigit(label, `img_${i}`));
  }
  return dataset;
}

// ============================================================================
// Neural Network: 3-Layer Feed-Forward (784 -> 32 -> 10)
// ============================================================================

export class SimpleNeuralNetwork {
  // Weights and Biases
  w1: number[][]; // 32 rows, 784 cols
  b1: number[];   // 32 elements
  w2: number[][]; // 10 rows, 32 cols
  b2: number[];   // 10 elements

  constructor(hiddenSize = 32) {
    // 1. Initialize weights with Xavier/He Normal distribution
    this.w1 = Array.from({ length: hiddenSize }, () =>
      Array.from({ length: 784 }, () => (Math.random() - 0.5) * Math.sqrt(2 / 784))
    );
    this.b1 = Array(hiddenSize).fill(0.0);

    this.w2 = Array.from({ length: 10 }, () =>
      Array.from({ length: hiddenSize }, () => (Math.random() - 0.5) * Math.sqrt(2 / hiddenSize))
    );
    this.b2 = Array(10).fill(0.0);
  }

  // Deep clone weights for storage or sharing across threads
  cloneWeights() {
    return {
      w1: this.w1.map((row) => [...row]),
      b1: [...this.b1],
      w2: this.w2.map((row) => [...row]),
      b2: [...this.b2]
    };
  }

  // Load weights
  loadWeights(weights: { w1: number[][]; b1: number[]; w2: number[][]; b2: number[] }) {
    this.w1 = weights.w1.map((row) => [...row]);
    this.b1 = [...weights.b1];
    this.w2 = weights.w2.map((row) => [...row]);
    this.b2 = [...weights.b2];
  }

  // Feed forward pass
  forward(x: number[]) {
    const hSize = this.b1.length;
    const z1 = new Float32Array(hSize);
    const a1 = new Float32Array(hSize);

    // First layer: 784 -> Hidden
    for (let i = 0; i < hSize; i++) {
      let sum = this.b1[i];
      for (let j = 0; j < 784; j++) {
        sum += this.w1[i][j] * x[j];
      }
      z1[i] = sum;
      a1[i] = Math.max(0, sum); // ReLU activation
    }

    // Second layer: Hidden -> 10 outputs
    const z2 = new Float32Array(10);
    let maxZ2 = -Infinity;
    for (let i = 0; i < 10; i++) {
      let sum = this.b2[i];
      for (let j = 0; j < hSize; j++) {
        sum += this.w2[i][j] * a1[j];
      }
      z2[i] = sum;
      if (sum > maxZ2) maxZ2 = sum;
    }

    // Softmax activation (with numeric stability subtraction)
    const a2 = new Float32Array(10);
    let sumExp = 0.0;
    for (let i = 0; i < 10; i++) {
      a2[i] = Math.exp(z2[i] - maxZ2);
      sumExp += a2[i];
    }
    for (let i = 0; i < 10; i++) {
      a2[i] /= sumExp;
    }

    return {
      z1: Array.from(z1),
      a1: Array.from(a1),
      z2: Array.from(z2),
      a2: Array.from(a2)
    };
  }

  // Calculate loss & gradients for a single sample
  backward(x: number[], label: number) {
    const { z1, a1, a2 } = this.forward(x);
    const hSize = this.b1.length;

    // Output delta: dL/dz2 = a2 - y_onehot
    const dz2 = [...a2];
    dz2[label] -= 1.0; // Subtract 1 from correct class

    // Compute cross-entropy loss: -log(p_correct)
    const loss = -Math.log(Math.max(a2[label], 1e-15));

    // Gradients for Output layer (w2, b2)
    const dW2 = Array.from({ length: 10 }, (_, i) =>
      Array.from({ length: hSize }, (_, j) => dz2[i] * a1[j])
    );
    const db2 = [...dz2];

    // Backprop to Hidden Layer
    const da1 = new Float32Array(hSize);
    for (let j = 0; j < hSize; j++) {
      let sum = 0;
      for (let i = 0; i < 10; i++) {
        sum += this.w2[i][j] * dz2[i];
      }
      da1[j] = sum;
    }

    // ReLU derivative: dz1 = da1 * (z1 > 0)
    const dz1 = new Float32Array(hSize);
    for (let j = 0; j < hSize; j++) {
      dz1[j] = z1[j] > 0 ? da1[j] : 0;
    }

    // Gradients for Hidden Layer (w1, b1)
    const dW1 = Array.from({ length: hSize }, (_, i) =>
      Array.from({ length: 784 }, (_, j) => dz1[i] * x[j])
    );
    const db1 = Array.from(dz1);

    return {
      loss,
      dW1,
      db1,
      dW2,
      db2
    };
  }

  /**
   * Evaluates a full batch and returns combined gradients and average loss.
   */
  computeBatchGradients(batchX: number[][], batchY: number[]) {
    const hSize = this.b1.length;
    const batchSize = batchX.length;

    // Accumulators
    const sumDW1 = Array.from({ length: hSize }, () => Array(784).fill(0));
    const sumDb1 = Array(hSize).fill(0);
    const sumDW2 = Array.from({ length: 10 }, () => Array(hSize).fill(0));
    const sumDb2 = Array(10).fill(0);
    let totalLoss = 0;

    for (let i = 0; i < batchSize; i++) {
      const { loss, dW1, db1, dW2, db2 } = this.backward(batchX[i], batchY[i]);
      totalLoss += loss;

      // Accumulate
      for (let r = 0; r < hSize; r++) {
        for (let c = 0; c < 784; c++) sumDW1[r][c] += dW1[r][c];
        sumDb1[r] += db1[r];
      }
      for (let r = 0; r < 10; r++) {
        for (let c = 0; c < hSize; c++) sumDW2[r][c] += dW2[r][c];
        sumDb2[r] += db2[r];
      }
    }

    // Average
    const avgLoss = totalLoss / batchSize;
    const dW1 = sumDW1.map((row) => row.map((v) => v / batchSize));
    const db1 = sumDb1.map((v) => v / batchSize);
    const dW2 = sumDW2.map((row) => row.map((v) => v / batchSize));
    const db2 = sumDb2.map((v) => v / batchSize);

    return {
      loss: avgLoss,
      grads: { dW1, db1, dW2, db2 }
    };
  }

  /**
   * Applies the gradients to weights and biases using standard SGD + momentum.
   */
  applyGradients(grads: { dW1: number[][]; db1: number[]; dW2: number[][]; db2: number[] }, lr = 0.1) {
    const hSize = this.b1.length;

    // Update weights 1
    for (let r = 0; r < hSize; r++) {
      for (let c = 0; c < 784; c++) {
        this.w1[r][c] -= lr * grads.dW1[r][c];
      }
      this.b1[r] -= lr * grads.db1[r];
    }

    // Update weights 2
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < hSize; c++) {
        this.w2[r][c] -= lr * grads.dW2[r][c];
      }
      this.b2[r] -= lr * grads.db2[r];
    }
  }

  /**
   * Helper to perform training on a batch.
   */
  trainBatch(batchX: number[][], batchY: number[], lr = 0.1): number {
    const { loss, grads } = this.computeBatchGradients(batchX, batchY);
    this.applyGradients(grads, lr);
    return loss;
  }

  /**
   * Evaluates accuracy on a test dataset.
   */
  evaluate(testSet: DigitSample[]): { loss: number; accuracy: number } {
    let correct = 0;
    let totalLoss = 0;

    for (const sample of testSet) {
      const { a2 } = this.forward(sample.pixels);
      totalLoss += -Math.log(Math.max(a2[sample.label], 1e-15));

      let maxIdx = 0;
      let maxVal = a2[0];
      for (let i = 1; i < 10; i++) {
        if (a2[i] > maxVal) {
          maxVal = a2[i];
          maxIdx = i;
        }
      }

      if (maxIdx === sample.label) {
        correct++;
      }
    }

    return {
      loss: totalLoss / testSet.length,
      accuracy: correct / testSet.length
    };
  }
}

// Global pre-trained network instantiator
export function getPretrainedNetwork(trainingSize = 300): SimpleNeuralNetwork {
  const nn = new SimpleNeuralNetwork();
  const dataset = generateDataset(trainingSize);

  // Quick training on startup so the model behaves correctly and has good accuracy
  // Standard SGD with slight learning rate decay
  let lr = 0.25;
  const batchSize = 16;

  for (let epoch = 0; epoch < 15; epoch++) {
    // Shuffle dataset
    for (let i = dataset.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = dataset[i];
      dataset[i] = dataset[j];
      dataset[j] = temp;
    }

    for (let i = 0; i < dataset.length; i += batchSize) {
      const chunk = dataset.slice(i, i + batchSize);
      if (chunk.length === 0) continue;
      const batchX = chunk.map((s) => s.pixels);
      const batchY = chunk.map((s) => s.label);
      nn.trainBatch(batchX, batchY, lr);
    }
    lr *= 0.85; // decay learning rate
  }

  return nn;
}
