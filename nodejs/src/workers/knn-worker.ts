// src/workers/knn.worker.ts
import { parentPort } from "worker_threads";
import { buildIndex, queryScore } from "../services/KnnIndex";
import { loadReferences } from "../services/reference-loader";

loadReferences();
buildIndex(); // primeiro termina tudo
parentPort!.postMessage({ type: "ready" }); // só depois avisa

parentPort!.on("message", ({ vector }) => {
  const score = queryScore(vector);
  parentPort!.postMessage({ type: "score", score });
});
