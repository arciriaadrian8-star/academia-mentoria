import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Coins,
  Calculator,
  ClipboardCheck,
  LayoutTemplate,
  LayoutGrid,
  LineChart,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  PackageSearch,
  Route,
  ScanSearch,
  Sparkles,
  Wand2,
  Trophy,
} from "lucide-react";
import { requireKit } from "@/lib/auth";
import { formatAccessDate } from "@/lib/accessCodes";
import { progressOf, type CreativesResult } from "@/lib/creatives";
import { getPointsBalance, LANDING_TOOL_NAME } from "@/lib/landing";
import { ROADMAP_KEYS } from "@/lib/roadmap";
import { FormMessage } from "@/components/FormMessage";
import { RenewForm } from "@/app/kit-acceso/RenewForm";

/** Las herramientas con `kitOnly` son las que ven las cuentas «Solo Kit» (acceso con código). */
const TOOLS: { href: string; title: string; text: string; icon: typeof Wand2; tag: string; kitOnly?: boolean }[] = [
  {
    href: "/kit/ganadores",
    kitOnly: true,
    title: "Productos ganadores de la semana",
    text: "Los productos que elige tu mentor cada semana, con métricas, estrategia y botones para lanzarlos en minutos.",
    icon: Trophy,
    tag: "Nuevo",
  },
  {
    href: "/kit/landing",
    kitOnly: true,
    title: LANDING_TOOL_NAME,
    text: "Sube la foto de tu producto y tu oferta: la IA te arma la landing completa para Shopify con imágenes, descripción ganadora y preguntas frecuentes.",
    icon: LayoutTemplate,
    tag: "IA en vivo",
  },
  {
    href: "/kit/video-ia",
    kitOnly: true,
    title: "Guion IA desde un video ganador",
    text: "Sube un anuncio que vende: la IA lo ve, te explica por qué funciona y te escribe tu guion con prompts para Flow / Veo.",
    icon: Wand2,
    tag: "IA en vivo",
  },
  {
    href: "/kit/campanas",
    kitOnly: true,
    title: "Analizador de campañas",
    text: "Pega tus métricas de Meta o TikTok y te digo si escalar, optimizar o apagar, y qué hacer paso a paso.",
    icon: BarChart3,
    tag: "Anuncios",
  },
  {
    href: "/kit/creativos",
    kitOnly: true,
    title: "Estudio de creativos",
    text: "La IA te arma ángulos, imágenes y video para tus anuncios. Tú los generas gratis con tu cuenta de Google en 2 clics.",
    icon: Megaphone,
    tag: "Nuevo",
  },
  {
    href: "/kit/prompts",
    kitOnly: true,
    title: "Generador de prompts y guiones",
    text: "Ganchos, textos, imágenes, página de producto y guiones de video IA: UGC, esqueleto, historia animada y más.",
    icon: Sparkles,
    tag: "Creativos",
  },
  {
    href: "/calculadoras",
    kitOnly: true,
    title: "Calculadoras COD",
    text: "Rentabilidad, precio ideal, métricas, efectividad de entrega y flujo de caja.",
    icon: Calculator,
    tag: "Números",
  },
  {
    href: "/kit/producto",
    kitOnly: true,
    title: "Evaluador de producto ganador",
    text: "12 preguntas antes de invertir: gancho, dolor, margen y logística.",
    icon: ScanSearch,
    tag: "Producto",
  },
  {
    href: "/kit/pedidos",
    kitOnly: true,
    title: "Centro de pedidos",
    text: "Sube el reporte de Dropi: utilidad real, efectividad por ciudad y transportadora, novedades con WhatsApp en 1 clic y el radar de la comunidad.",
    icon: PackageSearch,
    tag: "Nuevo",
  },
  {
    href: "/kit/respuestas",
    kitOnly: true,
    title: "Respuestas que venden",
    text: "Pega el comentario o mensaje del cliente y recibe 3 respuestas listas para cerrar la venta o salvar la entrega.",
    icon: MessagesSquare,
    tag: "Ventas",
  },
  {
    href: "/kit/whatsapp",
    kitOnly: true,
    title: "Mensajes de WhatsApp",
    text: "Confirmación, guía, novedades, reparto, entrega y recompra listos para enviar.",
    icon: MessageCircle,
    tag: "Logística",
  },
  {
    href: "/kit/ruta",
    title: "Ruta de 30 días",
    text: "El paso a paso de cero a tu primera venta, con tareas que vas marcando.",
    icon: Route,
    tag: "Plan",
  },
  {
    href: "/kit/progreso",
    title: "Mi progreso",
    text: "Sube tus números cada semana y mira tu evolución.",
    icon: LineChart,
    tag: "Seguimiento",
  },
  {
    href: "/kit/revision",
    title: "Revisión de tienda",
    text: "Envía tu tienda y tu anuncio y recibe feedback del equipo.",
    icon: ClipboardCheck,
    tag: "Acompañamiento",
  },
  {
    href: "/resultados",
    title: "Muro de resultados",
    text: "Comparte tus ventas y mira los resultados verificados de otros alumnos.",
    icon: Trophy,
    tag: "Comunidad",
  },
  {
    href: "/plataformas",
    title: "Plataformas",
    text: "Dropi, Shopify, herramientas de IA y todo lo que usamos en la mentoría.",
    icon: LayoutGrid,
    tag: "Directorio",
  },
];

type StepStatus = "listo" | "actual" | "pendiente";
type Step = {
  n: number;
  title: string;
  text: string;
  icon: typeof Wand2;
  status: StepStatus;
  detail?: string;
  progress?: number;
  primary: { href: string; label: string };
  secondary?: { href: string; label: string };
};

const STATUS_STYLE: Record<StepStatus, { chip: string; label: string }> = {
  listo: { chip: "bg-emerald-50 text-emerald-700", label: "Listo" },
  actual: { chip: "bg-brand text-white", label: "Tu siguiente paso" },
  pendiente: { chip: "bg-zinc-100 text-zinc-500", label: "Pendiente" },
};

export default async function KitPage({ searchParams }: { searchParams: Promise<{ bienvenido?: string; renovado?: string }> }) {
  const { bienvenido, renovado } = await searchParams;
  const { supabase, user, profile, isKitOnly } = await requireKit();
  const tools = isKitOnly ? TOOLS.filter((t) => t.kitOnly) : TOOLS;

  const [points, landings, creatives, scripts, roadmap, orders] = await Promise.all([
    getPointsBalance(supabase, user.id),
    supabase.from("ai_landings").select("id, product", { count: "exact" }).eq("user_id", user.id).eq("status", "listo").order("created_at", { ascending: false }).limit(1),
    supabase.from("ai_creatives").select("id, product, result, done", { count: "exact" }).eq("user_id", user.id).eq("status", "listo").order("created_at", { ascending: false }).limit(1),
    supabase.from("ai_scripts").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "listo"),
    isKitOnly ? Promise.resolve({ count: 0 }) : supabase.from("roadmap_progress").select("task_key", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("cod_orders").select("id", { count: "exact", head: true }).eq("user_id", user.id),
  ]);
  const nOrders = orders.error ? 0 : (orders.count ?? 0);
  const progress = Math.round(((roadmap.count ?? 0) / ROADMAP_KEYS.length) * 100);

  const lastLanding = landings.data?.[0] as { id: string; product: string } | undefined;
  const lastCreatives = creatives.data?.[0] as { id: string; product: string; result: CreativesResult | null; done: Record<string, boolean> } | undefined;
  const nLandings = landings.count ?? 0;
  const nCreatives = creatives.error ? 0 : (creatives.count ?? 0);
  const nScripts = scripts.count ?? 0;
  const creativeProgress = progressOf(lastCreatives?.result, lastCreatives?.done);

  const done = [nLandings > 0 || nCreatives > 0, nLandings > 0, nCreatives > 0 && creativeProgress.done > 0, nOrders > 0];
  const current = done.findIndex((d) => !d);
  const status = (i: number): StepStatus => (done[i] ? "listo" : i === current ? "actual" : "pendiente");

  const steps: Step[] = [
    {
      n: 1,
      title: "Elige un producto ganador",
      text: "Parte de los productos ganadores de la semana y pásalo por las 12 preguntas antes de invertir.",
      icon: ScanSearch,
      status: status(0),
      primary: { href: "/kit/ganadores", label: "Ver productos ganadores" },
      secondary: { href: "/kit/producto", label: "Evaluar un producto" },
    },
    {
      n: 2,
      title: "Crea tu landing",
      text: "Sube la foto y tu oferta: la IA te arma la página completa para Shopify.",
      icon: LayoutTemplate,
      status: status(1),
      detail: nLandings ? `${nLandings} landing${nLandings === 1 ? "" : "s"} lista${nLandings === 1 ? "" : "s"}${lastLanding ? ` · última: ${lastLanding.product}` : ""}` : undefined,
      primary: nLandings && lastLanding ? { href: `/kit/landing/${lastLanding.id}`, label: "Ver mi última landing" } : { href: "/kit/landing", label: "Crear mi landing" },
      secondary: nLandings ? { href: "/kit/landing", label: "Crear otra" } : undefined,
    },
    {
      n: 3,
      title: "Crea tus anuncios",
      text: "Ángulos, imágenes y video listos para hacer gratis con tu cuenta de Google.",
      icon: Megaphone,
      status: status(2),
      detail: lastCreatives ? `${lastCreatives.product}: ${creativeProgress.done} de ${creativeProgress.total} creativos listos` : undefined,
      progress: lastCreatives ? creativeProgress.pct : undefined,
      primary: lastCreatives
        ? { href: `/kit/creativos/${lastCreatives.id}`, label: "Seguir con mis creativos" }
        : { href: lastLanding ? `/kit/creativos?landing=${lastLanding.id}` : "/kit/creativos", label: "Crear mis creativos" },
      secondary: { href: "/kit/video-ia", label: nScripts ? `Guion IA (${nScripts})` : "Guion desde un video ganador" },
    },
    {
      n: 4,
      title: "Lanza, mide y optimiza",
      text: "Sube tu reporte de Dropi para ver tu utilidad real y salvar novedades, y analiza tus campañas con el CPA real.",
      icon: BarChart3,
      status: status(3),
      detail: nOrders ? `${nOrders} pedidos cargados del reporte de Dropi` : undefined,
      primary: { href: "/kit/pedidos", label: "Centro de pedidos" },
      secondary: { href: "/kit/campanas", label: "Analizar campañas" },
    },
  ];
  const completed = done.filter(Boolean).length;
  const firstName = (profile.full_name || "").trim().split(/\s+/)[0];
  const pointsPct = points.allowance ? Math.round(((points.balance ?? 0) / points.allowance) * 100) : 100;

  return (
    <>
      {(bienvenido || renovado) && (
        <div className="mb-6">
          <FormMessage success={bienvenido ? "¡Listo! Tu acceso al Kit COD está activo." : "¡Código activado! Tu acceso se renovó."} />
        </div>
      )}

      <section className="card mb-6 overflow-hidden">
        <div className="bg-gradient-to-br from-brand/15 via-brand/5 to-white p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-wide text-brand uppercase">Kit COD · MakeDrop IA</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{firstName ? `Hola, ${firstName}` : "Tu Kit COD"}</h1>
              <p className="mt-1 max-w-xl text-sm text-zinc-600">
                Sigue el camino: de elegir el producto a lanzar tus anuncios. Vas en <strong className="text-zinc-900">{completed} de {steps.length}</strong> pasos.
              </p>
            </div>
            <div className="w-full rounded-xl border border-zinc-200 bg-white/80 p-3 sm:w-64">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500">
                <Coins className="size-3.5 text-amber-500" /> PUNTOS DE IA
              </p>
              {points.balance === null ? (
                <p className="mt-1 text-lg font-bold">Sin límite</p>
              ) : (
                <>
                  <p className="mt-1 text-lg font-bold tabular-nums">
                    {points.balance} <span className="text-sm font-normal text-zinc-500">de {points.allowance} este mes</span>
                  </p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100">
                    <div className="h-full rounded-full bg-amber-400" style={{ width: `${pointsPct}%` }} />
                  </div>
                  <p className="mt-1.5 text-xs text-zinc-500">Se recargan el día 1 de cada mes.</p>
                </>
              )}
            </div>
          </div>
          <div className="mt-5 flex gap-1.5" aria-hidden>
            {steps.map((s) => (
              <span key={s.n} className={`h-1.5 flex-1 rounded-full ${s.status === "listo" ? "bg-brand" : s.status === "actual" ? "bg-brand/40" : "bg-zinc-200"}`} />
            ))}
          </div>
        </div>
      </section>

      <ol className="mb-10 space-y-3">
        {steps.map(({ n, title, text, icon: Icon, status: st, detail, progress: pr, primary, secondary }) => (
          <li
            key={n}
            className={`card flex flex-col gap-4 p-5 sm:flex-row sm:items-center ${st === "actual" ? "ring-2 ring-brand/40" : ""}`}
          >
            <div className="flex min-w-0 flex-1 items-start gap-4">
              <span
                className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${st === "listo" ? "bg-emerald-50 text-emerald-600" : st === "actual" ? "bg-brand text-white" : "bg-zinc-100 text-zinc-400"}`}
              >
                {st === "listo" ? <CheckCircle2 className="size-5" /> : <Icon className="size-5" />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bold">
                    <span className="text-zinc-400">{n}.</span> {title}
                  </h2>
                  <span className={`chip ${STATUS_STYLE[st].chip}`}>{STATUS_STYLE[st].label}</span>
                </div>
                <p className="mt-0.5 text-sm text-zinc-600">{text}</p>
                {detail && <p className="mt-1 text-xs font-medium text-zinc-500">{detail}</p>}
                {pr !== undefined && (
                  <div className="mt-2 h-1.5 max-w-xs overflow-hidden rounded-full bg-zinc-100">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${pr}%` }} />
                  </div>
                )}
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
              {secondary && (
                <Link href={secondary.href} className="btn btn-secondary btn-sm">
                  {secondary.label}
                </Link>
              )}
              <Link href={primary.href} className={`btn btn-sm ${st === "actual" ? "btn-primary" : "btn-secondary"}`}>
                {primary.label} <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </li>
        ))}
      </ol>

      {isKitOnly ? (
        <section className="card mb-6 flex flex-wrap items-center gap-4 p-5">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Tu acceso al Kit COD</p>
            <p className="text-sm text-zinc-600">
              {profile.access_until ? `Activo hasta el ${formatAccessDate(profile.access_until)}.` : "Activo sin fecha de vencimiento."}
            </p>
          </div>
          <details className="w-full sm:w-auto sm:min-w-80">
            <summary className="cursor-pointer text-sm font-semibold text-brand">¿Tienes un código nuevo? Renueva aquí</summary>
            <div className="mt-3">
              <RenewForm compact />
            </div>
          </details>
        </section>
      ) : (
        <Link href="/kit/ruta" className="card mb-6 flex flex-wrap items-center gap-4 p-5 transition hover:shadow-md">
          <Route className="size-8 text-brand" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Tu Ruta de 30 días</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-100">
              <div className="h-full rounded-full bg-brand" style={{ width: `${progress}%` }} />
            </div>
          </div>
          <span className="text-sm font-bold tabular-nums">{progress}%</span>
        </Link>
      )}

      <h2 className="mb-3 text-lg font-bold">Todas las herramientas</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tools.map(({ href, title, text, icon: Icon, tag }) => (
          <Link key={href} href={href} className="card group flex gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-md">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <Icon className="size-5" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate font-semibold group-hover:text-brand">{title}</h3>
                <span className="chip shrink-0 bg-zinc-100 text-zinc-600">{tag}</span>
              </div>
              <p className="mt-0.5 line-clamp-2 text-sm text-zinc-600">{text}</p>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
