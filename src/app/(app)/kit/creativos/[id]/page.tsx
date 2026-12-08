import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clapperboard, ImageIcon, Lightbulb, Megaphone, Target, Trash2 } from "lucide-react";
import { requireKit } from "@/lib/auth";
import { GOOGLE_TOOLS, progressOf, type CreativesResult } from "@/lib/creatives";
import { ConfirmButton } from "@/components/ConfirmButton";
import { PageHeader } from "@/components/PageHeader";
import { deleteCreatives } from "../actions";
import { CopyAndOpen, CopyText, DoneToggle } from "./TaskCard";
import { Waiting } from "./Waiting";

function Section({ n, icon: Icon, title, hint, children }: { n: number; icon: typeof Target; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
          <Icon className="size-5" />
        </span>
        <div>
          <h2 className="text-lg font-bold">
            <span className="text-zinc-400">{n}.</span> {title}
          </h2>
          {hint && <p className="text-sm text-zinc-500">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

export default async function CreativesDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireKit();
  await supabase.rpc("ai_creatives_housekeeping");
  const { data: row } = await supabase.from("ai_creatives").select("*").eq("id", id).maybeSingle();
  if (!row) notFound();

  const back = (
    <Link href="/kit/creativos" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
      <ArrowLeft className="size-4" /> Mis creativos
    </Link>
  );
  const remove = (
    <form action={deleteCreatives}>
      <input type="hidden" name="id" value={row.id} />
      <ConfirmButton message="¿Borrar este paquete de creativos?" className="btn-secondary btn-sm">
        <Trash2 className="size-3.5" /> Borrar
      </ConfirmButton>
    </form>
  );

  if (row.status === "procesando") {
    return (
      <>
        {back}
        <PageHeader title={row.product} description={row.country} />
        <Waiting since={row.created_at} />
      </>
    );
  }

  const r = row.result as CreativesResult | null;
  if (row.status === "error" || !r?.imagenes) {
    return (
      <>
        {back}
        <PageHeader title={row.product}>{remove}</PageHeader>
        <div className="card border-l-4 border-l-red-400 p-5">
          <p className="font-semibold">No se pudieron crear tus creativos</p>
          <p className="mt-1 text-sm text-zinc-600">{row.error || "Algo falló. Vuelve a intentarlo."}</p>
          <Link href="/kit/creativos" className="btn btn-primary mt-4">Intentar de nuevo</Link>
        </div>
      </>
    );
  }

  const done = (row.done ?? {}) as Record<string, boolean>;
  const progress = progressOf(r, done);
  const v = r.video;

  return (
    <>
      {back}
      <div className="card mb-6 overflow-hidden">
        <div className="bg-gradient-to-br from-brand/15 via-brand/5 to-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-wide text-brand uppercase">Paquete de creativos</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight">{row.product}</h1>
              <p className="mt-1 max-w-2xl text-sm text-zinc-600">{r.resumen}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {row.landing_id && (
                <Link href={`/kit/landing/${row.landing_id}`} className="btn btn-secondary btn-sm">Ver mi landing</Link>
              )}
              {remove}
            </div>
          </div>
          <div className="mt-5 flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/80 ring-1 ring-zinc-200">
              <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${progress.pct}%` }} />
            </div>
            <span className="text-sm font-semibold tabular-nums">
              {progress.done}/{progress.total} listos
            </span>
          </div>
        </div>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <div className="space-y-10">
          <Section n={1} icon={Target} title="Tus 3 ángulos de venta" hint="Cada ángulo es una forma distinta de vender el mismo producto. Prueba los 3 y deja el que mejor funcione.">
            <div className="grid gap-3 md:grid-cols-3">
              {r.angulos.map((a, i) => (
                <article key={i} className="card flex flex-col p-4">
                  <p className="text-xs font-semibold text-brand">Ángulo {i + 1}</p>
                  <h3 className="mt-0.5 font-bold">{a.nombre}</h3>
                  <p className="mt-2 text-sm text-zinc-600"><strong className="text-zinc-800">Para:</strong> {a.para_quien}</p>
                  <p className="mt-1 text-sm text-zinc-600"><strong className="text-zinc-800">Toca:</strong> {a.dolor_o_deseo}</p>
                  <p className="mt-1 text-sm text-zinc-600"><strong className="text-zinc-800">Promete:</strong> {a.promesa}</p>
                  <p className="mt-3 text-xs font-semibold text-zinc-500">GANCHOS (PRIMEROS 3 SEGUNDOS)</p>
                  <ul className="mt-1 flex-1 space-y-1.5 text-sm">
                    {a.ganchos.map((g, j) => (
                      <li key={j} className="rounded-lg bg-zinc-50 px-2.5 py-1.5">“{g}”</li>
                    ))}
                  </ul>
                  <div className="mt-3">
                    <CopyText text={a.ganchos.join("\n")} label="Copiar ganchos" />
                  </div>
                </article>
              ))}
            </div>
          </Section>

          <Section
            n={2}
            icon={ImageIcon}
            title="Imágenes para tus anuncios"
            hint="Pulsa «Copiar y abrir Gemini», sube la foto de tu producto en Gemini, pega el prompt (Ctrl+V) y envía. Usa tus créditos gratis de Google."
          >
            <div className="grid gap-3 md:grid-cols-2">
              {r.imagenes.map((img, i) => {
                const key = `img-${i}`;
                return (
                  <article key={key} className={`card flex flex-col p-4 ${done[key] ? "ring-2 ring-emerald-200" : ""}`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="chip bg-zinc-900 text-white">Imagen {i + 1}</span>
                      <span className="chip bg-zinc-100 text-zinc-700">{img.tipo}</span>
                    </div>
                    <h3 className="mt-2 font-bold">{img.titulo}</h3>
                    <p className="text-xs text-zinc-500">Ángulo: {img.angulo}</p>
                    <p className="mt-2 rounded-lg border border-dashed border-zinc-300 px-3 py-2 text-center text-sm font-semibold">“{img.texto_en_imagen}”</p>
                    <details className="mt-2 text-sm">
                      <summary className="cursor-pointer font-medium text-zinc-600">Ver prompt</summary>
                      <p className="mt-1 rounded-lg bg-zinc-50 p-2.5 text-[13px] whitespace-pre-wrap text-zinc-800">{img.prompt}</p>
                    </details>
                    <p className="mt-2 flex-1 text-xs text-zinc-500">💡 {img.consejo}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <CopyAndOpen text={img.prompt} url={GOOGLE_TOOLS.gemini.url} label={GOOGLE_TOOLS.gemini.label} />
                      <DoneToggle id={row.id} task={key} done={Boolean(done[key])} />
                    </div>
                  </article>
                );
              })}
            </div>
          </Section>

          <Section
            n={3}
            icon={Clapperboard}
            title={`Video: ${v.titulo}`}
            hint={`${v.duracion_segundos ? `${v.duracion_segundos} s · ` : ""}Ángulo: ${v.angulo}. Genera cada escena en Flow (clips de 8 s) y únelas en CapCut con subtítulos.`}
          >
            {v.personaje && (
              <div className="card flex flex-wrap items-start justify-between gap-2 border-brand/20 bg-brand/5 p-4 text-sm">
                <p className="min-w-0 flex-1"><strong>Personaje (igual en todas las escenas):</strong> {v.personaje}</p>
                <CopyText text={v.personaje} />
              </div>
            )}
            <div className="space-y-3">
              {v.escenas.map((s, i) => {
                const key = `esc-${i}`;
                return (
                  <article key={key} className={`card p-4 ${done[key] ? "ring-2 ring-emerald-200" : ""}`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="chip bg-zinc-900 text-white">Escena {s.numero}</span>
                      <span className="chip bg-zinc-100 text-zinc-700">{s.segundos}</span>
                    </div>
                    <p className="mt-2 text-sm text-zinc-700"><strong>Se ve:</strong> {s.que_se_ve}</p>
                    <p className="mt-1 text-sm text-zinc-700"><strong>Voz:</strong> “{s.voz}”</p>
                    {s.texto_pantalla && <p className="mt-1 text-sm text-zinc-700"><strong>Texto en pantalla:</strong> {s.texto_pantalla}</p>}
                    <details className="mt-2 text-sm">
                      <summary className="cursor-pointer font-medium text-zinc-600">Ver prompt para Flow</summary>
                      <p className="mt-1 rounded-lg bg-zinc-50 p-2.5 text-[13px] whitespace-pre-wrap text-zinc-800">{s.prompt_video}</p>
                    </details>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <CopyAndOpen text={s.prompt_video} url={GOOGLE_TOOLS.flow.url} label={GOOGLE_TOOLS.flow.label} />
                      <DoneToggle id={row.id} task={key} done={Boolean(done[key])} />
                    </div>
                  </article>
                );
              })}
            </div>
          </Section>

          <Section n={4} icon={Megaphone} title="Textos del anuncio" hint="Uno por ángulo. Cópialos en el Administrador de anuncios de Meta o en TikTok.">
            <div className="space-y-3">
              {r.textos.map((t, i) => {
                const key = `txt-${i}`;
                const full = `${t.texto_principal}\n\nTítulo: ${t.titulo}\nDescripción: ${t.descripcion}`;
                return (
                  <article key={key} className={`card p-4 ${done[key] ? "ring-2 ring-emerald-200" : ""}`}>
                    <p className="text-xs font-semibold text-brand">{t.angulo}</p>
                    <p className="mt-1 text-sm whitespace-pre-wrap text-zinc-800">{t.texto_principal}</p>
                    <p className="mt-2 text-sm"><strong>Título:</strong> {t.titulo} · <strong>Descripción:</strong> {t.descripcion}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <CopyText text={full} label="Copiar texto" />
                      <DoneToggle id={row.id} task={key} done={Boolean(done[key])} />
                    </div>
                  </article>
                );
              })}
            </div>
          </Section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-32">
          <section className="card p-5">
            <h2 className="font-semibold">Cómo hacerlo gratis con Google</h2>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-zinc-700">
              <li>Entra con tu cuenta de Google en <strong>Gemini</strong> (imágenes) o <strong>Flow</strong> (video).</li>
              <li>Sube la foto de tu producto con fondo limpio.</li>
              <li>Pulsa «Copiar y abrir» aquí y pega el prompt con Ctrl+V (en el celular, mantén presionado y «Pegar»).</li>
              <li>Si no te gusta, pide un cambio en el mismo chat: «más luz», «sin texto», «otra persona».</li>
              <li>Vuelve y marca «Ya lo hice».</li>
            </ol>
            <p className="hint mt-3">Google da créditos gratis que se renuevan; la cantidad depende de tu cuenta y tu país. Si se te acaban, sigue al otro día.</p>
          </section>
          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-semibold"><Lightbulb className="size-4 text-amber-500" /> Cómo probarlos</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-zinc-700">
              {r.plan_prueba.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
            <Link href="/kit/campanas" className="btn btn-secondary btn-sm mt-4 w-full">Analizar mis campañas después</Link>
          </section>
          <p className="text-xs text-zinc-500">
            Las personas creadas con IA son modelos: no las muestres como clientes reales y marca el contenido como hecho con IA cuando la plataforma lo pida.
          </p>
        </aside>
      </div>
    </>
  );
}
