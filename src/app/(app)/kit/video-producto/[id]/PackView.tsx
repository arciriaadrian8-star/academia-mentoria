"use client";

import { useState } from "react";
import { Clapperboard, FileText, Megaphone, Scissors, Search } from "lucide-react";
import { GOOGLE_TOOLS } from "@/lib/creatives";
import { adMedia } from "@/lib/winning";
import type { VideoPackResult } from "@/lib/videoPacks";
import { cn } from "@/lib/utils";
import { CopyAndOpen, CopyText } from "../../creativos/[id]/TaskCard";
import { VideoEditor } from "./VideoEditor";

function Section({ n, icon: Icon, title, hint, children }: { n: number; icon: typeof Search; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
          <Icon className="size-5" />
        </span>
        <div>
          <h2 className="text-lg font-bold"><span className="text-zinc-400">{n}.</span> {title}</h2>
          {hint && <p className="text-sm text-zinc-500">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Dice con qué se hizo la investigación, sin adornarlo. */
function sources(f: VideoPackResult["fuentes"]) {
  const parts = [
    f.anuncios.length && `${plural(f.anuncios.length, "anuncio parecido", "anuncios parecidos")} de la biblioteca`,
    f.videos_vistos && `${plural(f.videos_vistos, "video visto", "videos vistos")} por la IA`,
    f.web && "búsqueda en internet",
  ].filter(Boolean);
  return parts.length ? `Basado en: ${parts.join(" · ")}.` : "No encontramos anuncios parecidos a tu producto: esto es una propuesta general de la IA, pruébala con poco presupuesto.";
}

export function PackView({ product, result: r }: { product: string; result: VideoPackResult }) {
  const [current, setCurrent] = useState(0);
  const g = r.guiones[current];
  const inv = r.investigacion;
  return (
    <div className="space-y-10">
      <Section n={1} icon={Search} title="Lo que está funcionando" hint={sources(r.fuentes)}>
        <div className="card space-y-3 p-5 text-sm text-zinc-700">
          <p>{inv.resumen}</p>
          <p><strong>Cómo abren:</strong> {inv.gancho}</p>
          <p><strong>Cómo lo cuentan:</strong> {inv.estructura}</p>
          <div>
            <strong>Dudas que frenan la compra:</strong>
            <ul className="mt-1 list-disc pl-5">{inv.objeciones.map((o, i) => <li key={i}>{o}</li>)}</ul>
          </div>
        </div>
        {r.fuentes.anuncios.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {r.fuentes.anuncios.map((a, i) => {
              const image = adMedia(a.imagen);
              const body = (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {image && <img src={image} alt="" loading="lazy" className="aspect-square w-full rounded-lg bg-zinc-100 object-cover" />}
                  <p className="mt-2 line-clamp-2 text-xs font-medium">{a.titulo}</p>
                  <p className="text-xs text-zinc-500">{plural(a.dias, "día", "días")} al aire{a.video ? " · ver video" : ""}</p>
                </>
              );
              const video = adMedia(a.video);
              return video ? (
                <a key={i} href={video} target="_blank" rel="noreferrer" className="card block p-2 hover:shadow-md">{body}</a>
              ) : (
                <div key={i} className="card p-2">{body}</div>
              );
            })}
          </div>
        )}
      </Section>

      <Section n={2} icon={FileText} title="Elige tu guion" hint="Son 3 ideas distintas para el mismo producto. Pruébalas todas: la gente decide cuál vende.">
        <div className="grid gap-3 md:grid-cols-3">
          {r.guiones.map((s, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={i === current}
              onClick={() => setCurrent(i)}
              className={cn("card p-4 text-left transition hover:shadow-md", i === current && "ring-2 ring-brand")}
            >
              <span className={cn("chip", i === current ? "bg-brand text-white" : "bg-zinc-100 text-zinc-700")}>Guion {i + 1}</span>
              <p className="mt-2 font-semibold">{s.nombre}</p>
              <p className="mt-1 text-sm text-zinc-700">“{s.escenas[0].voz}”</p>
              <p className="mt-2 text-xs text-zinc-500">{s.por_que}</p>
              <p className="mt-1 text-xs text-zinc-500"><strong>Sale de:</strong> {s.basado_en}</p>
            </button>
          ))}
        </div>
        {r.por_confirmar.length > 0 && (
          <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            <strong>Confirma con tu proveedor antes de pautar:</strong> {r.por_confirmar.join(" · ")}
          </div>
        )}
        <div className="grid gap-3 lg:grid-cols-2">
          {g.escenas.map((s, i) => (
            <article key={`${current}-${i}`} className="card flex flex-col p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="chip bg-zinc-900 text-white">Escena {i + 1}</span>
                <span className="chip bg-zinc-100 text-zinc-700">{s.funcion}</span>
              </div>
              <dl className="mt-2 flex-1 space-y-1 text-sm text-zinc-700">
                <div><dt className="inline font-semibold">Voz: </dt><dd className="inline">“{s.voz}”</dd></div>
                <div><dt className="inline font-semibold">Se ve: </dt><dd className="inline">{s.que_se_ve}</dd></div>
                <div><dt className="inline font-semibold">Cámara: </dt><dd className="inline">{s.camara}</dd></div>
                <div><dt className="inline font-semibold">Texto en pantalla: </dt><dd className="inline">{s.texto_pantalla}</dd></div>
                <div className="text-xs text-zinc-500"><dt className="inline font-semibold">Vigila: </dt><dd className="inline">{s.revisar}</dd></div>
              </dl>
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer font-medium text-zinc-600">Repetir solo esta escena</summary>
                <p className="mt-1 text-xs text-zinc-500">Si una escena te quedó mal, usa estos dos mensajes sueltos.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <CopyText text={s.prompt_imagen} label="Copiar imagen" />
                  <CopyText text={s.prompt_video} label="Copiar video" />
                </div>
              </details>
            </article>
          ))}
        </div>
      </Section>

      <Section n={3} icon={Clapperboard} title="Créalo en Google Flow con un solo mensaje" hint={`Vas a crear el guion ${current + 1}: ${g.nombre}.`}>
        <div className="card space-y-4 p-5">
          <CopyAndOpen text={g.flow} url={GOOGLE_TOOLS.flow.url} label="Abrir Google Flow" />
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-zinc-700">
            <li>Entra con tu cuenta de Google y crea un proyecto nuevo.</li>
            <li>En el chat de la derecha toca <strong>+</strong>, sube la foto real de tu producto (fondo limpio, sin collages) y pega el mensaje.</li>
            <li>Flow crea las 5 imágenes. Si alguna no te gusta, pídele que la repita.</li>
            <li>Escribe <strong>anima</strong> y acepta: las convierte en 5 clips. Son los 50 créditos gratis de un día.</li>
            <li>Descarga los 5 clips y vuelve aquí.</li>
          </ol>
          <details className="text-sm">
            <summary className="cursor-pointer font-medium text-zinc-600">Ver el mensaje completo</summary>
            <p className="mt-2 max-h-80 overflow-y-auto rounded-lg bg-zinc-50 p-3 text-[13px] whitespace-pre-wrap">{g.flow}</p>
          </details>
        </div>
      </Section>

      <Section n={4} icon={Scissors} title="Edítalo aquí, gratis y sin límite" hint="Sube los clips y MakeDrop pone la voz, los cortes y los subtítulos. Todo pasa en tu equipo: tus archivos no se suben a internet.">
        <VideoEditor key={current} name={`${product} ${g.nombre}`} scenes={g.escenas} />
      </Section>

      <Section n={5} icon={Megaphone} title="Publica y prueba">
        <article className="card p-4">
          <p className="text-sm whitespace-pre-wrap text-zinc-800">{g.texto_anuncio}</p>
          <p className="mt-2 text-sm"><strong>Título:</strong> {g.titulo_anuncio}</p>
          <div className="mt-3"><CopyText text={`${g.texto_anuncio}\n\nTítulo: ${g.titulo_anuncio}`} label="Copiar texto del anuncio" /></div>
        </article>
        <p className="text-xs text-zinc-500">Las personas y la voz están hechas con IA: no las presentes como clientes reales y marca el contenido como hecho con IA cuando la plataforma lo pida.</p>
      </Section>
    </div>
  );
}
