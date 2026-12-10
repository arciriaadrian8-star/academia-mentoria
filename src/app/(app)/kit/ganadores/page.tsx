import Link from "next/link";
import { ArrowLeft, Flame, Megaphone, Settings } from "lucide-react";
import { requireKit } from "@/lib/auth";
import { compactNumber, formatMoney, isMissingTable, WINNING_TOOL_NAME, type WinningDrop, type WinningProduct } from "@/lib/winning";
import { cn } from "@/lib/utils";
import { EmptyState, PageHeader } from "@/components/PageHeader";
import { ProductTable } from "./ProductTable";

export default async function WinningProductsPage({ searchParams }: { searchParams: Promise<{ semana?: string }> }) {
  const { semana } = await searchParams;
  const { supabase, isStaff } = await requireKit();

  const { data: dropsData, error } = await supabase
    .from("winning_drops")
    .select("id, title, country, notes, published, published_at, created_at")
    .eq("published", true)
    .order("published_at", { ascending: false })
    .limit(26);
  const drops = (dropsData ?? []) as WinningDrop[];
  // Selecciones publicadas juntas (mismo día) = una por país: se muestran como pestañas.
  const latestAt = drops[0] ? new Date(drops[0].published_at ?? drops[0].created_at).getTime() : 0;
  const current = drops.filter((d) => latestAt - new Date(d.published_at ?? d.created_at).getTime() < 36 * 3600 * 1000);
  const byCountry = current.filter((d, i) => current.findIndex((x) => x.country === d.country) === i);
  const defaultDrop = byCountry.find((d) => d.country === "Colombia") ?? drops[0];
  const drop = drops.find((d) => d.id === semana) ?? defaultDrop;
  const older = drops.filter((d) => !current.some((x) => x.id === d.id));

  const sameCountry = drop ? current.filter((d) => d.country === drop.country) : [];

  let products: WinningProduct[] = [];
  if (drop) {
    const { data } = await supabase.from("winning_products").select("*").eq("drop_id", drop.id).order("position").order("created_at");
    products = (data ?? []) as WinningProduct[];
  }
  const totals = {
    sold: products.reduce((a, p) => a + (p.units_sold ?? 0), 0),
    billing: products.reduce((a, p) => a + Number(p.revenue ?? 0), 0),
    ads: products.reduce((a, p) => a + (p.winning_ads?.length ?? 0), 0),
  };

  return (
    <>
      <Link href="/kit" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="size-4" /> Kit COD
      </Link>
      <PageHeader
        title={WINNING_TOOL_NAME}
        description="Los productos que elige tu mentor cada semana, con métricas y la estrategia lista. Un clic y armas la landing, los creativos y tus números."
      >
        <Link href="/kit/ganadores/anuncios" className="btn btn-primary btn-sm">
          <Megaphone className="size-3.5" /> Biblioteca de anuncios
        </Link>
        {isStaff && (
          <Link href="/kit/ganadores/admin" className="btn btn-secondary btn-sm">
            <Settings className="size-3.5" /> Administrar productos
          </Link>
        )}
      </PageHeader>

      {isMissingTable(error) ? (
        <EmptyState title="Muy pronto">Esta sección se está activando. Vuelve en unos días.</EmptyState>
      ) : !drop ? (
        <EmptyState title="Aún no hay productos publicados">Tu mentor publica una selección de productos ganadores cada semana. Vuelve pronto.</EmptyState>
      ) : (
        <>
          {byCountry.length > 1 && (
            <nav className="mb-4 flex flex-wrap gap-2" aria-label="País">
              {byCountry.map((d) => (
                <Link
                  key={d.id}
                  href={`/kit/ganadores${d.id === defaultDrop?.id ? "" : `?semana=${d.id}`}`}
                  className={cn(
                    "rounded-full px-4 py-1.5 text-sm font-semibold transition",
                    d.country === drop.country ? "bg-brand text-white shadow" : "bg-white text-zinc-700 ring-1 ring-zinc-200 hover:ring-brand/40",
                  )}
                >
                  {d.country}
                </Link>
              ))}
            </nav>
          )}
          {sameCountry.length > 1 && (
            <nav className="mb-4 flex flex-wrap gap-2 border-b border-zinc-200 pb-3" aria-label="Colección">
              {sameCountry.map((d) => (
                <Link
                  key={d.id}
                  href={`/kit/ganadores?semana=${d.id}`}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-sm font-medium transition",
                    d.id === drop.id ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100",
                  )}
                >
                  {d.title.split(" · ")[0]}
                </Link>
              ))}
            </nav>
          )}
          <section className="card mb-6 overflow-hidden">
            <div className="bg-gradient-to-br from-brand/15 via-brand/5 to-white p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-brand uppercase">
                    <Flame className="size-3.5" /> Selección de la semana
                  </p>
                  <h2 className="mt-1 text-2xl font-bold tracking-tight">{drop.title}</h2>
                  <p className="mt-1 text-sm text-zinc-600">
                    {products.length} productos · {drop.country}
                  </p>
                  {drop.notes && <p className="mt-3 max-w-2xl text-sm whitespace-pre-wrap text-zinc-700">{drop.notes}</p>}
                  {totals.sold > 0 && (
                    <dl className="mt-4 flex flex-wrap gap-2 text-sm">
                      {[
                        ["Unidades vendidas 7d", compactNumber(totals.sold)],
                        ["Facturación 7d", formatMoney(totals.billing, drop.country)],
                        ["Anuncios para inspirarte", String(totals.ads)],
                      ].map(([k, v]) => (
                        <div key={k} className="rounded-xl bg-white/80 px-3 py-2 ring-1 ring-zinc-200">
                          <dt className="text-xs text-zinc-500">{k}</dt>
                          <dd className="font-bold tabular-nums">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
                {older.length > 0 && (
                  <details className="relative">
                    <summary className="btn btn-secondary btn-sm cursor-pointer list-none">Semanas anteriores</summary>
                    <div className="absolute right-0 z-10 mt-2 w-64 rounded-xl border border-zinc-200 bg-white p-1 shadow-lg">
                      {older.map((d) => (
                        <Link
                          key={d.id}
                          href={`/kit/ganadores?semana=${d.id}`}
                          className={cn("block rounded-lg px-3 py-2 text-sm hover:bg-zinc-50", d.id === drop.id && "bg-brand/10 font-semibold text-brand")}
                        >
                          {d.title}
                        </Link>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            </div>
          </section>

          {products.length === 0 ? <EmptyState title="Esta selección aún no tiene productos" /> : <ProductTable products={products} dropCountry={drop.country} />}
          <p className="mt-6 text-xs text-zinc-500">
            Las métricas son la selección y el análisis de tu mentor; úsalas como punto de partida y valida siempre con tus propios números antes de escalar.
          </p>
        </>
      )}
    </>
  );
}
