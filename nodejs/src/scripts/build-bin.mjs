// src/scripts/build-bin.mjs
import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { gunzipSync } from 'zlib';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const require   = createRequire(import.meta.url);
const hnswlib   = require("hnswlib-node");
const HNSW      = hnswlib.HierarchicalNSW || hnswlib.default || hnswlib;

const DIMS          = 14;
const M             = 4;
const EF_CONSTRUCTION = 60;
const EF_SEARCH     = 6;
const __dirname     = dirname(fileURLToPath(import.meta.url));
const RESOURCES     = join(__dirname, '../../');

// 1. Carrega JSON
// Embaralha para pegar amostras de toda a distribuição
const all = JSON.parse(gunzipSync(readFileSync(join(RESOURCES, 'references.json.gz'))).toString('utf8'));

// build-bin.mjs — shuffle determinístico com seed
// build-bin.mjs
function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}
const rand = seededRandom(42);
for (let i = all.length - 1; i > 0; i--) {
  const j = Math.floor(rand() * (i + 1));
  [all[i], all[j]] = [all[j], all[i]];
}

const refs = all.slice(0, 800_000);
const n    = refs.length;;

// 2. Gera .bin
const vectors = new Float32Array(n * DIMS);
const labels  = new Uint8Array(n);
for (let i = 0; i < n; i++) {
  const v = refs[i].vector;
  for (let d = 0; d < DIMS; d++) vectors[i * DIMS + d] = v[d];
  labels[i] = refs[i].label === 'fraud' ? 1 : 0;
}
writeFileSync(join(RESOURCES, 'references.bin'), Buffer.from(vectors.buffer));
writeFileSync(join(RESOURCES, 'labels.bin'),     Buffer.from(labels.buffer));
console.log(`✅ ${n} referências salvas`);

// 3. Gera hnsw.dat
console.log(`🔨 Construindo índice HNSW (${n} vetores)...`);
const t0    = Date.now();
const index = new HNSW("l2", DIMS);
index.initIndex(n, M, EF_CONSTRUCTION, 100);

const buf = new Array(DIMS);
for (let i = 0; i < n; i++) {
  const off = i * DIMS;
  for (let d = 0; d < DIMS; d++) buf[d] = vectors[off + d];
  index.addPoint(buf, i);
}
index.setEf(EF_SEARCH);
index.writeIndex(join(RESOURCES, 'hnsw.dat'));

console.log(`✅ hnsw.dat gerado em ${((Date.now() - t0) / 1000).toFixed(1)}s`);
console.log(`   references.bin  ${(vectors.buffer.byteLength / 1024 / 1024).toFixed(1)} MB`);
console.log(`   labels.bin      ${(labels.buffer.byteLength / 1024).toFixed(0)} KB`);
console.log(`   hnsw.dat        ${(require('fs').statSync(join(RESOURCES, 'hnsw.dat')).size / 1024 / 1024).toFixed(1)} MB`);
