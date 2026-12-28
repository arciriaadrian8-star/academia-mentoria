import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";
import { requireKit } from "@/lib/auth";
import { VOICE_BUCKET, type PackVoice, type VideoPackResult } from "@/lib/videoPacks";
import { ConfirmButton } from "@/components/ConfirmButton";
import { PageHeader } from "@/components/PageHeader";
import { deleteVideoPack } from "../actions";
import { Waiting } from "../../creativos/[id]/Waiting";
import { PackView } from "./PackView";

export default async function VideoPackDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireKit();
  await supabase.rpc("ai_video_packs_housekeeping");
  const { data: row } = await supabase.from("ai_video_packs").select("*").eq("id", id).maybeSingle();
  if (!row) notFound();

  const back = (
    <Link href="/kit/video-producto" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
      <ArrowLeft className="size-4" /> Mis videos
    </Link>
  );
  if (row.status === "procesando") {
    return (
      <>
        {back}
        <PageHeader title={row.product} description={row.country} />
        <Waiting since={row.created_at} title="La IA está mirando qué anuncios funcionan y escribiendo tu guion…" hint="suele tardar de 1 a 2 minutos" />
      </>
    );
  }

  const remove = (
    <form action={deleteVideoPack}>
      <input type="hidden" name="id" value={row.id} />
      <ConfirmButton message="¿Borrar este video?" className="btn-secondary btn-sm">
        <Trash2 className="size-3.5" /> Borrar
      </ConfirmButton>
    </form>
  );
  const result = row.result as VideoPackResult | null;
  if (row.status === "error" || !result?.escenas) {
    return (
      <>
        {back}
        <PageHeader title={row.product}>{remove}</PageHeader>
        <div className="card border-l-4 border-l-red-400 p-5">
          <p className="font-semibold">No se pudo crear tu video</p>
          <p className="mt-1 text-sm text-zinc-600">{row.error || "Algo falló. Vuelve a intentarlo."}</p>
          <Link href="/kit/video-producto" className="btn btn-primary mt-4">Intentar de nuevo</Link>
        </div>
      </>
    );
  }

  const voice = row.voice as PackVoice | null;
  let voiceUrls: string[] = [];
  if (voice?.archivos.length) {
    const { data } = await supabase.storage.from(VOICE_BUCKET).createSignedUrls(voice.archivos, 6 * 3600);
    voiceUrls = (data ?? []).map((d) => d.signedUrl ?? "");
  }
  return (
    <>
      {back}
      <PageHeader title={row.product} description={result.titulo}>{remove}</PageHeader>
      <PackView id={row.id} result={result} voice={voice?.voz ?? null} voiceUrls={voiceUrls} voiceCount={row.voice_count} />
    </>
  );
}
