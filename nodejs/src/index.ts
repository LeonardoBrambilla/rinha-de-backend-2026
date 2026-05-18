// index.ts — volta para Express simples
import express from "express";
import { buildIndex, queryScore } from "./services/KnnIndex";
import { Vectorizer } from "./services/Vectorizer";

const THRESHOLD = 0.45;

function bootstrap() {
  buildIndex();
  const vectorizer = Vectorizer();
  const app = express();
  app.disable("x-powered-by");
  app.set("etag", false);
  app.use(express.json({ limit: "50kb" }));
  let ready = false;

  app.post("/fraud-score", (req, res) => {
    if (!ready) return res.status(503).end('{"error":"Warming up"}');
    res.setHeader("Content-Type", "application/json");
    try {
      const score = queryScore(vectorizer.toVector(req.body));
      res.end(`{"approved":${score < THRESHOLD},"fraud_score":${score}}`);
    } catch {
      res.end('{"approved":true,"fraud_score":0}');
    }
  });

  app.get("/ready",  (_, res) => res.json({ status: ready ? "ready" : "loading" }));
  app.get("/health", (_, res) => res.json({ status: "ok" }));

  const server = app.listen(3000, "0.0.0.0", () => {
    console.log("✅ Pronto em 3000");
    ready = true;
  });
  server.keepAliveTimeout = 30000;
  server.headersTimeout   = 31000;
}
bootstrap();
