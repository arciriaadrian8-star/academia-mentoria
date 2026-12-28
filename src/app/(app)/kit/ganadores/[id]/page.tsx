import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, BadgeCheck, BarChart3, Clapperboard, ExternalLink, LayoutTemplate, ListChecks, Megaphone, Package, Target, Users } from "lucide-react";
import { requireKit } from "@/lib/auth";
import { compactNumber, formatMoney, markup, salePrice, shortDate, TRENDS, type WinningDrop, type WinningProduct } from "@/lib/winning";
import { cn } from "@/lib/utils";
import { Stat } from "@/components/kit/KitUI";
import { CopyButton } from "@/components/CopyButton";
import { CalcButton } from "../ProductActions";
import { AdsGallery } from "../AdsGallery";
import { SalesChart } from "../SalesChart";

export default async function WinningProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireKit();
  const { data } = await supabase.from("winning_products").select("*, winning_drops(*)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const p = data as WinningProduct & { winning_drops: WinningDrop };
  const drop = p.winning_drops;
  const country = p.country ?? drop?.country ?? "Colombia";
  const s = p.strategy;
  const price = salePrice(p);
  const mk = markup(p);
  const trend = TRENDS.find((t) => t.id === p.trend);
  const q = encodeURIComponent(p.name);

  return (
    <>
      <Link href={`/kit/ganadores${drop?.id ? `?semana=${drop.id}` : ""}`} className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="size-4" /> {drop?.title ?? "Productos ganadores"}
      </Link>

      <section className="card mb-6 overflow-hidden">
        <div className="grid gap-0 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
          <div className="relative aspect-square bg-zinc-100 md:aspect-auto">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.image_url ? <img src={p.image_url} alt={p.name} className="size-full object-cover" /> : <Package className="absolute inset-0 m-auto size-12 text-zinc-300" />}
          </div>
          <div className="bg-gradient-to-br from-brand/10 via-white to-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {p.category && <span className="chip bg-zinc-100 text-zinc-700">{p.category}</span>}
              <span className="chip bg-zinc-100 text-zinc-700">{country}</span>
              {trend && <span className={cn("chip", trend.chip)}>{trend.label}</span>}
              {typeof s?.puntaje === "number" && <span className="chip bg-brand text-white">Puntaje {s.puntaje}/100</span>}
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{p.name}</h1>
            {s?.justificacion_puntaje && <p className="mt-1 text-sm text-zinc-600">{s.justificacion_puntaje}</p>}

            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/kit/landing?producto=${q}`} className="btn btn-primary">
                <LayoutTemplate className="size-4" /> Crear landing
              </Link>
              <Link href={`/kit/creativos?producto=${q}`} className="btn btn-primary">
                <Megaphone className="size-4" /> Crear creativos
              </Link>
              <Link href={`/kit/video-producto?producto=${q}`} className="btn btn-secondary">
                <Clapperboard className="size-4" /> Crear video
              </Link>
              <CalcButton price={price} cost={p.supplier_cost ? Number(p.supplier_cost) : null} />
              {p.supplier_url && (
                <a href={p.supplier_url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
                  <ExternalLink className="size-4" /> Ver proveedor
                </a>
              )}
              {p.reference_url && (
                <a href={p.reference_url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
                  <Clapperboard className="size-4" /> {p.source === "dropkiller" ? "Ver en DropKiller" : "Anuncio de referencia"}
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Costo proveedor" value={formatMoney(p.supplier_cost, country)} />
        <Stat label="Precio de venta" value={formatMoney(price, country)} note={p.compare_price ? `Tachado: ${formatMoney(p.compare_price, country)}` : undefined} />
        <Stat label="Precio ÷ costo" value={mk ? `${mk.toFixed(1)}x` : "—"} tone={mk ? (mk >= 3 ? "good" : "warn") : undefined} note="En contra entrega busca 3x o más" />
        <Stat label="Ventas 7 días" value={p.units_sold ? p.units_sold.toLocaleString("es") : p.est_sales || "—"} tone={p.units_sold ? "good" : undefined} note={p.trend ? `Tendencia: ${trend?.label.toLowerCase()}` : undefined} />
      </div>

      {(p.sold_30d || p.revenue || p.total_sold) ? (
        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Ventas 30 días" value={p.sold_30d ? p.sold_30d.toLocaleString("es") : "—"} />
          <Stat label="Facturación 7 días" value={p.revenue ? formatMoney(p.revenue, country) : "—"} note={p.billing_30d ? `30 días: ${formatMoney(p.billing_30d, country)}` : undefined} />
          <Stat label="Vendidas desde que salió" value={p.total_sold ? compactNumber(p.total_sold) : "—"} note={p.first_seen ? `En Dropi desde el ${shortDate(p.first_seen)} ${p.first_seen.slice(0, 4)}` : undefined} />
          <Stat label="Stock del proveedor" value={p.stock ? p.stock.toLocaleString("es") : "—"} tone={p.stock != null && p.stock < 300 ? "warn" : undefined} note={p.stock != null && p.stock < 300 ? "Poco stock: confirma antes de pautar" : undefined} />
        </div>
      ) : null}

      {(p.sales_history?.length ?? 0) > 1 && (
        <section className="card mb-6 p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-bold">
              <BarChart3 className="size-5 text-brand" /> Ventas por día
            </h2>
            <span className="chip bg-zinc-900 text-white">Datos: DropKiller</span>
          </div>
          <SalesChart data={p.sales_history!} />
        </section>
      )}

      {(p.dropi_id || p.provider_name) && (
        <section className="card mb-6 flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Proveedor en Dropi</p>
            <p className="mt-0.5 flex items-center gap-1.5 font-semibold">
              {p.provider_name ?? "—"}
              {p.provider_verified && (
                <span className="chip bg-sky-50 text-sky-700"><BadgeCheck className="size-3.5" /> Verificado</span>
              )}
            </p>
          </div>
          {p.dropi_id && (
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-zinc-100 px-3 py-1.5 font-mono text-sm font-bold">ID {p.dropi_id}</span>
              <CopyButton text={p.dropi_id} label="Copiar ID" />
              {p.supplier_url && (
                <a href={p.supplier_url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                  <ExternalLink className="size-4" /> Abrir en Dropi
                </a>
              )}
            </div>
          )}
        </section>
      )}

      {(p.source === "dropkiller" || (p.winning_ads?.length ?? 0) > 0) && <AdsGallery ads={p.winning_ads ?? []} competitors={p.active_ads} name={p.name} country={country} />}

      {p.mentor_notes && (
        <section className="card mb-6 border-l-4 border-l-brand p-5">
          <p className="text-xs font-semibold tracking-wide text-brand uppercase">Nota de tu mentor</p>
          <p className="mt-1 text-sm whitespace-pre-wrap text-zinc-800">{p.mentor_notes}</p>
        </section>
      )}

      {!s ? (
        <div className="card p-5 text-sm text-zinc-600">La estrategia de este producto se está preparando.</div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <div className="space-y-4">
            <section className="card p-5">
              <h2 className="flex items-center gap-2 font-bold"><Target className="size-5 text-brand" /> Por qué funciona</h2>
              <p className="mt-2 text-sm text-zinc-700">{s.por_que_funciona}</p>
              <p className="mt-3 flex items-start gap-2 text-sm text-zinc-700"><Users className="mt-0.5 size-4 shrink-0 text-zinc-400" /> {s.publico}</p>
            </section>
            <section className="card p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold">3 ángulos para tus anuncios</h2>
                <CopyButton text={s.angulos.map((a) => `${a.nombre}: ${a.gancho} — ${a.promesa}`).join("\n")} label="Copiar" />
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-3">
                {s.angulos.map((a, i) => (
                  <div key={i} className="rounded-xl bg-zinc-50 p-3">
                    <p className="text-xs font-semibold text-brand">Ángulo {i + 1}</p>
                    <p className="font-semibold">{a.nombre}</p>
                    <p className="mt-1 text-sm text-zinc-700">“{a.gancho}”</p>
                    <p className="mt-1 text-xs text-zinc-500">{a.promesa}</p>
                  </div>
                ))}
              </div>
            </section>
            <section className="card p-5">
              <h2 className="font-bold">Oferta, precio y margen</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                  <p className="text-xs font-medium text-zinc-500">Oferta sugerida</p>
                  <p className="mt-0.5 text-sm font-semibold text-zinc-900">{s.oferta_sugerida}</p>
                </div>
                <Stat label="Precio sugerido" value={formatMoney(s.precio_sugerido, country)} tone="good" />
              </div>
              <p className="mt-3 text-sm text-zinc-700">{s.margen}</p>
            </section>
            <section className="card p-5">
              <h2 className="flex items-center gap-2 font-bold"><Megaphone className="size-5 text-brand" /> Creativos que recomendamos</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-700">
                {s.creativos_recomendados.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
              <Link href={`/kit/creativos?producto=${q}`} className="btn btn-secondary btn-sm mt-3">Crear estos creativos en el Estudio</Link>
            </section>
          </div>
          <aside className="space-y-4 lg:sticky lg:top-32">
            <section className="card p-5">
              <h2 className="flex items-center gap-2 font-semibold"><AlertTriangle className="size-4 text-amber-500" /> Riesgos</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-zinc-700">
                {s.riesgos.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </section>
            <section className="card p-5">
              <h2 className="flex items-center gap-2 font-semibold"><ListChecks className="size-4 text-brand" /> Antes de invertir</h2>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-zinc-700">
                {s.checklist_validacion.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ol>
              <Link href="/kit/producto" className="btn btn-secondary btn-sm mt-3 w-full">Pasarlo por el evaluador</Link>
            </section>
          </aside>
        </div>
      )}
    </>
  );
}
