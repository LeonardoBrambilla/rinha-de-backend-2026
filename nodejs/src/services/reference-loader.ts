import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const DIMS = 14;
const TEST_LIMIT = 3_000_000;

export interface TypedDataset {
  vectors: Float32Array;
  labels: Uint8Array;
  length: number;
}

let _cache: TypedDataset | null = null;

export function loadReferences(): TypedDataset {
  if (_cache) return _cache;

  const dir = resolve(__dirname, "../../");
  const vb = readFileSync(join(dir, "references.bin"));
  const lb = readFileSync(join(dir, "labels.bin"));

  _cache = {
    vectors: new Float32Array(vb.buffer, vb.byteOffset, TEST_LIMIT * DIMS),
    labels: new Uint8Array(lb.buffer, lb.byteOffset, TEST_LIMIT),
    length: TEST_LIMIT,
  };

  console.log(`✅ ${_cache.length} refs carregadas`);
  return _cache;
}

export function getDataset(): TypedDataset {
  if (!_cache) throw new Error("Dataset não carregado");
  return _cache;
}
