"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export function Waiting({
  since,
  title = "La IA está creando tus ángulos, prompts y guion…",
  hint = "suele tardar entre 20 y 60 segundos",
}: {
  since: string;
  title?: string;
  hint?: string;
}) {
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const refresh = setInterval(() => router.refresh(), 3000);
    return () => {
      clearInterval(tick);
      clearInterval(refresh);
    };
  }, [router]);
  const seconds = Math.max(Math.round((now - new Date(since).getTime()) / 1000), 0);
  return (
    <div className="card flex flex-col items-center gap-3 p-10 text-center">
      <Loader2 className="size-10 animate-spin text-brand" />
      <p className="text-lg font-semibold">{title}</p>
      <p className="text-sm text-zinc-500 tabular-nums">{seconds} s · {hint}. Puedes salir y volver luego.</p>
    </div>
  );
}
