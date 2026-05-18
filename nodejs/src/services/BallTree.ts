// src/services/BallTree.ts
import { getDataset } from './reference-loader';

const DIMS = 14;
const K = 5;
const LEAF_SIZE = 32;

// Estrutura da árvore em arrays planificados
let _centers: Float32Array;
let _radii: Float32Array;
let _left: Int32Array;
let _right: Int32Array;
let _leafStart: Int32Array;
let _leafEnd: Int32Array;
let _idx: Int32Array;
let _vectors: Float32Array;
let _labels: Uint8Array;
let _nodeCnt: number;
let _len: number;

// Heap reutilizável
const _hDist = new Float64Array(K).fill(Infinity);
const _hIdx = new Int32Array(K).fill(-1);

// Stack explícito para busca iterativa (suporta até ~32k níveis)
const _stack = new Int32Array(65536);

export function buildIndex(): void {
  const { vectors, labels, length } = getDataset();
  _vectors = vectors;
  _labels = labels;
  _len = length;

  console.log(`🔨 Construindo Ball Tree (${length} pontos, ${DIMS}D)...`);
  const t0 = Date.now();

  const maxNodes = Math.ceil(length / LEAF_SIZE) * 2 + 256;
  _centers = new Float32Array(maxNodes * DIMS);
  _radii = new Float32Array(maxNodes);
  _left = new Int32Array(maxNodes).fill(-1);
  _right = new Int32Array(maxNodes).fill(-1);
  _leafStart = new Int32Array(maxNodes);
  _leafEnd = new Int32Array(maxNodes);
  _idx = new Int32Array(length);
  for (let i = 0; i < length; i++) _idx[i] = i;

  _nodeCnt = 0;
  build(0, length, 0);
  console.log(`✅ Ball Tree pronto em ${Date.now() - t0}ms (${_nodeCnt} nós)`);
}

function build(lo: number, hi: number, node: number): void {
  const size = hi - lo;
  if (size <= LEAF_SIZE) {
    _leafStart[node] = lo;
    _leafEnd[node] = hi;
    computeCenterRadius(lo, hi, node);
    return;
  }

  // Heurística: pivôs distantes para split mais balanceado
  const p1 = _idx[lo];
  let p2 = _idx[lo + 1];
  let maxD = -1;
  for (let i = lo + 1; i < hi; i++) {
    const d = distSq(p1, _idx[i]);
    if (d > maxD) { maxD = d; p2 = _idx[i]; }
  }

  let split = lo + 1;
  for (let i = lo + 1; i < hi; i++) {
    if (distSq(p1, _idx[i]) <= distSq(p2, _idx[i])) {
      const tmp = _idx[i]; _idx[i] = _idx[split]; _idx[split] = tmp;
      split++;
    }
  }
  if (split === lo + 1) split = lo + Math.floor(size / 2);

  _left[node] = _nodeCnt++;
  build(lo, split, _left[node]);

  _right[node] = _nodeCnt++;
  build(split, hi, _right[node]);

  computeCenterRadius(lo, hi, node);
}

function computeCenterRadius(lo: number, hi: number, node: number): void {
  const off = node * DIMS;
  const count = hi - lo;
  for (let d = 0; d < DIMS; d++) {
    let sum = 0;
    for (let i = lo; i < hi; i++) sum += _vectors[_idx[i] * DIMS + d];
    _centers[off + d] = sum / count;
  }
  let maxR = 0;
  for (let i = lo; i < hi; i++) {
    const d = distSqPointCenter(_idx[i], node);
    if (d > maxR) maxR = d;
  }
  _radii[node] = Math.sqrt(maxR);
}

function distSq(a: number, b: number): number {
  let s = 0;
  const oa = a * DIMS, ob = b * DIMS;
  for (let d = 0; d < DIMS; d++) {
    const av = _vectors[oa + d], bv = _vectors[ob + d];
    if (av === -1 && bv === -1) continue;
    if (av === -1 || bv === -1) { s += 1.0; continue; }
    const diff = av - bv; s += diff * diff;
  }
  return s;
}

function distSqPointCenter(ptIdx: number, node: number): number {
  let s = 0;
  const off = node * DIMS, ptOff = ptIdx * DIMS;
  for (let d = 0; d < DIMS; d++) {
    const av = _centers[off + d], bv = _vectors[ptOff + d];
    if (av === -1 && bv === -1) continue;
    if (av === -1 || bv === -1) { s += 1.0; continue; }
    const diff = av - bv; s += diff * diff;
  }
  return s;
}

export function queryScore(target: number[]): number {
  _hDist.fill(Infinity);
  _hIdx.fill(-1);
  search(0, target);

  let frauds = 0;
  for (let i = 0; i < K; i++) if (_hIdx[i] !== -1 && _labels[_hIdx[i]] === 1) frauds++;
  return frauds / K;
}

// ✅ BUSCA ITERATIVA (substitui a recursiva que estourava a stack)
function search(rootNode: number, target: number[]): void {
  let top = 0;
  _stack[0] = rootNode;

  while (top >= 0) {
    const node = _stack[top--];
    if (node === -1) continue;

    const distToCenter = distQueryCenterEuclidean(node, target);
    const threshold = Math.sqrt(_hDist[0]);

    // Pruning exato: esfera do nó não cruza a fronteira do top-K
    if (distToCenter - _radii[node] >= threshold) continue;

    // Folha: varre pontos
    if (_left[node] === -1) {
      for (let i = _leafStart[node]; i < _leafEnd[node]; i++) {
        const d = distQueryPointSq(_idx[i], target);
        if (d < _hDist[0]) {
          _hDist[0] = d; _hIdx[0] = _idx[i];
          heapDown(0);
        }
      }
      continue;
    }

    // Filhos: empurra o mais distante primeiro para o mais próximo ser processado antes
    const l = _left[node];
    const r = _right[node];
    const lDist = distQueryCenterEuclidean(l, target);
    const rDist = distQueryCenterEuclidean(r, target);

    if (lDist < rDist) {
      if (rDist - _radii[r] < threshold) _stack[++top] = r;
      if (lDist - _radii[l] < threshold) _stack[++top] = l;
    } else {
      if (lDist - _radii[l] < threshold) _stack[++top] = l;
      if (rDist - _radii[r] < threshold) _stack[++top] = r;
    }
  }
}

function distQueryCenterEuclidean(node: number, target: number[]): number {
  let s = 0;
  const off = node * DIMS;
  for (let d = 0; d < DIMS; d++) {
    const av = _centers[off + d], bv = target[d];
    if (av === -1 && bv === -1) continue;
    if (av === -1 || bv === -1) { s += 1.0; continue; }
    const diff = av - bv; s += diff * diff;
  }
  return Math.sqrt(s);
}

function distQueryPointSq(ptIdx: number, target: number[]): number {
  let s = 0;
  const off = ptIdx * DIMS;
  for (let d = 0; d < DIMS; d++) {
    const av = _vectors[off + d], bv = target[d];
    if (av === -1 && bv === -1) continue;
    if (av === -1 || bv === -1) { s += 1.0; continue; }
    const diff = av - bv; s += diff * diff;
  }
  return s;
}

function heapDown(pos: number): void {
  while (true) {
    let lg = pos, l = 2*pos+1, r = 2*pos+2;
    if (l < K && _hDist[l] > _hDist[lg]) lg = l;
    if (r < K && _hDist[r] > _hDist[lg]) lg = r;
    if (lg === pos) break;
    [_hDist[pos], _hDist[lg]] = [_hDist[lg], _hDist[pos]];
    [_hIdx[pos], _hIdx[lg]] = [_hIdx[lg], _hIdx[pos]];
    pos = lg;
  }
}
