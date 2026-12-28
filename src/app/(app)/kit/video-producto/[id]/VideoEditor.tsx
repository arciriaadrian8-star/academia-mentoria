"use client";

import "@fontsource/montserrat/800.css";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Download, Film, Loader2, Mic, Music, Upload } from "lucide-react";
import { FormMessage } from "@/components/FormMessage";
import { VOICES, type VideoScene } from "@/lib/videoPacks";
import { cn } from "@/lib/utils";

type VoiceMessage = { type: "descarga"; percent: number } | { type: "frase"; done: number } | { type: "listo"; wavs: ArrayBuffer[] } | { type: "error" };
type Clip = { file: File; url: string; start: number; duration: number };

export function VideoEditor({ name, scenes }: { name: string; scenes: VideoScene[] }) {
  const [clips, setClips] = useState<(Clip | null)[]>(() => scenes.map(() => null));
  const [own, setOwn] = useState<(File | null)[]>(() => scenes.map(() => null));
  const [labels, setLabels] = useState(() => scenes.map((s) => s.texto_pantalla));
  const [music, setMusic] = useState<File | null>(null);
  const [voices, setVoices] = useState<{ blob: Blob; url: string }[]>([]);
  const [sid, setSid] = useState<number>(VOICES[0].sid);
  const [voicing, setVoicing] = useState<string | null>(null);
  const worker = useRef<Worker | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [output, setOutput] = useState<string | null>(null);

  // Libera de la memoria los videos cargados al salir de la página.
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const all = urls.current;
    return () => {
      all.forEach((u) => URL.revokeObjectURL(u));
      worker.current?.terminate();
      worker.current = null;
    };
  }, []);
  const objectUrl = (b: Blob) => {
    const u = URL.createObjectURL(b);
    urls.current.add(u);
    return u;
  };
  const release = (u: string | null | undefined) => {
    if (!u) return;
    URL.revokeObjectURL(u);
    urls.current.delete(u);
  };
  const invalidate = () => {
    release(output);
    setOutput(null);
    setError("");
  };

  function pickClip(i: number, file: File | undefined) {
    if (!file) return;
    invalidate();
    if (!/^(video|image)\//.test(file.type)) return setError("Sube el clip en MP4 o una imagen en JPG o PNG.");
    release(clips[i]?.url);
    const clip: Clip = { file, url: objectUrl(file), start: 0, duration: 0 };
    setClips((c) => c.map((x, j) => (j === i ? clip : x)));
  }
  /** Sube varios clips de una vez: se ordenan por «ESCENA 1…5» si el nombre lo dice; si no, en el orden elegido. */
  function pickAll(list: FileList | null) {
    const files = Array.from(list ?? []).filter((f) => /^(video|image)\//.test(f.type));
    if (!files.length) return;
    invalidate();
    const numbers = files.map((f) => Number(/escena[\s_-]*([1-9])/i.exec(f.name)?.[1] ?? 0));
    const named = numbers.every((n) => n >= 1 && n <= scenes.length) && new Set(numbers).size === files.length;
    const next = [...clips];
    files.slice(0, scenes.length).forEach((file, i) => {
      const at = named ? numbers[i] - 1 : i;
      release(next[at]?.url);
      next[at] = { file, url: objectUrl(file), start: 0, duration: 0 };
    });
    setClips(next);
  }
  const patchClip = (i: number, url: string, patch: Partial<Clip>) => setClips((c) => c.map((x, j) => (j === i && x?.url === url ? { ...x, ...patch } : x)));

  const hasAudio = (i: number) => Boolean(own[i] || voices[i]);
  const missingClips = clips.filter((c) => !c).length;
  const missingVoice = scenes.some((_, i) => !hasAudio(i));
  const busy = progress !== null;

  function makeVoice() {
    setError("");
    setVoicing("Preparando la voz…");
    const w = (worker.current ??= new Worker(new URL("./voice.worker.ts", import.meta.url), { type: "module" }));
    const fail = () => {
      setVoicing(null);
      setError("No se pudo generar la voz. Revisa tu conexión y vuelve a intentarlo en Google Chrome, o sube tu propia voz.");
    };
    w.onerror = fail;
    w.onmessage = ({ data }: MessageEvent<VoiceMessage>) => {
      if (data.type === "descarga") setVoicing(`Descargando la voz (solo la primera vez)… ${data.percent} %`);
      else if (data.type === "frase") setVoicing(`Grabando la voz… ${data.done} de ${scenes.length}`);
      else if (data.type === "error") fail();
      else {
        voices.forEach((v) => release(v.url));
        invalidate();
        setVoices(data.wavs.map((b) => new Blob([b], { type: "audio/wav" })).map((blob) => ({ blob, url: objectUrl(blob) })));
        setVoicing(null);
      }
    };
    w.postMessage({ texts: scenes.map((s) => s.voz), sid });
  }

  async function build() {
    invalidate();
    setProgress(0);
    let friendly: (e: unknown) => boolean = () => false;
    try {
      const { renderVideo, RenderError } = await import("./render");
      friendly = (e) => e instanceof RenderError;
      const input = scenes.map((s, i) => ({ voz: s.voz, rotulo: labels[i].trim(), media: clips[i]!.file, start: clips[i]!.start, audio: own[i] ?? voices[i].blob }));
      setOutput(objectUrl(await renderVideo(input, music, setProgress)));
    } catch (e) {
      console.error(e);
      setError(friendly(e) ? (e as Error).message : "No se pudo armar el video. Recarga la página y vuelve a intentarlo en Google Chrome.");
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card space-y-3 p-5">
        <h3 className="flex items-center gap-2 font-semibold"><Mic className="size-4 text-brand" /> La voz</h3>
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="label" htmlFor="voz">Voz de IA</label>
            <select id="voz" value={sid} onChange={(e) => setSid(Number(e.target.value))} className="input w-auto" disabled={voicing !== null || busy}>
              {VOICES.map((v) => <option key={v.sid} value={v.sid}>{v.label}</option>)}
            </select>
          </div>
          <button type="button" className="btn btn-primary" onClick={makeVoice} disabled={voicing !== null || busy}>
            {voicing !== null && <Loader2 className="size-4 animate-spin" />}
            {voicing ?? (voices.length ? "Volver a generar la voz" : "Generar la voz gratis")}
          </button>
        </div>
        <p className="text-xs text-zinc-500">
          Gratis y sin límite. La primera vez descarga unos 145 MB: hazlo con wifi. También puedes grabarte con el celular y subir tu voz en cada escena.
        </p>
      </div>

      <label className={cn("btn w-full cursor-pointer", missingClips ? "btn-primary" : "btn-secondary")}>
        <Upload className="size-4" /> Subir los {scenes.length} clips de una vez
        <input type="file" multiple accept="video/mp4,video/quicktime,video/webm,image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => pickAll(e.target.files)} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {scenes.map((s, i) => {
          const clip = clips[i];
          const isVideo = clip?.file.type.startsWith("video/");
          return (
            <article key={i} className="card space-y-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">Escena {i + 1}</p>
                {clip && hasAudio(i) && <CheckCircle2 className="size-5 text-emerald-600" aria-label="Escena lista" />}
              </div>
              <p className="text-sm text-zinc-600">“{s.voz}”</p>

              {clip && (isVideo ? (
                <video
                  src={clip.url}
                  muted
                  playsInline
                  controls
                  preload="auto"
                  className="aspect-[9/16] max-h-72 w-full rounded-lg bg-black object-contain"
                  onLoadedMetadata={(e) => patchClip(i, clip.url, { duration: e.currentTarget.duration || 0 })}
                  ref={(v) => {
                    if (v && v.paused && Math.abs(v.currentTime - clip.start) > 0.05 && v.dataset.start !== String(clip.start)) {
                      v.dataset.start = String(clip.start);
                      v.currentTime = clip.start;
                    }
                  }}
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={clip.url} alt="" className="aspect-[9/16] max-h-72 w-full rounded-lg bg-black object-contain" />
              ))}
              {clip && isVideo && clip.duration > 1 && (
                <label className="block text-xs text-zinc-600">
                  Usar desde el segundo {clip.start.toFixed(1)}
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, clip.duration - 1)}
                    step={0.1}
                    value={clip.start}
                    disabled={busy}
                    onChange={(e) => {
                      invalidate();
                      patchClip(i, clip.url, { start: Number(e.target.value) });
                    }}
                    className="w-full"
                  />
                </label>
              )}

              <label className={cn("btn btn-sm w-full cursor-pointer", clip ? "btn-secondary" : "btn-primary")}>
                {clip ? <Film className="size-3.5" /> : <Upload className="size-3.5" />} {clip ? "Cambiar clip" : "Subir clip o imagen"}
                <input type="file" accept="video/mp4,video/quicktime,video/webm,image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => pickClip(i, e.target.files?.[0])} />
              </label>

              {(i === 0 || i === scenes.length - 1) && (
                <label className="block text-xs font-medium text-zinc-600">
                  {i === 0 ? "Titular del gancho" : "Rótulo de la oferta"}
                  <input
                    value={labels[i]}
                    maxLength={48}
                    disabled={busy}
                    onChange={(e) => {
                      invalidate();
                      setLabels((l) => l.map((x, j) => (j === i ? e.target.value : x)));
                    }}
                    className="input mt-1"
                  />
                </label>
              )}

              <div className="space-y-1 text-xs">
                {!own[i] && voices[i] && <audio src={voices[i].url} controls preload="none" className="h-8 w-full" />}
                <label className="cursor-pointer font-medium text-brand hover:underline">
                  {own[i] ? `Tu voz: ${own[i]!.name}` : "Subir mi propia voz"}
                  <input
                    type="file"
                    accept="audio/*"
                    className="sr-only"
                    disabled={busy}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      invalidate();
                      setOwn((o) => o.map((x, j) => (j === i ? f : x)));
                    }}
                  />
                </label>
                {own[i] && (
                  <button type="button" className="ml-2 text-zinc-500 hover:underline" disabled={busy} onClick={() => { invalidate(); setOwn((o) => o.map((x, j) => (j === i ? null : x))); }}>
                    Quitar
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <div className="card space-y-3 p-5">
        <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-zinc-700">
          <Music className="size-4 text-brand" /> {music ? `Música: ${music.name}` : "Agregar música suave (opcional)"}
          <input type="file" accept="audio/*" className="sr-only" disabled={busy} onChange={(e) => { invalidate(); setMusic(e.target.files?.[0] ?? null); }} />
        </label>
        <p className="text-xs text-zinc-500">Usa solo música con permiso comercial. Si no tienes, agrégala al publicar desde la biblioteca de Meta o TikTok.</p>
        <FormMessage error={error} />
        <button type="button" className="btn btn-primary w-full" onClick={build} disabled={busy || voicing !== null || missingClips > 0 || missingVoice}>
          {busy && <Loader2 className="size-4 animate-spin" />}
          {busy
            ? `Armando tu video… ${progress} %`
            : missingClips
              ? `Te ${missingClips === 1 ? "falta 1 clip" : `faltan ${missingClips} clips`}`
              : missingVoice
                ? "Primero genera la voz"
                : "Armar mi video"}
        </button>
        {busy && <p className="text-center text-xs text-zinc-500">No cierres ni cambies de pestaña hasta que termine.</p>}
        {output && (
          <div className="flex flex-col items-center gap-3 pt-2">
            <video src={output} controls playsInline className="aspect-[9/16] max-h-[32rem] rounded-xl bg-black" />
            <a href={output} download={`${name.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 60) || "video"}.mp4`} className="btn btn-primary">
              <Download className="size-4" /> Descargar video
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
