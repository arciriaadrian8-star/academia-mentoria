// Webhook de Whop para recargas de puntos (evento payment.succeeded).
// Firma Standard Webhooks con el secreto WHOP_WEBHOOK_SECRET. La cuenta se busca por el id que manda
// la academia en el enlace de pago (metadata) o, si no viene, por el correo del comprador.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (b: unknown, status = 200) => Response.json(b, { status });
type Pack = { id: string; usd: number; points: number; bonus: number; whop_plan_id: string | null };

async function verify(req: Request, body: string) {
  const secret = Deno.env.get("WHOP_WEBHOOK_SECRET");
  if (!secret) return false;
  const id = req.headers.get("webhook-id"), ts = req.headers.get("webhook-timestamp"), sigs = req.headers.get("webhook-signature");
  if (!id || !ts || !sigs || Math.abs(Date.now() / 1000 - Number(ts)) > 600) return false;
  const keyBytes = secret.startsWith("whsec_") ? Uint8Array.from(atob(secret.slice(6)), (c) => c.charCodeAt(0)) : new TextEncoder().encode(secret);
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${ts}.${body}`));
  const expected = btoa(String.fromCharCode(...new Uint8Array(mac)));
  return sigs.split(" ").some((s) => s.split(",")[1] === expected);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: true });
  const body = await req.text();
  if (!(await verify(req, body))) return json({ error: "firma inválida" }, 401);
  const evt = JSON.parse(body);
  const type = evt.type ?? evt.action;
  if (type !== "payment.succeeded") return json({ ok: true, ignored: type });
  const d = evt.data ?? {};
  const planId: string | undefined = d.plan?.id ?? d.plan_id;
  const paymentId: string = d.id;
  const { data: s } = await db.from("settings").select("topup_packs").eq("id", 1).single();
  const pack = ((s?.topup_packs ?? []) as Pack[]).find((p) => p.whop_plan_id && p.whop_plan_id === planId);
  if (!pack) return json({ ok: true, ignored: "no es una recarga" });

  const meta = { ...(d.metadata ?? {}), ...(d.checkout_configuration?.metadata ?? {}) };
  const email: string | undefined = (d.user?.email ?? d.email ?? d.billing_email)?.toLowerCase();
  let userId: string | undefined = meta.academy_user_id;
  if (!userId && email) {
    const { data: p } = await db.from("profiles").select("id").ilike("email", email).maybeSingle();
    userId = p?.id;
  }
  if (!userId) {
    await db.from("topup_unmatched").upsert({ external_id: `whop:${paymentId}`, email, plan_id: planId, usd: pack.usd, raw: d });
    return json({ ok: true, unmatched: true });
  }
  const { error } = await db.rpc("credit_topup", {
    p_user: userId, p_points: pack.points, p_bonus: pack.bonus, p_usd: pack.usd, p_provider: "whop", p_external: `whop:${paymentId}`, p_note: planId,
  });
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true, credited: pack.points + pack.bonus });
});
