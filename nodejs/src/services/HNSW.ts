// src/services/KnnIndex.ts (Fallback Brute-Force Otimizado)
import { getDataset } from './reference-loader';

const DIMS = 14;
const K = 5;
const _heapDist = new Float64Array(K).fill(Infinity);
const _heapIdx = new Int32Array(K).fill(-1);
let _vectors: Float32Array;
let _labels: Uint8Array;
let _len: number;

export function buildIndex(): void {
  const { vectors, labels, length } = getDataset();
  _vectors = vectors; _labels = labels; _len = length;
}

export function queryScore(target: number[]): number {
  _heapDist.fill(Infinity); _heapIdx.fill(-1);

  for (let i = 0; i < _len; i++) {
    const off = i * DIMS; let sum = 0;
    for (let d = 0; d < DIMS; d++) {
      const a = target[d], b = _vectors[off + d];
      if (a === -1 && b === -1) continue;
      if (a === -1 || b === -1) { sum += 1.0; if(sum >= _heapDist[0]) break; continue; }
      const diff = a - b; sum += diff * diff;
      if (sum >= _heapDist[0]) break;
    }
    if (sum < _heapDist[0]) {
      _heapDist[0] = sum; _heapIdx[0] = i;
      let p = 0;
      while(true) {
        let lg = p, l = 2*p+1, r = 2*p+2;
        if (l < K && _heapDist[l] > _heapDist[lg]) lg = l;
        if (r < K && _heapDist[r] > _heapDist[lg]) lg = r;
        if (lg === p) break;
        [_heapDist[p], _heapDist[lg]] = [_heapDist[lg], _heapDist[p]];
        [_heapIdx[p], _heapIdx[lg]] = [_heapIdx[lg], _heapIdx[p]]; p = lg;
      }
    }
  }

  let frauds = 0;
  for (let i = 0; i < K; i++) if (_heapIdx[i] !== -1 && _labels[_heapIdx[i]] === 1) frauds++;
  return frauds / K;
}
