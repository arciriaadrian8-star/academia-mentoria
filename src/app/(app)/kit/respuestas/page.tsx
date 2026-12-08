import Link from "next/link";
import { ArrowLeft, Coins } from "lucide-react";
import { getSettings, requireKit } from "@/lib/auth";
import { getPointsBalance } from "@/lib/landing";
import { RESPONSES_TOOL_NAME } from "@/lib/objections";
import { PageHeader } from "@/components/PageHeader";
import { ReplyStudio, type ProductContext } from "./ReplyStudio";

export default async function RepliesPage() {
  const { supabase, user } = await requireKit();
  const [settings, points, landings] = await Promise.all([
    getSettings(),
    getPointsBalance(supabase, user.id),
    supabase
      .from("ai_landings")
      .select("product, description, country, price, offer")
      .eq("user_id", user.id)
      .eq("status", "listo")
      .order("created_at", { ascending: false })
      .limit(15),
  ]);
  // Productos del alumno (de sus landings) para no volver a escribir los datos.
  const seen = new Set<string>();
  const products: ProductContext[] = [];
  for (const l of (landings.data ?? []) as ProductContext[]) {
    const k = l.product.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    products.push({ ...l, description: l.description?.slice(0, 600) ?? "" });
  }

  return (
    <>
      <Link href="/kit" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="size-4" /> Kit COD
      </Link>
      <PageHeader
        title={RESPONSES_TOOL_NAME}
        description="Pega el comentario de tu anuncio o el mensaje del cliente y recibe 3 respuestas listas para enviar, pensadas para vender contra entrega. Abajo tienes las objeciones más comunes, gratis."
      >
        {points.balance !== null && (
          <span className="chip bg-zinc-100 py-1 text-zinc-700">
            <Coins className="size-3.5 text-amber-500" /> {points.balance} puntos
          </span>
        )}
      </PageHeader>
      <ReplyStudio products={products} cost={settings.points_respuestas} initialBalance={points.balance} />
    </>
  );
}
