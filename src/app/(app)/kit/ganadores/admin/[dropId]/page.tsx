import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, ClipboardPaste, Clock, Eye, EyeOff, Package, Plus, Trash2 } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { COUNTRIES } from "@/lib/kit";
import { formatMoney, isStale, markup, type WinningDrop, type WinningProduct } from "@/lib/winning";
import { ConfirmButton } from "@/components/ConfirmButton";
import { PageHeader } from "@/components/PageHeader";
import { SubmitButton } from "@/components/SubmitButton";
import { bulkAdd, deleteDrop, deleteProduct, setPublished, updateDrop } from "../actions";
import { RefreshWhile, StrategyButton } from "../AdminClient";
import { ProductForm } from "./ProductForm";

export default async function WinningDropAdmin({ params }: { params: Promise<{ dropId: string }> }) {
  const { dropId } = await params;
  const { supabase } = await requireStaff();
  const [{ data: drop }, { data: list }] = await Promise.all([
    supabase.from("winning_drops").select("*").eq("id", dropId).maybeSingle(),
    supabase.from("winning_products").select("*").eq("drop_id", dropId).order("position").order("created_at"),
  ]);
  if (!drop) notFound();
  const d = drop as WinningDrop;
  const products = (list ?? []) as WinningProduct[];
  const processing = products.some((p) => p.strategy_status === "procesando" && !isStale(p));
  const ready = products.filter((p) => p.strategy_status === "listo").length;
  const pending = products.length - ready;

  return (
    <>
      <Link href="/kit/ganadores/admin" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="size-4" /> Todas las tandas
      </Link>
      <PageHeader title={d.title} description={`${d.country} · ${products.length} productos · ${ready} con estrategia`}>
        <form action={setPublished}>
          <input type="hidden" name="id" value={d.id} />
          <input type="hidden" name="published" value={d.published ? "0" : "1"} />
          <SubmitButton className={d.published ? "btn-secondary" : "btn-primary"} pendingText="Guardando…">
            {d.published ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            {d.published ? "Despublicar" : "Publicar semana"}
          </SubmitButton>
        </form>
        {d.published && (
          <Link href="/kit/ganadores" className="btn btn-secondary">Ver como alumno</Link>
        )}
      </PageHeader>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="space-y-4">
          <section className="card flex flex-wrap items-center gap-4 p-5">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Estrategias con IA</p>
              <p className="text-sm text-zinc-600">
                {products.length === 0
                  ? "Primero agrega productos."
                  : pending
                    ? `Faltan ${pending} de ${products.length}. La IA escribe ángulos, oferta, precio, margen, riesgos y checklist de cada uno.`
                    : "Todos los productos tienen estrategia. Revísalas y publica."}
              </p>
              <div className="mt-2">
                <RefreshWhile active={processing} />
              </div>
            </div>
            {products.length > 0 && pending > 0 && <StrategyButton dropId={d.id} label="Generar estrategias" />}
          </section>

          {products.length === 0 && (
            <div className="card flex flex-col items-center gap-2 p-10 text-center text-sm text-zinc-500">
              <Package className="size-8 text-zinc-300" />
              Agrega tus productos con el formulario o pégalos todos de una vez.
            </div>
          )}

          {products.map((p) => {
            const stale = isStale(p);
            const status = stale ? "error" : p.strategy_status;
            const mk = markup(p);
            return (
              <article key={p.id} className="card p-4">
                <div className="flex items-start gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.image_url ? <img src={p.image_url} alt="" className="size-16 shrink-0 rounded-xl object-cover" /> : <div className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-zinc-100"><Package className="size-6 text-zinc-300" /></div>}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-zinc-400">#{p.position}</span>
                      <h3 className="truncate font-bold">{p.name}</h3>
                      {status === "listo" && <span className="chip bg-emerald-50 text-emerald-700"><CheckCircle2 className="size-3" /> Estrategia lista · {p.strategy?.puntaje}/100</span>}
                      {status === "procesando" && <span className="chip bg-brand/10 text-brand"><Clock className="size-3" /> Generando…</span>}
                      {status === "error" && <span className="chip bg-red-50 text-red-700"><AlertTriangle className="size-3" /> {stale ? "Se quedó sin respuesta" : p.strategy_error || "Error"}</span>}
                      {status === "none" && <span className="chip bg-zinc-100 text-zinc-600">Sin estrategia</span>}
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Costo {formatMoney(p.supplier_cost, p.country ?? d.country)} · Venta {formatMoney(p.suggested_price, p.country ?? d.country)}
                      {mk ? ` · ${mk.toFixed(1)}x` : ""}
                      {p.category ? ` · ${p.category}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {(status === "listo" || status === "error") && <StrategyButton dropId={d.id} productId={p.id} label={status === "listo" ? "Rehacer" : "Reintentar"} small />}
                    <form action={deleteProduct}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="drop_id" value={d.id} />
                      <ConfirmButton message={`¿Quitar «${p.name}» de la tanda?`} className="btn-secondary btn-sm" aria-label="Quitar producto">
                        <Trash2 className="size-3.5" />
                      </ConfirmButton>
                    </form>
                  </div>
                </div>
                {p.strategy && status === "listo" && (
                  <details className="mt-3 rounded-xl bg-zinc-50 p-3 text-sm">
                    <summary className="cursor-pointer font-medium text-zinc-700">Ver estrategia</summary>
                    <div className="mt-2 space-y-2 text-zinc-700">
                      <p><strong>Por qué funciona:</strong> {p.strategy.por_que_funciona}</p>
                      <p><strong>Público:</strong> {p.strategy.publico}</p>
                      <p><strong>Oferta:</strong> {p.strategy.oferta_sugerida} · <strong>Precio sugerido:</strong> {formatMoney(p.strategy.precio_sugerido, p.country ?? d.country)}</p>
                      <p><strong>Margen:</strong> {p.strategy.margen}</p>
                      <ul className="list-disc pl-5">
                        {p.strategy.angulos.map((a, i) => (
                          <li key={i}><strong>{a.nombre}:</strong> “{a.gancho}”</li>
                        ))}
                      </ul>
                    </div>
                  </details>
                )}
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm font-semibold text-brand">Editar datos</summary>
                  <div className="mt-3 border-t border-zinc-100 pt-3">
                    <ProductForm dropId={d.id} product={p} submitLabel="Guardar cambios" />
                  </div>
                </details>
              </article>
            );
          })}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-32">
          <details className="card p-5" open={products.length === 0}>
            <summary className="flex cursor-pointer items-center gap-2 font-semibold"><Plus className="size-4 text-brand" /> Agregar un producto</summary>
            <div className="mt-3">
              <ProductForm dropId={d.id} submitLabel="Agregar producto" />
            </div>
          </details>

          <form action={bulkAdd} className="card space-y-3 p-5">
            <p className="flex items-center gap-2 font-semibold"><ClipboardPaste className="size-4 text-brand" /> Importar desde DropKiller o Dropi</p>
            <input type="hidden" name="drop_id" value={d.id} />
            <select name="source" className="input" defaultValue="dropkiller">
              <option value="dropkiller">DropKiller</option>
              <option value="dropi">Dropi</option>
              <option value="hoja">Excel / Google Sheets</option>
              <option value="manual">Mi propia lista</option>
            </select>
            <textarea
              name="lines"
              rows={7}
              className="input font-mono text-xs"
              placeholder={"Pega aquí la tabla con sus encabezados, por ejemplo:\nProducto\tImagen\tPrecio proveedor\tPrecio venta\tVentas\tFacturación\tStock\tLink\nMasajeador de cuello\thttps://…jpg\t32000\t99900\t1245\t124000000\t3200\thttps://…"}
            />
            <p className="hint">
              Copia la tabla de DropKiller (o el CSV que exportes) con los encabezados y pégala. Reconozco solas las columnas de nombre, imagen, costo, precio, ventas, facturación, stock, categoría, anuncios, días, tendencia y links. Sin encabezados: Nombre | costo | precio | url proveedor. Hasta 50 por vez.
            </p>
            <SubmitButton className="btn-secondary btn-sm w-full" pendingText="Importando…">Importar productos</SubmitButton>
          </form>

          <details className="card p-5">
            <summary className="cursor-pointer font-semibold">Datos de la tanda</summary>
            <form action={updateDrop} className="mt-3 space-y-3">
              <input type="hidden" name="id" value={d.id} />
              <div>
                <label className="label">Título</label>
                <input name="title" maxLength={120} defaultValue={d.title} className="input" />
              </div>
              <div>
                <label className="label">País principal</label>
                <select name="country" defaultValue={d.country} className="input">
                  {COUNTRIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Mensaje para tus alumnos</label>
                <textarea name="notes" rows={3} maxLength={2000} defaultValue={d.notes ?? ""} className="input" />
              </div>
              <SubmitButton className="btn-secondary btn-sm" pendingText="Guardando…">Guardar</SubmitButton>
            </form>
            <form action={deleteDrop} className="mt-4 border-t border-zinc-100 pt-3">
              <input type="hidden" name="id" value={d.id} />
              <ConfirmButton message="¿Borrar esta tanda y todos sus productos?" className="btn-danger btn-sm">
                <Trash2 className="size-3.5" /> Borrar tanda
              </ConfirmButton>
            </form>
          </details>

          <p className="text-xs text-zinc-500">
            Usa DropKiller como fuente de investigación, pero publica tu propio análisis y tu selección; no copies su base de datos tal cual (revisa sus términos de uso).
          </p>
        </aside>
      </div>
    </>
  );
}
