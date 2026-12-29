/**
 * Arma el anuncio en el navegador del alumno: corta cada clip a lo que dura su frase, pone la voz,
 * los subtítulos y los rótulos, y entrega un MP4 vertical de 1080×1920. No sube nada a internet.
 */
import {
  ALL_FORMATS,
  AudioBufferSource,
  BlobSource,
  BufferTarget,
  CanvasSink,
  CanvasSource,
  Input,
  Mp4OutputFormat,
  Output,
  canEncodeAudio,
  canEncodeVideo,
} from "mediabunny";

export const W = 1080;
export const H = 1920;
const FPS = 30;
const RATE = 48_000;
const GAP = 0.12; // aire entre frases
const TAIL = 0.6; // el cierre respira un poco

export type SceneInput = { voz: string; rotulo: string; media: File; start: number; audio: Blob };
type Caption = { from: number; to: number; text: string };
type Cut = { from: number; to: number; captions: Caption[] };

/** Error que se le puede mostrar tal cual al alumno. */
export class RenderError extends Error {}

/** Dónde empieza y termina la voz dentro de la grabación (sin el silencio de los bordes). */
export function voiceBounds(data: Float32Array, rate: number) {
  const win = Math.max(1, Math.round(rate * 0.02));
  const levels: number[] = [];
  for (let i = 0; i < data.length; i += win) {
    let sum = 0;
    const end = Math.min(i + win, data.length);
    for (let j = i; j < end; j++) sum += data[j] * data[j];
    levels.push(Math.sqrt(sum / (end - i)));
  }
  const floor = Math.max(0.004, levels.reduce((a, b) => Math.max(a, b), 0) * 0.06);
  const first = levels.findIndex((l) => l > floor);
  if (first < 0) return null;
  let last = levels.length - 1;
  while (levels[last] <= floor) last--;
  return { from: Math.max(0, first * 0.02 - 0.04), to: Math.min(data.length / rate, (last + 1) * 0.02 + 0.08) };
}

/** Subtítulos de hasta 3 palabras, repartidos según lo que se tarda en decir cada una. */
export function captionsFor(text: string, from: number, to: number): Caption[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const weight = (w: string) => w.replace(/[^\p{L}\p{N}]/gu, "").length + 1.5 + (/[.!?…]$/.test(w) ? 4 : /[,;:]$/.test(w) ? 2.5 : 0);
  const total = words.reduce((a, w) => a + weight(w), 0);
  const out: Caption[] = [];
  let group: string[] = [];
  let start = from;
  let t = from;
  words.forEach((w, i) => {
    group.push(w);
    t += ((to - from) * weight(w)) / total;
    const next = words[i + 1];
    if (!next || group.length === 3 || /[.,;:!?…]$/.test(w) || [...group, next].join(" ").length > 17) {
      out.push({ from: start, to: t, text: group.join(" ").replace(/[.,;:…]+$/, "").toUpperCase() });
      group = [];
      start = t;
    }
  });
  return out;
}

type Ctx = CanvasRenderingContext2D;
const font = (size: number) => `800 ${size}px Montserrat, Arial, sans-serif`;

function wrap(ctx: Ctx, text: string, max: number) {
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const line = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && ctx.measureText(line).width <= max) lines[lines.length - 1] = line;
    else lines.push(word);
  }
  return lines;
}

/** Reduce la letra hasta que el texto quepa en el ancho y en las líneas pedidas. */
function fit(ctx: Ctx, text: string, size: number, max: number, maxLines: number) {
  for (let s = size; ; s -= 4) {
    ctx.font = font(s);
    const lines = wrap(ctx, text, max);
    if (s <= 32 || (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= max))) return { size: s, lines };
  }
}

function drawCaption(ctx: Ctx, text: string) {
  const { size, lines } = fit(ctx, text, 82, W - 160, 2);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.lineJoin = "round";
  ctx.lineWidth = 18;
  ctx.strokeStyle = "#000";
  ctx.fillStyle = "#fff";
  // Por encima de la zona que tapan los botones y el texto de TikTok y Reels.
  lines.forEach((l, i) => {
    const y = 1330 + (i - (lines.length - 1)) * size * 1.15;
    ctx.strokeText(l, W / 2, y);
    ctx.fillText(l, W / 2, y);
  });
}

function drawLabel(ctx: Ctx, text: string, y: number, fill: string, ink: string) {
  const { size, lines } = fit(ctx, text.toUpperCase(), 74, W - 260, 2);
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 88;
  const h = lines.length * size * 1.15 + 48;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect((W - w) / 2, y - h / 2, w, h, 28);
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((l, i) => ctx.fillText(l, W / 2, y + (i - (lines.length - 1) / 2) * size * 1.15 + size * 0.04));
}

function drawImageCover(ctx: Ctx, img: ImageBitmap, zoom: number) {
  const scale = Math.max(W / img.width, H / img.height) * zoom;
  ctx.drawImage(img, (W - img.width * scale) / 2, (H - img.height * scale) / 2, img.width * scale, img.height * scale);
}

async function drawScene(ctx: Ctx, scene: SceneInput, frames: number, onFrame: (i: number) => Promise<void>) {
  if (scene.media.type.startsWith("image/")) {
    const img = await createImageBitmap(scene.media);
    try {
      for (let i = 0; i < frames; i++) {
        drawImageCover(ctx, img, 1 + (0.07 * i) / frames);
        await onFrame(i);
      }
    } finally {
      img.close();
    }
    return;
  }
  const input = new Input({ source: new BlobSource(scene.media), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) throw new RenderError(`Este navegador no puede leer «${scene.media.name}». Descarga el clip de Flow en MP4 y vuelve a subirlo.`);
    const begin = await track.getFirstTimestamp();
    const end = await track.computeDuration();
    const need = frames / FPS;
    // Si el tramo elegido se queda corto, se toma desde antes; si aún falta, el clip va más lento.
    const from = Math.max(begin, Math.min(begin + scene.start, end - need));
    const speed = Math.min(1, (end - from) / need);
    const times = Array.from({ length: frames }, (_, i) => Math.min(from + (i / FPS) * speed, end - 0.001));
    const sink = new CanvasSink(track, { width: W, height: H, fit: "cover", poolSize: 2 });
    let i = 0;
    for await (const frame of sink.canvasesAtTimestamps(times)) {
      if (frame) ctx.drawImage(frame.canvas, 0, 0);
      await onFrame(i++);
    }
  } finally {
    input.dispose();
  }
}

/** Une las voces (y la música, bajita) en una sola pista y calcula los cortes de cada escena. */
async function buildAudio(scenes: SceneInput[], music: Blob | null) {
  const decoder = new OfflineAudioContext(1, 1, RATE);
  const decode = async (b: Blob, what: string) => {
    try {
      return await decoder.decodeAudioData(await b.arrayBuffer());
    } catch {
      throw new RenderError(`No pudimos leer ${what}. Usa un archivo MP3, M4A o WAV.`);
    }
  };
  const cuts: Cut[] = [];
  const clips: { buffer: AudioBuffer; at: number; from: number; length: number }[] = [];
  let t = 0;
  for (const [i, s] of scenes.entries()) {
    const buffer = await decode(s.audio, `la voz de la escena ${i + 1}`);
    const bounds = voiceBounds(buffer.getChannelData(0), buffer.sampleRate);
    if (!bounds) throw new RenderError(`La voz de la escena ${i + 1} está en silencio.`);
    const length = bounds.to - bounds.from;
    clips.push({ buffer, at: t, from: bounds.from, length });
    const to = t + length + (i === scenes.length - 1 ? TAIL : GAP);
    cuts.push({ from: t, to, captions: captionsFor(s.voz, t, t + length) });
    t = to;
  }
  const mix = new OfflineAudioContext(2, Math.ceil(t * RATE), RATE);
  const master = mix.createDynamicsCompressor();
  master.threshold.value = -18;
  master.ratio.value = 3;
  master.connect(mix.destination);
  for (const c of clips) {
    const node = mix.createBufferSource();
    node.buffer = c.buffer;
    node.connect(master);
    node.start(c.at, c.from, c.length);
  }
  if (music) {
    const node = mix.createBufferSource();
    node.buffer = await decode(music, "la música");
    node.loop = true;
    const gain = mix.createGain();
    gain.gain.setValueAtTime(0.1, Math.max(0, t - 1));
    gain.gain.linearRampToValueAtTime(0, t);
    node.connect(gain).connect(mix.destination);
    node.start(0);
  }
  const audio = await mix.startRendering();
  // Volumen parejo: el pico queda cerca del máximo sin saturar.
  let peak = 0;
  for (let c = 0; c < audio.numberOfChannels; c++) for (const v of audio.getChannelData(c)) peak = Math.max(peak, Math.abs(v));
  if (peak > 0) for (let c = 0; c < audio.numberOfChannels; c++) {
    const d = audio.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] *= 0.9 / peak;
  }
  return { audio, cuts, duration: t };
}

export async function renderVideo(scenes: SceneInput[], music: Blob | null, onProgress: (pct: number) => void): Promise<Blob> {
  if (typeof VideoEncoder === "undefined" || !(await canEncodeVideo("avc", { width: W, height: H }))) {
    throw new RenderError("Este navegador no puede crear el video. Ábrelo en Google Chrome actualizado, de preferencia en un computador.");
  }
  if (!(await canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: RATE }))) {
    const { registerAacEncoder } = await import("@mediabunny/aac-encoder");
    registerAacEncoder();
  }
  await document.fonts.load(font(80), "ÁÑ¿A");
  const { audio, cuts, duration } = await buildAudio(scenes, music);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const video = new CanvasSource(canvas, { codec: "avc", bitrate: 10_000_000 });
  const sound = new AudioBufferSource({ codec: "aac", bitrate: 192_000 });
  output.addVideoTrack(video, { frameRate: FPS });
  output.addAudioTrack(sound);

  const total = Math.round(duration * FPS);
  try {
    await output.start();
    await sound.add(audio);
    sound.close();
    for (const [n, scene] of scenes.entries()) {
      const cut = cuts[n];
      const first = Math.round(cut.from * FPS);
      const frames = Math.round(cut.to * FPS) - first;
      await drawScene(ctx, scene, frames, async (i) => {
        const time = (first + i) / FPS;
        const caption = cut.captions.find((c) => time >= c.from && time < c.to);
        if (caption) drawCaption(ctx, caption.text);
        if (scene.rotulo && n === 0) drawLabel(ctx, scene.rotulo, 330, "#FFD60A", "#000");
        if (scene.rotulo && n === scenes.length - 1) drawLabel(ctx, scene.rotulo, 1500, "#D61432", "#fff");
        await video.add(time, 1 / FPS);
        if (i % 10 === 0) onProgress(Math.round(((first + i) / total) * 100));
      });
    }
    video.close();
    await output.finalize();
  } catch (e) {
    if (output.state !== "finalized" && output.state !== "canceled") await output.cancel().catch(() => {});
    throw e;
  }
  onProgress(100);
  return new Blob([target.buffer!], { type: "video/mp4" });
}
