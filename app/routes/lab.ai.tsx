import { useEffect, useRef, useState } from "react";

/** Dev-only bench: does a real model run in the browser, and how fast? */
const JOB = "Backend engineer: Python, FastAPI and PostgreSQL; builds LLM agents with LangGraph; writes tests.";
const DOCS = [
  "Five years of Python and FastAPI services on Postgres. Built a LangGraph agent for support tickets with full test coverage.",
  "Pastry chef. Runs a bakery's morning shift, manages ordering and trains new staff.",
  "Frontend developer: React, TypeScript, design systems, accessibility audits.",
  "Data scientist: PyTorch models, feature pipelines in Python, some SQL.",
];

export default function LabAi() {
  const worker = useRef<Worker | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [result, setResult] = useState<{ scores: number[]; loadMs: number; runMs: number } | null>(null);
  useEffect(() => {
    const w = new Worker(new URL("../lab/embed-worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e) => {
      const m = e.data;
      if (m.type === "progress" && m.p.status !== "progress") setLog((l) => [...l, `${m.p.status} ${m.p.file ?? ""}`]);
      if (m.type === "done") setResult(m);
      if (m.type === "error") setLog((l) => [...l, `ERROR ${m.message}`]);
    };
    worker.current = w;
    return () => w.terminate();
  }, []);
  return (
    <main className="page-width pt-24 pb-24">
      <h1 className="font-display text-3xl">Lab: embeddings in the browser</h1>
      <button
        type="button"
        id="run"
        className="mt-6 rounded-sm border border-ui-line px-4 py-2"
        onClick={() => worker.current?.postMessage({ id: 1, query: JOB, docs: DOCS })}
      >
        Load model and rank
      </button>
      <pre id="log" className="mono mt-6 text-label whitespace-pre-wrap text-dim">{log.join("\n")}</pre>
      {result ? (
        <ol id="result" className="mt-6 flex flex-col gap-2 text-sm">
          <li>
            load {Math.round(result.loadMs)} ms, rank {Math.round(result.runMs)} ms
          </li>
          {DOCS.map((d, i) => ({ d, s: result.scores[i] }))
            .sort((a, b) => b.s - a.s)
            .map(({ d, s }) => (
              <li key={d}>
                {s.toFixed(3)} {d}
              </li>
            ))}
        </ol>
      ) : null}
    </main>
  );
}
