/**
 * Voz en off gratis: corre en el equipo del alumno (modelo abierto Supertonic 3, licencia OpenRAIL-M).
 * La primera vez descarga unos 145 MB, que quedan guardados en el navegador. No usa ninguna API de pago.
 */
import * as ort from "onnxruntime-web/wasm";

// Versión fija, para que un cambio en el repositorio del modelo no afecte a los alumnos.
const MODEL = "https://huggingface.co/csukuangfj2/sherpa-onnx-supertonic-3-tts-int8-2026-05-11/resolve/cca5a0e6c96e1d2c720986bf7e75fcc81dee3ae4";
const CACHE = "makedrop-voz-1";
const FILES = { "duration_predictor.int8.onnx": 3_700_147, "text_encoder.int8.onnx": 36_416_150, "vector_estimator.int8.onnx": 78_400_833, "vocoder.int8.onnx": 25_991_073, "unicode_indexer.bin": 262_144, "voice.bin": 517_168 };
type FileName = keyof typeof FILES;
const TOTAL = Object.values(FILES).reduce((a, b) => a + b, 0);

const RATE = 44_100;
const CHUNK = 512 * 6;
const LATENT = 24 * 6;
const STEPS = 8;
const SPEED = 1.1;

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ort.env.versions.web}/dist/`;

type Out = { type: "descarga"; percent: number } | { type: "frase"; done: number } | { type: "listo"; wavs: ArrayBuffer[] } | { type: "error" };
const post = (m: Out, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(m, transfer);

async function download(name: FileName, onBytes: (n: number) => void) {
  const url = `${MODEL}/${name}`;
  const cache = await caches.open(CACHE).catch(() => null);
  const saved = await cache?.match(url);
  if (saved) {
    const buf = await saved.arrayBuffer();
    if (buf.byteLength === FILES[name]) {
      onBytes(buf.byteLength);
      return buf;
    }
  }
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`${name}: ${res.status}`);
  const out = new Uint8Array(FILES[name]);
  let at = 0;
  for (const reader = res.body.getReader(); ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    out.set(value, at);
    at += value.length;
    onBytes(value.length);
  }
  if (at !== out.length) throw new Error(`${name}: descarga incompleta`);
  await cache?.put(url, new Response(out)).catch(() => {}); // sin espacio en el equipo: funciona igual, sin guardar
  return out.buffer;
}

type Model = { dp: ort.InferenceSession; text: ort.InferenceSession; vector: ort.InferenceSession; vocoder: ort.InferenceSession; index: Int32Array; styles: ArrayBuffer };
let model: Promise<Model> | null = null;

async function load(): Promise<Model> {
  let got = 0;
  const count = (n: number) => post({ type: "descarga", percent: Math.min(100, Math.round(((got += n) / TOTAL) * 100)) });
  const [dp, text, vector, vocoder, index, styles] = await Promise.all((Object.keys(FILES) as FileName[]).map((f) => download(f, count)));
  const open = (b: ArrayBuffer) => ort.InferenceSession.create(b, { executionProviders: ["wasm"] });
  return { dp: await open(dp), text: await open(text), vector: await open(vector), vocoder: await open(vocoder), index: new Int32Array(index), styles };
}

/** voice.bin: 6 enteros de 64 bits con las dimensiones y luego los dos estilos de todas las voces. */
function styleOf(buf: ArrayBuffer, sid: number) {
  const [n, a, b, , c, d] = Array.from(new BigInt64Array(buf, 0, 6), Number);
  const data = new Float32Array(buf, 48);
  const dpStart = n * a * b;
  return {
    ttl: new ort.Tensor("float32", data.slice(sid * a * b, (sid + 1) * a * b), [1, a, b]),
    dp: new ort.Tensor("float32", data.slice(dpStart + sid * c * d, dpStart + (sid + 1) * c * d), [1, c, d]),
  };
}

function clean(text: string) {
  const t = text
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/[“”«»]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[[\]|/#_*]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .normalize("NFKD");
  return `<es>${/[.!?;:,"']$/.test(t) ? t : `${t}.`}</es>`;
}

async function say(m: Model, text: string, sid: number) {
  const ids = Array.from(clean(text), (c) => BigInt(m.index[c.codePointAt(0)!] ?? -1));
  const text_ids = new ort.Tensor("int64", BigInt64Array.from(ids), [1, ids.length]);
  const text_mask = new ort.Tensor("float32", new Float32Array(ids.length).fill(1), [1, 1, ids.length]);
  const style = styleOf(m.styles, sid);
  const { duration } = await m.dp.run({ text_ids, style_dp: style.dp, text_mask });
  const samples = Math.floor((Number(duration.data[0]) / SPEED) * RATE);
  const len = Math.ceil(samples / CHUNK);
  const { text_emb } = await m.text.run({ text_ids, style_ttl: style.ttl, text_mask });
  const noise = Float32Array.from({ length: LATENT * len }, () => Math.sqrt(-2 * Math.log(Math.max(1e-4, Math.random()))) * Math.cos(2 * Math.PI * Math.random()));
  let latent: ort.Tensor = new ort.Tensor("float32", noise, [1, LATENT, len]);
  const latent_mask = new ort.Tensor("float32", new Float32Array(len).fill(1), [1, 1, len]);
  const total_step = new ort.Tensor("float32", [STEPS], [1]);
  for (let i = 0; i < STEPS; i++) {
    const r = await m.vector.run({ noisy_latent: latent, text_emb, style_ttl: style.ttl, latent_mask, text_mask, current_step: new ort.Tensor("float32", [i], [1]), total_step });
    latent = r.denoised_latent as ort.Tensor;
  }
  const { wav_tts } = await m.vocoder.run({ latent });
  return toWav((wav_tts.data as Float32Array).subarray(0, samples));
}

function toWav(data: Float32Array) {
  const v = new DataView(new ArrayBuffer(44 + data.length * 2));
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + data.length * 2, true);
  str(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true);
  v.setUint32(28, RATE * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, data.length * 2, true);
  data.forEach((x, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
  return v.buffer;
}

self.onmessage = async (e: MessageEvent<{ texts: string[]; sid: number }>) => {
  try {
    const m = await (model ??= load());
    const wavs: ArrayBuffer[] = [];
    for (const t of e.data.texts) {
      wavs.push(await say(m, t, e.data.sid));
      post({ type: "frase", done: wavs.length });
    }
    post({ type: "listo", wavs }, wavs);
  } catch (err) {
    console.error(err);
    model = null; // para poder reintentar la descarga
    post({ type: "error" });
  }
};
