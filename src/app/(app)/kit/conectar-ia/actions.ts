"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireKit } from "@/lib/auth";

export async function createToken(name: string): Promise<{ token?: string; error?: string }> {
  const { supabase, user } = await requireKit();
  const { count } = await supabase.from("mcp_tokens").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if ((count ?? 0) >= 5) return { error: "Máximo 5 llaves. Borra una para crear otra." };
  const token = `mdk_${randomBytes(24).toString("hex")}`;
  const { error } = await supabase.from("mcp_tokens").insert({
    user_id: user.id,
    name: name.trim().slice(0, 40) || "Mi IA",
    token_hash: createHash("sha256").update(token).digest("hex"),
    hint: token.slice(-4),
  });
  if (error) return { error: error.message };
  revalidatePath("/kit/conectar-ia");
  return { token };
}

export async function deleteToken(id: string) {
  const { supabase, user } = await requireKit();
  await supabase.from("mcp_tokens").delete().eq("id", id).eq("user_id", user.id);
  revalidatePath("/kit/conectar-ia");
}
