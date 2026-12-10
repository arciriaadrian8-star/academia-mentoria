import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireKit } from "@/lib/auth";
import type { WinningDrop, WinningProduct } from "@/lib/winning";
import { EmptyState, PageHeader } from "@/components/PageHeader";
import { AdsGrid, type AdItem } from "../AdsGrid";

export const metadata = { title: "Biblioteca de anuncios" };

/** Todos los anuncios de los productos ganadores publicados esta semana, en un solo lugar. */
export default async function AdsLibraryPage() {
  const { supabase } = await requireKit();
  const { data: dropsData } = await supabase
    .from("winning_drops")
    .select("id, title, country, published_at, created_at")
    .eq("published", true)
    .order("published_at", { ascending: false })
    .limit(26);
  const drops = (dropsData ?? []) as WinningDrop[];
  const latestAt = drops[0] ? new Date(drops[0].published_at ?? drops[0].created_at).getTime() : 0;
  const current = drops.filter((d) => latestAt - new Date(d.published_at ?? d.created_at).getTime() < 7 * 864e5);

  let products: Pick<WinningProduct, "id" | "name" | "image_url" | "country" | "winning_ads" | "units_sold" | "drop_id">[] = [];
  if (current.length) {
    const { data } = await supabase
      .from("winning_products")
      .select("id, name, image_url, country, winning_ads, units_sold, drop_id")
      .in("drop_id", current.map((d) => d.id))
      .order("units_sold", { ascending: false, nullsFirst: false });
    products = data ?? [];
  }

  const seen = new Set<string>();
  const ads: AdItem[] = [];
  for (const p of products) {
    const country = p.country ?? current.find((d) => d.id === p.drop_id)?.country ?? "";
    for (const ad of p.winning_ads ?? []) {
      if (seen.has(ad.external_id)) continue;
      seen.add(ad.external_id);
      ads.push({ ...ad, product: { id: p.id, name: p.name, image: p.image_url, country } });
    }
  }
  ads.sort((a, b) => Number(a.status === "inactive") - Number(b.status === "inactive") || b.days - a.days);
  const countries = [...new Set(ads.map((a) => a.product!.country).filter(Boolean))].sort();

  return (
    <>
      <Link href="/kit/ganadores" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="size-4" /> Productos ganadores
      </Link>
      <PageHeader
        title="Biblioteca de anuncios"
        description={`${ads.length} anuncios reales de los productos que más venden esta semana. Mira el gancho, la oferta y el formato; luego crea tu versión con otro ángulo.`}
      >
        <span className="chip bg-zinc-900 text-white">Datos: DropKiller</span>
      </PageHeader>
      {ads.length === 0 ? (
        <EmptyState title="Aún no hay anuncios">Cuando tu mentor publique los productos de la semana, aquí verás todos sus anuncios.</EmptyState>
      ) : (
        <AdsGrid ads={ads} countries={countries.length > 1 ? countries : undefined} />
      )}
    </>
  );
}
