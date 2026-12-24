import { Check, Coins, Gift, Sparkles } from "lucide-react";
import { requireKit } from "@/lib/auth";
import { getPointsBalance } from "@/lib/landing";
import { PageHeader } from "@/components/PageHeader";
import { cn } from "@/lib/utils";
import { StaffTools } from "./StaffTools";

export const metadata = { title: "Recargar puntos" };

type Pack = { id: string; usd: number; points: number; bonus: number; checkout_url: string | null; popular?: boolean };
const fmt = (n: number) => n.toLocaleString("es-CO");

export default async function TopupPage() {
  const { supabase, user, profile, isStaff } = await requireKit();
  const [points, { data: s }, { data: costs }, { data: history }, { data: unmatched }] = await Promise.all([
    getPointsBalance(supabase, user.id),
    supabase.from("settings").select("topup_packs").eq("id", 1).single(),
    supabase.from("settings").select("points_landing, points_creativos, points_respuestas").eq("id", 1).single(),
    supabase.from("points_topups").select("id, points, bonus, usd, provider, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20),
    isStaff ? supabase.from("topup_unmatched").select("external_id, email, usd, created_at, plan_id").eq("resolved", false).order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
  ]);
  const packs = (s?.topup_packs ?? []) as Pack[];
  const landing = Number(costs?.points_landing ?? 270), creativos = Number(costs?.points_creativos ?? 20), respuestas = Number(costs?.points_respuestas ?? 3);

  const link = (p: Pack) => {
    if (!p.checkout_url) return null;
    const u = new URL(p.checkout_url);
    if (profile.email) u.searchParams.set("email", profile.email);
    return u.toString();
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Recargar puntos" description="Los puntos recargados no se vencen: primero se usan los de tu plan del mes y después los recargados." />

      <div className="card flex items-center gap-3 p-4">
        <Coins className="size-8 text-amber-500" />
        <div>
          <p className="text-xs font-semibold uppercase text-zinc-500">Tu saldo</p>
          <p className="text-2xl font-bold tabular-nums">{points.balance === null ? "Sin límite" : `${fmt(points.balance)} puntos`}</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {packs.map((p) => {
          const total = p.points + p.bonus;
          const href = link(p);
          return (
            <div key={p.id} className={cn("card relative flex flex-col p-6", p.popular && "border-2 border-brand shadow-lg")}>
              {p.popular && <span className="absolute -top-3 left-6 rounded-full bg-brand px-3 py-0.5 text-xs font-semibold text-white">Más popular</span>}
              <p className="text-4xl font-bold">{p.usd} <span className="text-lg font-medium text-zinc-500">USD</span></p>
              <p className="mt-3 text-2xl font-bold tabular-nums">{fmt(total)} puntos</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-emerald-600"><Gift className="size-4" /> {fmt(p.points)} + {fmt(p.bonus)} de regalo</p>
              <ul className="mt-4 flex-1 space-y-1.5 text-sm text-zinc-600">
                <li className="flex gap-2"><Check className="size-4 text-emerald-500" /> Hasta {Math.floor(total / landing)} landings con IA</li>
                <li className="flex gap-2"><Check className="size-4 text-emerald-500" /> o {fmt(Math.floor(total / creativos))} estudios de creativos</li>
                <li className="flex gap-2"><Check className="size-4 text-emerald-500" /> o {fmt(Math.floor(total / respuestas))} respuestas a objeciones</li>
                <li className="flex gap-2"><Check className="size-4 text-emerald-500" /> No se vencen</li>
              </ul>
              {href ? (
                <a href={href} target="_blank" rel="noreferrer" className={cn("btn mt-5 w-full", p.popular ? "btn-primary" : "btn-secondary")}>
                  <Sparkles className="size-4" /> Recargar {p.usd} USD
                </a>
              ) : (
                <span className="btn btn-secondary mt-5 w-full cursor-not-allowed opacity-60">Muy pronto</span>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-xs text-zinc-500">
        Paga con el mismo correo de tu cuenta ({profile.email}) para que los puntos se sumen solos en menos de un minuto. Si usas otro correo, escríbenos y los asignamos.
      </p>

      {(history ?? []).length > 0 && (
        <section className="card p-5">
          <h2 className="mb-2 font-semibold">Tus recargas</h2>
          <ul className="divide-y divide-zinc-100 text-sm">
            {(history ?? []).map((h) => (
              <li key={h.id} className="flex justify-between py-2">
                <span>{new Date(h.created_at).toLocaleDateString("es")} · {h.provider === "admin" ? "Regalo" : `${h.usd} USD`}</span>
                <span className="font-semibold tabular-nums text-emerald-600">+{fmt(h.points + h.bonus)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isStaff && (
        <StaffTools
          unmatched={(unmatched ?? []).map((u) => {
            const pk = packs.find((p) => Number(p.usd) === Number(u.usd));
            return { ...u, points: pk ? pk.points + pk.bonus : 0 };
          })}
        />
      )}
    </div>
  );
}
