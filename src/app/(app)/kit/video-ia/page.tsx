import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock, RotateCcw, XCircle } from "lucide-react";
import { requireKit } from "@/lib/auth";
import { timeAgo } from "@/lib/utils";
import { EmptyState, PageHeader } from "@/components/PageHeader";
import { SubmitButton } from "@/components/SubmitButton";
import { retryScript } from "./actions";
import { canRetry, guionHousekeeping } from "./housekeeping";
import { VideoScriptForm } from "./VideoScriptForm";

export default async function VideoAIPage() {
  const { supabase, user } = await requireKit();
  await guionHousekeeping(supabase);
  const { data } = await supabase
    .from("ai_scripts")
    .select("id, product, format, status, error, video_path, result->_stage, result->_retry, result->_attempts, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(30);
  const rows = data ?? [];

  return (
    <>
      <Link href="/kit" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="size-4" /> Kit COD
      </Link>
      <PageHeader
        title="Guion IA desde un video ganador"
        description="Sube un anuncio que esté vendiendo. La IA lo ve, descubre por qué funciona y te escribe un guion nuevo para tu producto, con los prompts de cada escena para Flow / Veo."
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <VideoScriptForm userId={user.id} />
        <div className="space-y-3">
          <h2 className="font-semibold">Mis guiones</h2>
          {rows.length === 0 ? (
            <EmptyState title="Aún no has creado guiones">
              Busca un anuncio ganador en la Biblioteca de anuncios o en DropKiller, descárgalo y súbelo aquí.
            </EmptyState>
          ) : (
            rows.map((r) => {
              const result = { _retry: r._retry, _attempts: r._attempts };
              const retry = canRetry({ ...r, result });
              return (
                <div key={r.id} className="card p-4 transition hover:shadow-md">
                  <Link href={`/kit/video-ia/${r.id}`} className="flex items-center gap-3">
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
                    <span
                      className={`chip ${r.status === "listo" ? "bg-emerald-50 text-emerald-700" : r.status === "error" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}
                    >
                      {r.status === "procesando" ? "Analizando…" : r.status === "error" ? "No se pudo" : "Listo"}
                    </span>
                  </Link>
                  {r.status === "error" && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-2 pl-8">
                      <p className="min-w-0 flex-1 text-xs text-zinc-600">{r.error || "Algo falló al analizar el video."}</p>
                      {retry && (
                        <form action={retryScript}>
                          <input type="hidden" name="id" value={r.id} />
                          <SubmitButton className="btn-secondary btn-sm" pendingText="Reintentando...">
                            <RotateCcw className="size-3.5" /> Reintentar
                          </SubmitButton>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </>
  );
}
