export type AttentionTrialResult = {
  passed: boolean;
  scale: number | null;
  weights: number[][];
  output: number[][];
  message: string;
};

const Q = [
  [1, 0, 1, 0],
  [0, 1, 0, 1],
];
const K = [
  [1, 0, 1, 0],
  [0, 1, 0, 1],
  [1, 1, 0, 0],
];
const V = [
  [10, 20, 1, 0, 3],
  [30, 40, 0, 2, 1],
  [50, 60, 2, 1, 0],
];
const DK = 4;

function dot(a: number[], b: number[]): number {
  return a.reduce((sum, value, index) => sum + value * b[index], 0);
}

function softmax(values: number[]): number[] {
  const max = Math.max(...values);
  const exps = values.map((value) => Math.exp(value - max));
  const total = exps.reduce((sum, value) => sum + value, 0);
  return exps.map((value) => value / total);
}

function roundMatrix(matrix: number[][]): number[][] {
  return matrix.map((row) => row.map((value) => Number(value.toFixed(4))));
}

function runAttention(scale: number): { weights: number[][]; output: number[][] } {
  const weights = Q.map((query) => softmax(K.map((key) => dot(query, key) / scale)));
  const output = weights.map((row) =>
    V[0].map((_, column) => row.reduce((sum, weight, index) => sum + weight * V[index][column], 0)),
  );
  return { weights: roundMatrix(weights), output: roundMatrix(output) };
}

function extractScale(code: string): number | null {
  const line = code
    .split('\n')
    .find((candidate) => /scores\s*=/.test(candidate) && candidate.includes('/'));
  if (!line) return null;

  const expression = line.split('/').slice(1).join('/').replace(/#.*/, '').trim();
  if (/sqrt\s*\(\s*d_k\s*\)/i.test(expression) || /Math\.sqrt\s*\(\s*d_k\s*\)/i.test(expression)) return Math.sqrt(DK);
  if (/d_k\s*\*\*\s*0\.5/i.test(expression) || /d_k\s*\^\s*0\.5/i.test(expression)) return Math.sqrt(DK);
  const numeric = Number(expression);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}

export function runAttentionTrial(code: string): AttentionTrialResult {
  const scale = extractScale(code);
  const result = scale ? runAttention(scale) : { weights: [], output: [] };
  const expected = runAttention(Math.sqrt(DK));
  const maxError = result.weights.length
    ? Math.max(...result.weights.flat().map((value, index) => Math.abs(value - expected.weights.flat()[index])))
    : Infinity;
  const passed = maxError < 0.0005;

  if (!scale) {
    return {
      passed: false,
      scale: null,
      weights: [],
      output: [],
      message: 'The gate could not find a positive scale expression after the division. Complete the highlighted line first.',
    };
  }

  if (!passed) {
    return {
      passed: false,
      scale,
      weights: result.weights,
      output: result.output,
      message: `The code executed with scale ${scale.toFixed(3)}, but the attention weights do not match the variance-controlled target. The key dimension is ${DK}.`,
    };
  }

  return {
    passed: true,
    scale,
    weights: result.weights,
    output: result.output,
    message: 'All numeric checks passed. The softmax stays in a responsive range and the observatory has a stable signal again.',
  };
}

export const TRIAL_STARTER = `def scaled_dot_product_attention(Q, K, V):
    d_k = Q.shape[-1]
    scores = (Q @ K.T) / FILL_THIS
    weights = softmax(scores, axis=-1)
    return weights @ V`;

export const TRIAL_HINT = 'Try sqrt(d_k) or d_k ** 0.5. The gate checks behavior, not the exact spelling.';
