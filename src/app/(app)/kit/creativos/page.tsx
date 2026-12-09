import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock, Coins, XCircle } from "lucide-react";
import { getSettings, requireKit } from "@/lib/auth";
import { CREATIVES_TOOL_NAME, progressOf, type CreativesResult } from "@/lib/creatives";
import { getPointsBalance } from "@/lib/landing";
import { timeAgo } from "@/lib/utils";
import { EmptyState, PageHeader } from "@/components/PageHeader";
import { CreativesForm, type CreativesPrefill } from "./CreativesForm";

export default async function CreativesPage({ searchParams }: { searchParams: Promise<{ landing?: string; producto?: string }> }) {
  const { landing, producto } = await searchParams;
  const { supabase, user } = await requireKit();
  await supabase.rpc("ai_creatives_housekeeping");
  const [settings, points, list] = await Promise.all([
    getSettings(),
    getPointsBalance(supabase, user.id),
    supabase.from("ai_creatives").select("id, product, status, result, done, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(30),
  ]);
  const rows = (list.data ?? []) as { id: string; product: string; status: string; result: CreativesResult | null; done: Record<string, boolean>; created_at: string }[];

  // Conectado con MakeDrop Landing: si viene de una landing, se llenan los datos solos.
  let prefill: CreativesPrefill = producto ? { product: producto.slice(0, 120) } : {};
  if (landing && /^[0-9a-f-]{36}$/i.test(landing)) {
    const { data: l } = await supabase
      .from("ai_landings")
      .select("id, product, description, country, price, offer, audience")
      .eq("id", landing)
      .eq("user_id", user.id)
      .maybeSingle();
    if (l) {
      prefill = {
        landing_id: l.id,
        product: l.product,
        description: l.description,
        country: l.country,
        price: l.price ?? undefined,
        offer: l.offer ?? undefined,
        audience: l.audience ?? undefined,
      };
    }
  }

  return (
    <>
      <Link href="/kit" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="size-4" /> Kit COD
      </Link>
      <PageHeader
        title={CREATIVES_TOOL_NAME}
        description="La IA te arma los ángulos, los prompts de cada imagen, el guion del video y los textos del anuncio. Tú generas las imágenes y videos gratis con tu cuenta de Google: copias, pegas y listo."
      >
        {points.balance !== null && (
          <span className="chip bg-zinc-100 py-1 text-zinc-700">
            <Coins className="size-3.5 text-amber-500" /> {points.balance} puntos disponibles
          </span>
        )}
      </PageHeader>

      <ol className="mb-6 grid gap-3 sm:grid-cols-3">
        {[
          ["1", "La IA piensa por ti", "Ángulos, ganchos, prompts y guion en menos de 1 minuto."],
          ["2", "Produces gratis en Google", "Un clic copia el prompt y abre Gemini o Flow: pegas tu foto y el prompt."],
          ["3", "Marcas tu avance", "Ves cuántos creativos tienes listos para lanzar."],
        ].map(([n, t, d]) => (
          <li key={n} className="card flex gap-3 p-4">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">{n}</span>
            <div>
              <p className="font-semibold">{t}</p>
              <p className="text-sm text-zinc-600">{d}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <CreativesForm key={prefill.landing_id ?? "nuevo"} prefill={prefill} points={points} cost={settings.points_creativos} />
        <div className="space-y-3">
          <h2 className="font-semibold">Mis paquetes de creativos</h2>
          {rows.length === 0 ? (
            <EmptyState title="Aún no has creado creativos">
              Llena el formulario o entra a una de tus landings y pulsa «Crear creativos para este producto».
            </EmptyState>
          ) : (
            rows.map((r) => {
              const p = progressOf(r.status === "listo" ? r.result : null, r.done);
              return (
                <Link key={r.id} href={`/kit/creativos/${r.id}`} className="card block p-4 transition hover:shadow-md">
                  <div className="flex items-center gap-3">
                    {r.status === "listo" ? (
                      <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
                    ) : r.status === "error" ? (
                      <XCircle className="size-5 shrink-0 text-red-600" />
                    ) : (
                      <Clock className="size-5 shrink-0 animate-pulse text-amber-600" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{r.product}</p>
                      <p className="text-xs text-zinc-500">{timeAgo(r.created_at)}</p>
                    </div>
                    <span className="text-xs text-zinc-500">
                      {r.status === "procesando" ? "Creando…" : r.status === "error" ? "No se pudo" : `${p.done}/${p.total} listos`}
                    </span>
                  </div>
                  {r.status === "listo" && (
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-100">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${p.pct}%` }} />
                    </div>
                  )}
                </Link>
              );
            })
          )}
        </div>
      </div>
    </>
  );
}
