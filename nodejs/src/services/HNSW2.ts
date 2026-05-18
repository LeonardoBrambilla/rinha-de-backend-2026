// src/services/KnnIndex.ts
// @ts-ignore - Native module bypass
const hnswlib = require('hnswlib-node');

// ✅ API correta: HierarchicalNSW é o construtor exportado
const HNSW = hnswlib.HierarchicalNSW || hnswlib.default || hnswlib;

if (typeof HNSW !== 'function') {
  console.error('🔍 hnswlib exports:', Object.keys(hnswlib));
  throw new Error('hnswlib-node: Construtor não encontrado. Reinstale com build tools.');
}

import { getDataset } from './reference-loader';

const DIMS = 14;
const K = 5;
const M = 8;                   // ← era 24. Para 14D, 8 é suficiente
const EF_CONSTRUCTION = 50;    // ← era 150. Build mais leve
const EF_SEARCH = 40;          // ← era 80
const CANDIDATES = 20;         // ← era 50. Re-rank exato compensa
// const M = 48;                 // Conexões por nó (16-32 é ideal para 14D)
// const EF_CONSTRUCTION = 200;  // Precisão do build (maior = mais lento, mais preciso)
// const EF_SEARCH = 250;         // Precisão da query (maior = mais lento, mais preciso)

let _index: any = null;
let _labels: Uint8Array | null = null;
let _vectors: Float32Array | null = null;
let _length = 0;

export function buildIndex(): void {
  if (_index) return;

  const { vectors, labels, length } = getDataset();
  _vectors = vectors; // ← Adicione esta linha
  _labels = labels;
  _length = length;

  console.log(`🔨 Construindo HNSW (${length} vetores, ${DIMS} dimensões)...`);
  const t0 = Date.now();

  // 1️⃣ Instanciar índice L2 (Euclidiana)
  _index = new HNSW('l2', DIMS);

  // 2️⃣ Inicializar com parâmetros de alta qualidade
  // initIndex(maxElements, M, efConstruction, randomSeed)
  _index.initIndex(length, M, EF_CONSTRUCTION, 100);

  // 3️⃣ Adicionar vetores em batch (mais eficiente que um por um)
  const batchSize = 1000;
  for (let start = 0; start < length; start += batchSize) {
    const end = Math.min(start + batchSize, length);

    for (let i = start; i < end; i++) {
      const off = i * DIMS;
      // HNSW espera array de numbers, não TypedArray
      const vec: number[] = [];
      for (let d = 0; d < DIMS; d++) {
        vec.push(vectors[off + d]);
      }
      _index.addPoint(vec, i);
    }

    if (start % 100000 === 0) {
      console.log(`  📦 ${start}/${length} vetores...`);
    }
  }

  // 4️⃣ Configurar precisão de busca
  _index.setEf(EF_SEARCH);

  console.log(`✅ HNSW pronto em ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

// src/services/KnnIndex.ts (queryScore refinado)
export function queryScore(target: number[]): number {
  if (!_index || !_labels || !_vectors) throw new Error('Index not ready');
  if (target.length !== DIMS) return 0;

  try {
    // 1️⃣ HNSW: buscar candidatos com recall alto
    const result = _index.searchKnn(target, CANDIDATES);
    const candidates = (result.neighbors ?? result.labels) as number[];

    // 2️⃣ Re-rank exato: distância euclidiana AO QUADRADO + sentinel EXATO
    const exact: { id: number; dist: number }[] = [];
    for (const id of candidates) {
      if (id < 0 || id >= _labels!.length) continue;

      const off = id * DIMS;
      let dist = 0;

      // Loop desenrolado para ajudar o JIT + sentinel exato
      for (let d = 0; d < DIMS; d++) {
        const q = target[d];
        const r = _vectors[off + d];

        const diff = q - r;
        dist += diff * diff;
      }

      exact.push({ id, dist });
    }

    // 3️⃣ Ordenar por distância exata e pegar top-K
    exact.sort((a, b) => a.dist - b.dist);
    const topK = exact.slice(0, K);

    // 4️⃣ Contar fraudes
    let frauds = 0;
    for (const { id } of topK) {
      if (_labels![id] === 1) frauds++;
    }
    return frauds / K;
  } catch (err: any) {
    console.error('⚠️ Fallback:', err.message);
    return 0;
  }
}
