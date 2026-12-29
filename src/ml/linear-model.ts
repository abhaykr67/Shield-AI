// linear-model.ts — the small logistic regression shared by the link and text models
export interface LinearModel {
  bias: number;
  scale: number;
  weights: Int8Array | Float32Array;
}

export function predict(model: LinearModel, features: number[]): number {
  if (features.length === 0) return 0;
  let sum = 0;
  for (const i of features) sum += model.weights[i]!;
  return 1 / (1 + Math.exp(-(model.bias + (sum * model.scale) / Math.sqrt(features.length))));
}

/** AdaGrad with a little L2. `random` returns 0 to 1 and is seeded, so training is repeatable. */
export function train(
  rows: Array<{ f: number[]; y: 0 | 1; weight: number }>, size: number, epochs: number, random: () => number,
): LinearModel {
  const w = new Float32Array(size);
  const g = new Float32Array(size).fill(1e-3);
  let bias = 0;
  rows = [...rows];
  for (let epoch = 0; epoch < epochs; epoch++) {
    for (let i = rows.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [rows[i], rows[j]] = [rows[j]!, rows[i]!];
    }
    for (const { f, y, weight } of rows) {
      const norm = 1 / Math.sqrt(f.length);
      let z = bias;
      for (const i of f) z += w[i]! * norm;
      const err = (1 / (1 + Math.exp(-z)) - y) * weight;
      bias -= 0.01 * err;
      for (const i of f) {
        const grad = err * norm + 2e-5 * w[i]!;
        g[i]! += grad * grad;
        w[i]! -= (0.15 * grad) / Math.sqrt(g[i]!);
      }
    }
  }
  const peak = w.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  return { bias, scale: peak / 127, weights: Int8Array.from(w, (x) => Math.round((x / peak) * 127)) };
}
