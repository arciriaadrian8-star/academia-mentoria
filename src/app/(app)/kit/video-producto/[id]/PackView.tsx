import { Clapperboard, Megaphone, Scissors, Search } from "lucide-react";
import { GOOGLE_TOOLS } from "@/lib/creatives";
import { adMedia } from "@/lib/winning";
import type { VideoPackResult } from "@/lib/videoPacks";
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

export function PackView({ id, result: r, voice, voiceUrls, voiceCount }: { id: string; result: VideoPackResult; voice: string | null; voiceUrls: string[]; voiceCount: number }) {
  const inv = r.investigacion;
  return (
    <div className="space-y-10">
      <Section n={1} icon={Search} title="Lo que está funcionando" hint={sources(r.fuentes)}>
        <div className="card space-y-3 p-5 text-sm text-zinc-700">
          <p>{inv.resumen}</p>
          <p><strong>Cómo abren:</strong> {inv.gancho}</p>
          <p><strong>Cómo lo cuentan:</strong> {inv.estructura}</p>
          <p><strong>Tu ángulo:</strong> {inv.angulo}</p>
          <div>
            <strong>Dudas que tu video debe resolver:</strong>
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

      <Section n={2} icon={Clapperboard} title="Crea tus 5 clips en Google Flow" hint="Cada escena tiene dos pasos: primero la imagen y después el video de esa imagen.">
        <ol className="card list-decimal space-y-1.5 p-5 pl-9 text-sm text-zinc-700">
          <li>Entra a Flow con tu cuenta de Google y crea un proyecto en vertical (9:16).</li>
          <li>Sube la foto real de tu producto, con fondo limpio y buena luz. No uses collages.</li>
          <li><strong>Imagen:</strong> elige crear imagen, adjunta tu foto, pega el prompt y quédate con la que muestre bien el producto.</li>
          <li><strong>Video:</strong> usa esa imagen como primer fotograma, elige Veo Lite y pega el prompt de video. Cada clip de 8 segundos gasta 10 de tus 50 créditos gratis del día.</li>
          <li>Mira cada clip completo antes de descargarlo: a veces el producto cambia a la mitad y solo sirve un tramo.</li>
        </ol>
        <div className="grid gap-3 lg:grid-cols-2">
          {r.escenas.map((s, i) => (
            <article key={i} className="card flex flex-col p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="chip bg-zinc-900 text-white">Escena {i + 1}</span>
                <span className="chip bg-zinc-100 text-zinc-700">{s.funcion}</span>
              </div>
              <p className="mt-2 text-sm text-zinc-700"><strong>Se ve:</strong> {s.que_se_ve}</p>
              <p className="mt-1 text-sm text-zinc-700"><strong>Voz:</strong> “{s.voz}”</p>
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer font-medium text-zinc-600">Ver los dos prompts</summary>
                <p className="mt-1 rounded-lg bg-zinc-50 p-2.5 text-[13px] whitespace-pre-wrap"><strong>Imagen:</strong> {s.prompt_imagen}</p>
                <p className="mt-1 rounded-lg bg-zinc-50 p-2.5 text-[13px] whitespace-pre-wrap"><strong>Video:</strong> {s.prompt_video}</p>
              </details>
              <p className="mt-2 flex-1 text-xs text-zinc-500">Revisa: {s.revisar}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <CopyAndOpen text={s.prompt_imagen} url={GOOGLE_TOOLS.flow.url} label="Crear la imagen en Flow" />
                <CopyText text={s.prompt_video} label="Copiar prompt de video" />
              </div>
            </article>
          ))}
        </div>
      </Section>

      <Section n={3} icon={Scissors} title="Arma tu video aquí" hint="Sube los clips y MakeDrop hace los cortes al ritmo de la voz, pone los subtítulos y te lo descarga. Tus archivos no salen de tu equipo.">
        <VideoEditor id={id} name={r.titulo} scenes={r.escenas} voice={voice} voiceUrls={voiceUrls} voiceCount={voiceCount} />
      </Section>

      <Section n={4} icon={Megaphone} title="Publica y prueba" hint="Cambia solo el gancho para probar versiones del mismo video.">
        <div className="grid gap-3 md:grid-cols-2">
          <article className="card p-4">
            <p className="text-sm whitespace-pre-wrap text-zinc-800">{r.texto_anuncio}</p>
            <p className="mt-2 text-sm"><strong>Título:</strong> {r.titulo_anuncio}</p>
            <div className="mt-3"><CopyText text={`${r.texto_anuncio}\n\nTítulo: ${r.titulo_anuncio}`} label="Copiar texto del anuncio" /></div>
          </article>
          <article className="card p-4">
            <p className="font-semibold">Otros ganchos para probar</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {r.ganchos_alternativos.map((g, i) => <li key={i} className="rounded-lg bg-zinc-50 px-2.5 py-1.5">“{g}”</li>)}
            </ul>
          </article>
        </div>
        <p className="text-xs text-zinc-500">Las personas creadas con IA son modelos: no las presentes como clientes reales y marca el contenido como hecho con IA cuando la plataforma lo pida.</p>
      </Section>
    </div>
  );
}
