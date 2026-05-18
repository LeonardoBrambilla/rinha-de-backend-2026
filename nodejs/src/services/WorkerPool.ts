// WorkerPool.ts — versão corrigida
import { Worker } from "worker_threads";
import { resolve as resolvePath } from "path";

const WORKER_COUNT = 1;
const WORKER_PATH = resolvePath(__dirname, "../workers/knn-worker.js"); // ponto!

type Task = { vector: number[]; resolve: (s: number) => void };

export class WorkerPool {
  private workers: Worker[] = [];
  private queues: Task[][] = [];
  private pending: (Task | null)[] = []; // ← guarda a task em voo
  private readyCount = 0;
  private readyCb?: () => void;

  constructor() {
    for (let i = 0; i < WORKER_COUNT; i++) {
      const w = new Worker(WORKER_PATH);
      this.queues.push([]);
      this.pending.push(null); // ← inicializa

      w.on("message", (msg) => {
        if (msg.type === "ready") {
          this.readyCount++;
          if (this.readyCount === WORKER_COUNT) this.readyCb?.();
          return;
        }
        const task = this.pending[i]; // ← pega a task que estava em voo
        this.pending[i] = null;
        if (task) task.resolve(msg.score); // ← resolve a Promise correta
        this._drain(i);
      });

      this.workers.push(w);
    }
  }

  private _drain(i: number) {
    if (this.pending[i] || this.queues[i].length === 0) return; // ← checa pending
    const task = this.queues[i].shift()!;
    this.pending[i] = task; // ← salva antes de enviar
    this.workers[i].postMessage({ vector: task.vector });
  }

  score(vector: number[]): Promise<number> {
    const i = this.queues.reduce(
      (best, q, idx) => (q.length < this.queues[best].length ? idx : best),
      0,
    );
    return new Promise((resolve) => {
      this.queues[i].push({ vector, resolve });
      this._drain(i);
    });
  }

  onReady(cb: () => void) {
    this.readyCb = cb;
  }
}
