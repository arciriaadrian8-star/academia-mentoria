import { Bot } from "lucide-react";
import { requireKit } from "@/lib/auth";
import { TokenManager } from "./TokenManager";

export const metadata = { title: "Conectar con IA" };

export default async function Page() {
  const { supabase, user, isStaff } = await requireKit();
  const { data } = await supabase.from("mcp_tokens").select("id,name,hint,created_at,last_used_at").eq("user_id", user.id).order("created_at", { ascending: false });
  const endpoint = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/makedrop-mcp`;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold"><Bot className="size-7" /> Conectar MakeDrop con tu IA</h1>
        <p className="mt-1 text-muted-foreground">
          Usa los productos ganadores, tu plan de 90 días y los recursos directamente desde Claude.
          {isStaff && " Como admin, también puedes consultar el progreso de los alumnos."}
        </p>
      </div>
      <TokenManager endpoint={endpoint} tokens={data ?? []} />
    </div>
  );
}
