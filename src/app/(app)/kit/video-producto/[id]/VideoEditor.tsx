"use client";

import "@fontsource/montserrat/800.css";
import { useEffect, useRef, useState, useTransition } from "react";
import { CheckCircle2, Download, Film, Loader2, Mic, Music, Upload } from "lucide-react";
import { FormMessage } from "@/components/FormMessage";
import { MAX_VOICES, VOICES, type VideoScene } from "@/lib/videoPacks";
import { cn } from "@/lib/utils";
import { createVoice } from "../actions";

type Clip = { file: File; url: string; start: number; duration: number };

export function VideoEditor({ id, name, scenes, voice, voiceUrls, voiceCount }: { id: string; name: string; scenes: VideoScene[]; voice: string | null; voiceUrls: string[]; voiceCount: number }) {
  const [clips, setClips] = useState<(Clip | null)[]>(() => scenes.map(() => null));
  const [own, setOwn] = useState<(File | null)[]>(() => scenes.map(() => null));
  const [labels, setLabels] = useState(() => scenes.map((s) => s.texto_pantalla));
  const [music, setMusic] = useState<File | null>(null);
  const [picked, setPicked] = useState<string>(voice ?? VOICES[0].id);
  const [voicing, startVoice] = useTransition();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [output, setOutput] = useState<string | null>(null);

  // Libera de la memoria los videos cargados al salir de la página.
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const all = urls.current;
    return () => all.forEach((u) => URL.revokeObjectURL(u));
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
  const patchClip = (i: number, url: string, patch: Partial<Clip>) => setClips((c) => c.map((x, j) => (j === i && x?.url === url ? { ...x, ...patch } : x)));

  const hasAudio = (i: number) => Boolean(own[i] || voiceUrls[i]);
  const missingClips = clips.filter((c) => !c).length;
  const missingVoice = scenes.some((_, i) => !hasAudio(i));
  const busy = progress !== null;

  function makeVoice() {
    setError("");
    startVoice(async () => {
      const res = await createVoice(id, picked);
      if (res.error) setError(res.error);
      else invalidate();
    });
  }

  async function build() {
    invalidate();
    setProgress(0);
    let friendly: (e: unknown) => boolean = () => false;
    try {
      const { renderVideo, RenderError } = await import("./render");
      friendly = (e) => e instanceof RenderError;
      const input = await Promise.all(
        scenes.map(async (s, i) => {
          let audio: Blob | null = own[i];
          if (!audio) {
            const res = await fetch(voiceUrls[i]);
            if (!res.ok) throw new Error(`voz ${res.status}`);
            audio = await res.blob();
          }
          return { voz: s.voz, rotulo: labels[i].trim(), media: clips[i]!.file, start: clips[i]!.start, audio };
        }),
      );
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
            <select id="voz" value={picked} onChange={(e) => setPicked(e.target.value)} className="input w-auto" disabled={voicing || busy}>
              {VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
            </select>
          </div>
          <button type="button" className="btn btn-primary" onClick={makeVoice} disabled={voicing || busy || voiceCount >= MAX_VOICES}>
            {voicing && <Loader2 className="size-4 animate-spin" />}
            {voicing ? "Generando la voz..." : voiceUrls.length ? "Cambiar la voz" : "Generar la voz"}
          </button>
        </div>
        <p className="text-xs text-zinc-500">
          Incluida en el video: te quedan {Math.max(0, MAX_VOICES - voiceCount)} de {MAX_VOICES}. También puedes grabarte con el celular y subir tu voz en cada escena.
        </p>
      </div>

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
                {!own[i] && voiceUrls[i] && <audio src={voiceUrls[i]} controls preload="none" className="h-8 w-full" />}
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
        <button type="button" className="btn btn-primary w-full" onClick={build} disabled={busy || voicing || missingClips > 0 || missingVoice}>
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

      <details className="card p-5 text-sm text-zinc-700">
        <summary className="cursor-pointer font-semibold">Prefiero editarlo en Picsart</summary>
        <p className="mt-2 rounded-lg bg-amber-50 p-2.5 text-amber-900">
          Picsart avisa que los videos exportados con la cuenta gratis llevan marca de agua. Úsalo para retocar, o arma aquí la versión que vas a pautar.
        </p>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5">
          <li>Crea un proyecto de video vertical (9:16) y sube los 5 clips en orden.</li>
          <li>Silencia el sonido original de los clips.</li>
          <li>Agrega la voz de cada escena y recorta cada clip a lo que dura su frase.</li>
          <li>Escribe los subtítulos en grupos de 2 o 3 palabras, grandes, blancos con borde negro y en la mitad baja de la pantalla.</li>
          <li>Pon el titular del gancho arriba en la escena 1 y la oferta abajo en la última.</li>
        </ol>
        {voiceUrls.length > 0 && (
          <p className="mt-3 flex flex-wrap gap-3">
            {voiceUrls.map((u, i) => <a key={u} href={u} target="_blank" rel="noreferrer" className="font-medium text-brand hover:underline">Voz {i + 1}</a>)}
          </p>
        )}
      </details>
    </div>
  );
}
