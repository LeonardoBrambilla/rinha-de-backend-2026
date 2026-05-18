import { existsSync, readFileSync } from "fs";
import { resolve } from "path";

const hnswlib = require("hnswlib-node");
const HNSW = hnswlib.HierarchicalNSW || hnswlib.default || hnswlib;
if (typeof HNSW !== "function") throw new Error("hnswlib-node: construtor não encontrado");

const DIMS       = 14;
const K          = 11;
const EF_SEARCH  = 6;
const INDEX_PATH = resolve(__dirname, "../../hnsw.dat");
const LABEL_PATH = resolve(__dirname, "../../labels.bin");

let _index: any = null;
let _labels: Uint8Array | null = null;
let _length = 0;

export function buildIndex(): void {
  if (_index) return;
  const lb = readFileSync(LABEL_PATH);
  _labels  = new Uint8Array(lb.buffer, lb.byteOffset, lb.byteLength);
  _length  = _labels.length;

  _index = new HNSW("l2", DIMS);
  _index.initIndex(_length, 4, 60, 100); // ← muda para 4
  console.log("📂 Carregando hnsw.dat...");
  const t0 = Date.now();
  _index.readIndex(INDEX_PATH, false);   // ← depois carrega
  _index.setEf(EF_SEARCH);              // ← agora funciona
  console.log(`✅ Índice carregado em ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

export function queryScore(target: number[]): number {
  if (!_index || !_labels) throw new Error("Index not ready");
  if (target.length !== DIMS) return 0;
  try {
    return (
      (_index.searchKnn(target, K).neighbors as number[])
        .filter((id) => id >= 0 && id < _length && _labels![id] === 1)
        .length / K
    );
  } catch {
    return 0;
  }
}
