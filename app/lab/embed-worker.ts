/// <reference lib="webworker" />
/**
 * Dev-only spike: sentence embeddings in the visitor's browser (transformers.js,
 * Apache-2.0; all-MiniLM-L6-v2, Apache-2.0). Runs off the main thread.
 * The ONNX Runtime WebAssembly binary (14-28 MB) comes from jsDelivr and the
 * model from Hugging Face, both free CDNs, so Netlify serves none of it.
 */
import { env, pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";

const ORT = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/";
env.allowLocalModels = false;
if (env.backends.onnx.wasm) env.backends.onnx.wasm.wasmPaths = ORT;

let extractor: Promise<FeatureExtractionPipeline> | null = null;

type Req = { id: number; query: string; docs: string[] };

self.onmessage = async (e: MessageEvent<Req>) => {
  const { id, query, docs } = e.data;
  const t0 = performance.now();
  try {
    extractor ??= pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2", {
      dtype: "q8",
      device: "wasm",
      progress_callback: (p: { status: string; file?: string; progress?: number; total?: number }) =>
        self.postMessage({ id, type: "progress", p }),
    }) as Promise<FeatureExtractionPipeline>;
    const run = await extractor;
    const t1 = performance.now();
    const out = await run([query, ...docs], { pooling: "mean", normalize: true });
    const v = out.tolist() as number[][];
    const q = v[0];
    const scores = v.slice(1).map((d) => d.reduce((s, x, i) => s + x * q[i], 0));
    self.postMessage({ id, type: "done", scores, loadMs: t1 - t0, runMs: performance.now() - t1 });
  } catch (err) {
    self.postMessage({ id, type: "error", message: String(err) });
  }
};
