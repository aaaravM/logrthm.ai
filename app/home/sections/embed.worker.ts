/// <reference lib="webworker" />
/**
 * The home page's finale (Let's build): the same on-device model as lab/embed-worker.ts
 * (transformers.js, Apache-2.0; all-MiniLM-L6-v2, Apache-2.0), but it hands
 * back the 384 numbers themselves, so the page can paint a loop from them.
 * The ONNX Runtime WebAssembly binary comes from jsDelivr and the model from
 * Hugging Face (both allowed in the CSP by scripts/postbuild.mjs); Netlify
 * serves neither.
 */
import { env, pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";
// ONNX Runtime: transformers 4.3.2 bundles its JavaScript glue (so script-src
// stays 'self' plus hashes); only the 26 MB WebAssembly
// binary comes from jsDelivr, pinned to the build transformers requires.
const ORT = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/";
env.allowLocalModels = false;
// No copy of the runtime in Cache Storage: that copy is handed back as a blob:
// URL, which the CSP doesn't allow. The browser's HTTP cache keeps the pinned file.
env.useWasmCache = false;
if (env.backends.onnx.wasm) env.backends.onnx.wasm.wasmPaths = { wasm: `${ORT}ort-wasm-simd-threaded.asyncify.wasm` };

let extractor: Promise<FeatureExtractionPipeline> | null = null;

type Req = { id: number; text: string };
type Progress = { status: string; file?: string; loaded?: number; total?: number };

self.onmessage = async (e: MessageEvent<Req>) => {
  const { id, text } = e.data;
  const t0 = performance.now();
  try {
    extractor ??= pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2", {
      dtype: "q8",
      device: "wasm",
      progress_callback: (p: Progress) => {
        if (p.status === "progress") self.postMessage({ id, type: "progress", file: p.file, loaded: p.loaded ?? 0, total: p.total ?? 0 });
      },
    }) as Promise<FeatureExtractionPipeline>;
    const run = await extractor;
    const t1 = performance.now();
    self.postMessage({ id, type: "reading" });
    const out = await run([text], { pooling: "mean", normalize: true });
    const v = (out.tolist() as number[][])[0];
    self.postMessage({ id, type: "done", v, loadMs: t1 - t0, runMs: performance.now() - t1 });
  } catch (err) {
    extractor = null;
    self.postMessage({ id, type: "error", message: String(err) });
  }
};
