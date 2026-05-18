// src/services/KdTree.ts
import { getDataset } from './reference-loader';

const DIMS = 14;
const K = 5;
const LEAF_THRESHOLD = 32;

// Estrutura do KD-Tree em arrays planificados (zero alocação no hot path)
let _splitDim: Uint8Array;
let _splitVal: Float32Array;
let _left: Int32Array;
let _right: Int32Array;
let _leafStart: Int32Array;
let _leafEnd: Int32Array;
let _idx: Int32Array; // Permutação dos índices originais
let _vectors: Float32Array;
let _labels: Uint8Array;
let _len: number;
let _nodeCnt: number;

// Buffers reutilizáveis para o heap de K vizinhos
const _heapDist = new Float64Array(K).fill(Infinity);
const _heapIdx = new Int32Array(K).fill(-1);

export function buildIndex(): void {
  try {

  const { vectors, labels, length } = getDataset();
  _vectors = vectors;
  _labels = labels;
  _len = length;

  // Estimativa de nós: ~2 * (N / LEAF_THRESHOLD)
  const maxNodes = Math.ceil(2 * (length / LEAF_THRESHOLD + 64));
  _splitDim = new Uint8Array(maxNodes);
  _splitVal = new Float32Array(maxNodes);
  _left = new Int32Array(maxNodes).fill(-1);
  _right = new Int32Array(maxNodes).fill(-1);
  _leafStart = new Int32Array(maxNodes);
  _leafEnd = new Int32Array(maxNodes);
  _idx = new Int32Array(length);
  for (let i = 0; i < length; i++) _idx[i] = i;

  console.log(`🔨 Construindo KD-Tree (${length} pontos, ${DIMS}D)...`);
  const t0 = Date.now();
  _nodeCnt = 0;
  build(0, length, 0);
  console.log(`✅ KD-Tree pronto em ${Date.now() - t0}ms (${_nodeCnt} nós)`);
  } catch (err: any) {
    console.error('❌ buildIndex:', err.message);
  }
}

function build(lo: number, hi: number, depth: number): number {
  try {

  if (lo >= hi) return -1;
  const id = _nodeCnt++;
  const size = hi - lo;

  // Folha: armazena intervalo e retorna
  if (size <= LEAF_THRESHOLD) {
    _leafStart[id] = lo;
    _leafEnd[id] = hi;
    return id;
  }

  // Dimensão de split: cicla entre 0..13
  const dim = depth % DIMS;
  const mid = lo + Math.floor(size / 2);

  // Quickselect para encontrar a mediana na dimensão atual
  quickSelect(lo, hi, mid, dim);

  _splitDim[id] = dim;
  _splitVal[id] = _vectors[_idx[mid] * DIMS + dim];
  _left[id] = build(lo, mid, depth + 1);
  _right[id] = build(mid, hi, depth + 1);
  return id;
  } catch (err: any) {
    console.error('❌ build:', err.message);
    return -1;
  }
}

// Quickselect in-place (determinístico, mediana de 3 para evitar worst-case)
function quickSelect(lo: number, hi: number, k: number, dim: number): void {
  let l = lo, r = hi - 1;
  while (l <= r) {
    // Pivot mediana de 3
    const mid = lo + ((r - lo) >> 1);
    const a = _idx[lo], b = _idx[mid], c = _idx[r];
    const va = _vectors[a * DIMS + dim], vb = _vectors[b * DIMS + dim], vc = _vectors[c * DIMS + dim];
    let pivotIdx = (va <= vb && vb <= vc) || (vc <= vb && vb <= va) ? mid :
                   (vb <= va && va <= vc) || (vc <= va && va <= vb) ? lo : r;
    const pivot = _vectors[_idx[pivotIdx] * DIMS + dim];

    let i = l, j = r;
    while (i <= j) {
      while (_vectors[_idx[i] * DIMS + dim] < pivot) i++;
      while (_vectors[_idx[j] * DIMS + dim] > pivot) j--;
      if (i <= j) {
        const tmp = _idx[i]; _idx[i] = _idx[j]; _idx[j] = tmp;
        i++; j--;
      }
    }
    if (k <= j) r = j;
    else if (k >= i) l = i;
    else break;
  }
}

export function queryScore(target: number[]): number {
  // Reseta heap para nova query
  _heapDist.fill(Infinity);
  _heapIdx.fill(-1);

  // Busca recursiva a partir da raiz (nó 0)
  search(0, target);

  // Conta fraudes nos K vizinhos mais próximos
  let fraudCount = 0;
  for (let i = 0; i < K; i++) {
    if (_heapIdx[i] !== -1 && _labels[_heapIdx[i]] === 1) fraudCount++;
  }
  return fraudCount / K;
}

function search(node: number, target: number[]): void {
  if (node === -1) return;

  // 🍃 Folha: varre pontos brutamente
  if (_left[node] === -1) {
    for (let i = _leafStart[node]; i < _leafEnd[node]; i++) {
      const idx = _idx[i];
      const d = distSq(idx, target);
      if (d < _heapDist[0]) {
        _heapDist[0] = d;
        _heapIdx[0] = idx;
        heapify(0);
      }
    }
    return;
  }

  // 🌿 Nó interno
  const dim = _splitDim[node];
  const val = _splitVal[node];
  const diff = target[dim] - val;

  // Visita o lado mais próximo primeiro
  if (diff < 0) {
    search(_left[node], target);
    // Pruning: só visita o outro lado se a esfera de busca cruzar o hyperplano
    if (diff * diff < _heapDist[0]) {
      search(_right[node], target);
    }
  } else {
    search(_right[node], target);
    if (diff * diff < _heapDist[0]) {
      search(_left[node], target);
    }
  }
}

// Distância euclidiana ao quadrado com tratamento EXATO do sentinel -1
function distSq(pointIdx: number, target: number[]): number {
  let sum = 0;
  const off = pointIdx * DIMS;
  for (let d = 0; d < DIMS; d++) {
    const a = target[d];
    const b = _vectors[off + d];
    if (a === -1 && b === -1) continue;          // ambos ausentes → ignora
    if (a === -1 || b === -1) { sum += 1.0; continue; } // um ausente → penaliza
    const diff = a - b;
    sum += diff * diff;
    if (sum >= _heapDist[0]) return sum; // Early exit interno
  }
  return sum;
}

// Heapify Down para Max-Heap de tamanho fixo K
function heapify(pos: number): void {
  while (true) {
    let largest = pos;
    const l = 2 * pos + 1, r = 2 * pos + 2;
    if (l < K && _heapDist[l] > _heapDist[largest]) largest = l;
    if (r < K && _heapDist[r] > _heapDist[largest]) largest = r;
    if (largest === pos) break;
    const td = _heapDist[pos]; _heapDist[pos] = _heapDist[largest]; _heapDist[largest] = td;
    const ti = _heapIdx[pos];  _heapIdx[pos]  = _heapIdx[largest];  _heapIdx[largest]  = ti;
    pos = largest;
  }
}
