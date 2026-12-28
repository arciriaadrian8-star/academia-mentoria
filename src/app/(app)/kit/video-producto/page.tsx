import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock, Coins, XCircle } from "lucide-react";
import { getSettings, requireKit } from "@/lib/auth";
import { getPointsBalance } from "@/lib/landing";
import { timeAgo } from "@/lib/utils";
import { VIDEO_TOOL_NAME } from "@/lib/videoPacks";
import { EmptyState, PageHeader } from "@/components/PageHeader";
import { VideoPackForm } from "./VideoPackForm";

const STEPS = [
  ["1", "Escribes tu producto", "La IA mira los anuncios que están funcionando en MakeDrop y escribe 3 guiones distintos."],
  ["2", "Pegas un mensaje en Flow", "Un clic copia todo y abre Google Flow, que crea las 5 escenas con tus créditos gratis."],
  ["3", "MakeDrop lo edita", "Subes los clips y sale el video con voz, cortes y subtítulos. Gratis, sin límite y sin marca de agua."],
];

export default async function VideoPacksPage({ searchParams }: { searchParams: Promise<{ producto?: string }> }) {
  const { producto } = await searchParams;
  const { supabase, user } = await requireKit();
  await supabase.rpc("ai_video_packs_housekeeping");
  const [settings, points, list] = await Promise.all([
    getSettings(),
    getPointsBalance(supabase, user.id),
    supabase.from("ai_video_packs").select("id, product, status, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(30),
  ]);
  const rows = list.data ?? [];

  return (
    <>
      <Link href="/kit" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="size-4" /> Kit COD
      </Link>
      <PageHeader title={VIDEO_TOOL_NAME} description="Escribe tu producto y recibe 3 guiones basados en los anuncios que funcionan, listos para Google Flow.">
        {points.balance !== null && (
          <span className="chip bg-zinc-100 py-1 text-zinc-700">
            <Coins className="size-3.5 text-amber-500" /> {points.balance} puntos disponibles
          </span>
        )}
      </PageHeader>
      <ol className="mb-6 grid gap-3 sm:grid-cols-3">
        {STEPS.map(([n, t, d]) => (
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
        <VideoPackForm product={producto?.slice(0, 120)} points={points} cost={settings.points_video} />
        <div className="space-y-3">
          <h2 className="font-semibold">Mis productos</h2>
          {rows.length === 0 ? (
            <EmptyState title="Aún no has analizado productos">Escribe tu producto en el formulario para empezar.</EmptyState>
          ) : (
            rows.map((r) => (
              <Link key={r.id} href={`/kit/video-producto/${r.id}`} className="card flex items-center gap-3 p-4 transition hover:shadow-md">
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
                <span className="text-xs text-zinc-500">{r.status === "procesando" ? "Creando…" : r.status === "error" ? "No se pudo" : "Listo"}</span>
              </Link>
            ))
          )}
        </div>
      </div>
    </>
  );
}
