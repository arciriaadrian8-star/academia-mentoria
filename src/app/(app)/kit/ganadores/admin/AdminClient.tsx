"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2, Sparkles, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { safeFileName } from "@/lib/utils";
import { WINNING_BUCKET } from "@/lib/winning";
import { FormMessage } from "@/components/FormMessage";
import { generateStrategies, type StrategyState } from "./actions";

/** Foto del producto: se sube al bucket público y llena image_url + image_path del formulario. */
export function ProductPhoto({ dropId, defaultUrl, defaultPath }: { dropId: string; defaultUrl?: string | null; defaultPath?: string | null }) {
  const [url, setUrl] = useState(defaultUrl ?? "");
  const [path, setPath] = useState(defaultPath ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef<HTMLInputElement>(null);

  async function onFile(file?: File) {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return setError("Usa una foto JPG, PNG o WEBP.");
    if (file.size > 5 * 1024 * 1024) return setError("La foto no puede pesar más de 5 MB.");
    setError("");
    setBusy(true);
    const supabase = createClient();
    const p = `${dropId}/${Date.now()}-${safeFileName(file.name) || "foto.jpg"}`;
    const { error: e } = await supabase.storage.from(WINNING_BUCKET).upload(p, file, { contentType: file.type });
    setBusy(false);
    if (e) return setError(`No se pudo subir: ${e.message}`);
    setPath(p);
    setUrl(supabase.storage.from(WINNING_BUCKET).getPublicUrl(p).data.publicUrl);
  }

  return (
    <div className="flex items-start gap-3">
      <input type="hidden" name="image_url" value={url} />
      <input type="hidden" name="image_path" value={path} />
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-zinc-300 bg-zinc-50 hover:border-brand"
        aria-label="Subir foto del producto"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt="" className="size-full object-cover" /> : <ImagePlus className="size-6 text-zinc-400" />}
        {busy && (
          <span className="absolute inset-0 flex items-center justify-center bg-white/70">
            <Loader2 className="size-5 animate-spin text-brand" />
          </span>
        )}
      </button>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-xs text-zinc-500">Foto del producto (JPG, PNG o WEBP, máx. 5 MB).</p>
        <input
          className="input py-1.5 text-xs"
          placeholder="…o pega el enlace de una imagen"
          value={path ? "" : url}
          onChange={(e) => {
            setPath("");
            setUrl(e.target.value);
          }}
        />
        {url && (
          <button type="button" className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-red-600" onClick={() => (setUrl(""), setPath(""))}>
            <X className="size-3" /> Quitar foto
          </button>
        )}
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
    </div>
  );
}

/** Botón «Generar estrategias» (toda la tanda) o «Rehacer» (un producto). */
export function StrategyButton({ dropId, productId, label, small }: { dropId: string; productId?: string; label: string; small?: boolean }) {
  const [state, action, pending] = useActionState<StrategyState, FormData>(generateStrategies, null);
  return (
    <form action={action} className={small ? "inline" : "space-y-2"}>
      <input type="hidden" name="drop_id" value={dropId} />
      {productId && <input type="hidden" name="product_id" value={productId} />}
      <button type="submit" disabled={pending} className={small ? "btn btn-secondary btn-sm" : "btn btn-primary"}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
        {pending ? "Enviando…" : label}
      </button>
      {!small && <FormMessage error={state?.error} success={state?.ok} />}
      {small && state?.error && <span className="ml-2 text-xs text-red-600">{state.error}</span>}
    </form>
  );
}

/** Mientras haya estrategias en proceso, refresca la página sola. */
export function RefreshWhile({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [active, router]);
  return active ? (
    <p className="flex items-center gap-2 text-sm text-brand">
      <Loader2 className="size-4 animate-spin" /> La IA está escribiendo las estrategias…
    </p>
  ) : null;
}
