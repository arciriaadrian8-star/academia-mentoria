"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDown, BadgeCheck, LayoutGrid, Megaphone, Package, Search, Table2 } from "lucide-react";
import { adMedia, compactNumber, currencyOf, markup, salePrice, type WinningProduct } from "@/lib/winning";
import { cn } from "@/lib/utils";
import { ProductCard } from "./ProductCard";
import { Sparkline } from "./SalesChart";

/** Número corto para la tabla (la moneda va en el encabezado): «41,8 M», «49.900». */
const num = (v: number | null | undefined) => (v == null || !Number.isFinite(Number(v)) ? "—" : Number(v) >= 1e6 ? compactNumber(Number(v)) : Math.round(Number(v)).toLocaleString("es"));

const SORTS = [
  { id: "ventas7", label: "Ventas 7 días", get: (p: WinningProduct) => p.units_sold ?? 0 },
  { id: "ventas30", label: "Ventas 30 días", get: (p: WinningProduct) => p.sold_30d ?? 0 },
  { id: "facturacion", label: "Facturación 7 días", get: (p: WinningProduct) => Number(p.revenue ?? 0) },
  { id: "margen", label: "Precio ÷ costo", get: (p: WinningProduct) => markup(p) ?? 0 },
  { id: "anuncios", label: "Más anuncios", get: (p: WinningProduct) => p.winning_ads?.length ?? 0 },
  { id: "stock", label: "Stock", get: (p: WinningProduct) => p.stock ?? 0 },
  { id: "nuevos", label: "Más nuevos", get: (p: WinningProduct) => (p.first_seen ? new Date(p.first_seen).getTime() : 0) },
  { id: "posicion", label: "Orden del mentor", get: (p: WinningProduct) => -p.position },
] as const;

type SortId = (typeof SORTS)[number]["id"];

/** Vitrina de productos con tabla ordenable (estilo DropKiller) o tarjetas. */
export function ProductTable({ products, dropCountry }: { products: WinningProduct[]; dropCountry: string }) {
  const hasData = products.some((p) => p.units_sold || p.sold_30d);
  const [view, setView] = useState<"tabla" | "tarjetas">(hasData ? "tabla" : "tarjetas");
  const [sort, setSort] = useState<SortId>(hasData ? "ventas7" : "posicion");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");

  const cur = currencyOf(dropCountry).code;
  const categories = useMemo(() => [...new Set(products.map((p) => p.category?.split(" · ")[0]).filter((c): c is string => Boolean(c)))].sort(), [products]);
  const shown = useMemo(() => {
    const get = SORTS.find((s) => s.id === sort)!.get;
    const needle = q.trim().toLowerCase();
    return products
      .filter((p) => (!cat || p.category?.startsWith(cat)) && (!needle || `${p.name} ${p.category} ${p.provider_name} ${p.dropi_id}`.toLowerCase().includes(needle)))
      .sort((a, b) => get(b) - get(a));
  }, [products, sort, q, cat]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="relative min-w-[12rem] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar producto, proveedor o ID de Dropi" className="input w-full pl-9" />
        </label>
        <label className="flex items-center gap-1.5 text-sm text-zinc-600">
          <ArrowDown className="size-4" />
          <select value={sort} onChange={(e) => setSort(e.target.value as SortId)} className="input py-2 pr-8" aria-label="Ordenar por">
            {SORTS.filter((s) => hasData || s.id === "posicion" || s.id === "margen").map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <div className="hidden rounded-xl bg-zinc-100 p-1 md:flex" role="group" aria-label="Vista">
          {(
            [
              ["tabla", Table2, "Tabla"],
              ["tarjetas", LayoutGrid, "Tarjetas"],
            ] as const
          ).map(([id, Icon, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              aria-pressed={view === id}
              className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium", view === id ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-900")}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
      </div>
      {categories.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2 text-sm">
          {["", ...categories].map((c) => (
            <button
              key={c || "todos"}
              type="button"
              onClick={() => setCat(c)}
              className={cn("chip py-1", cat === c ? "bg-brand text-white" : "bg-white text-zinc-700 ring-1 ring-zinc-200 hover:ring-brand/40")}
            >
              {c || "Todas las categorías"}
            </button>
          ))}
        </div>
      )}

      {shown.length === 0 ? (
        <p className="card p-6 text-center text-sm text-zinc-500">No hay productos con ese filtro.</p>
      ) : (
        <>
          <div className={cn("grid gap-4 sm:grid-cols-2 xl:grid-cols-3", view === "tabla" && "md:hidden")}>
            {shown.map((p) => (
              <ProductCard key={p.id} p={p} dropCountry={dropCountry} />
            ))}
          </div>
          {view === "tabla" && (
            <div className="card hidden overflow-x-auto md:block">
              <table className="w-full min-w-[46rem] text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-left text-xs font-semibold tracking-wide text-zinc-500 uppercase">
                  <tr>
                    <th className="px-2.5 py-3">#</th>
                    <th className="px-2.5 py-3">Producto</th>
                    <th className="px-2.5 py-3">Tendencia</th>
                    <th className="px-2.5 py-3 text-right">Ventas</th>
                    <th className="px-2.5 py-3 text-right">Facturación <span className="font-normal normal-case">({cur})</span></th>
                    <th className="px-2.5 py-3 text-right">Precio <span className="font-normal normal-case">({cur})</span></th>
                    <th className="hidden px-2.5 py-3 text-right 2xl:table-cell">Stock</th>
                    <th className="px-2.5 py-3">Anuncios</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {shown.map((p, i) => {
                    const mk = markup(p);
                    const ads = p.winning_ads ?? [];
                    const href = `/kit/ganadores/${p.id}`;
                    return (
                      <tr key={p.id} className="group relative transition hover:bg-brand/5">
                        <td className="px-2.5 py-3 font-bold text-zinc-400 tabular-nums">{i + 1}</td>
                        <td className="px-2.5 py-3">
                          <Link href={href} className="flex max-w-[16rem] items-center gap-3 after:absolute after:inset-0">
                            <span className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-zinc-100">
                              {p.image_url ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={p.image_url} alt="" loading="lazy" className="size-full object-cover" />
                              ) : (
                                <Package className="absolute inset-0 m-auto size-6 text-zinc-300" />
                              )}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="line-clamp-2 leading-snug font-semibold text-zinc-900 group-hover:text-brand">{p.name}</span>
                              <span className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-zinc-500">
                                {p.provider_verified && <BadgeCheck className="size-3.5 shrink-0 text-sky-600" />}
                                <span className="truncate">{[p.provider_name, p.dropi_id ? `Dropi #${p.dropi_id}` : null].filter(Boolean).join(" · ") || p.category}</span>
                              </span>
                            </span>
                          </Link>
                        </td>
                        <td className="px-2.5 py-3">
                          <Sparkline data={p.sales_history} className="h-7 w-16" />
                        </td>
                        <td className="px-2.5 py-3 text-right whitespace-nowrap tabular-nums">
                          <span className="block font-bold text-brand">{p.units_sold ? p.units_sold.toLocaleString("es") : "—"}</span>
                          <span className="text-xs text-zinc-500">{p.sold_30d ? `${compactNumber(p.sold_30d)} en 30d` : "7 días"}</span>
                        </td>
                        <td className="px-2.5 py-3 text-right whitespace-nowrap tabular-nums">
                          <span className="block font-semibold">{num(p.revenue)}</span>
                          <span className="text-xs text-zinc-500">{p.billing_30d ? `${num(p.billing_30d)} en 30d` : "7 días"}</span>
                        </td>
                        <td className="px-2.5 py-3 text-right whitespace-nowrap tabular-nums">
                          <span className="block font-semibold">{num(salePrice(p))}</span>
                          <span className="text-xs text-zinc-500">
                            costo {num(p.supplier_cost)}
                            {mk && <span className={cn("ml-1 rounded px-1 font-bold", mk >= 3 ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800")}>{mk.toFixed(1)}x</span>}
                          </span>
                        </td>
                        <td className="hidden px-2.5 py-3 text-right tabular-nums 2xl:table-cell">{p.stock ? compactNumber(p.stock) : "—"}</td>
                        <td className="px-2.5 py-3">
                          {ads.length ? (
                            <span className="flex items-center gap-1.5">
                              <span className="flex -space-x-3">
                                {ads.slice(0, 2).map((a) => (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img key={a.external_id} src={adMedia(a.image) ?? ""} alt="" loading="lazy" className="size-8 rounded-md border-2 border-white object-cover shadow-sm" />
                                ))}
                              </span>
                              <span className="text-xs font-semibold whitespace-nowrap text-zinc-700">
                                <Megaphone className="mr-0.5 inline size-3.5 text-brand" /> {ads.length}
                              </span>
                            </span>
                          ) : p.active_ads === 0 ? (
                            <span className="chip bg-emerald-50 text-emerald-700">Virgen</span>
                          ) : (
                            <span className="text-xs text-zinc-400">Ver en Meta</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
