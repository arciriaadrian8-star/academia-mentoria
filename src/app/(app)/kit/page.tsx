import {
  Route,
  BarChart3,
  Calculator,
  Clapperboard,
  ClipboardCheck,
  LayoutTemplate,
  LayoutGrid,
  LineChart,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  PackageSearch,
  ScanSearch,
  Sparkles,
  Wand2,
  Trophy,
} from "lucide-react";
import { requireKit } from "@/lib/auth";
import { progressOf, type CreativesResult } from "@/lib/creatives";
import { getPointsBalance, LANDING_TOOL_NAME } from "@/lib/landing";
import { ROADMAP_KEYS } from "@/lib/roadmap";
import { KitHome, type Agent, type Step, type StepStatus, type Tool } from "./KitHome";

const AGENTS: Agent[] = [
  { href: "/kit/ganadores", name: "Cazador de productos", role: "Productos ganadores con datos y estrategia", ask: "¿Qué producto lanzo esta semana y a qué precio?", icon: Trophy, color: "bg-amber-500", live: true },
  { href: "/kit/landing", name: "Arquitecto de landings", role: "Tu página de Shopify completa", ask: "Hazme la landing de este producto con mi oferta 1·2·3.", icon: LayoutTemplate, color: "bg-blue-600", live: true },
  { href: "/kit/video-ia", name: "Guionista de anuncios", role: "Copia lo que funciona de un video ganador", ask: "Mira este anuncio y escríbeme mi guion con prompts.", icon: Wand2, color: "bg-fuchsia-600", live: true },
  { href: "/kit/creativos", name: "Director creativo", role: "Ángulos, imágenes y videos para pautar", ask: "Dame 5 ángulos e imágenes para mi producto.", icon: Megaphone, color: "bg-violet-600", live: true },
  { href: "/kit/respuestas", name: "Cerrador de ventas", role: "Responde comentarios y objeciones", ask: "Un cliente dice que está caro, ¿qué le respondo?", icon: MessagesSquare, color: "bg-emerald-600", live: true },
  { href: "/kit/campanas", name: "Analista de campañas", role: "Decide si escalar, optimizar o apagar", ask: "Con estos números, ¿escalo o apago la campaña?", icon: BarChart3, color: "bg-sky-600" },
  { href: "/kit/pedidos", name: "Jefe de logística", role: "Utilidad real, novedades y entregas", ask: "¿Cuánto gané de verdad y qué pedidos salvo hoy?", icon: PackageSearch, color: "bg-orange-600" },
];

/** Las herramientas con `kitOnly` son las que ven las cuentas «Solo Kit» (acceso con código). */
const TOOLS: Tool[] = [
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
    href: "/kit/video-producto",
    kitOnly: true,
    title: "Creador de videos",
    text: "Escribe tu producto: la IA mira qué anuncios funcionan y te da 3 guiones listos para Flow gratis. Luego edita tu video aquí, sin límite.",
    icon: Clapperboard,
    tag: "Nuevo",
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
    text: "Utilidad real después de cancelados y devoluciones, combos de 2 y 3 unidades, precio ideal y flujo de caja.",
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
    <KitHome
      steps={steps}
      completed={completed}
      firstName={firstName}
      points={points}
      pointsPct={pointsPct}
      isKitOnly={isKitOnly}
      accessUntil={profile.access_until ?? null}
      progress={progress}
      tools={tools}
      agents={AGENTS}
      stats={[
        { label: "Landings creadas", value: nLandings, href: "/kit/landing" },
        { label: "Sets de creativos", value: nCreatives, href: "/kit/creativos" },
        { label: "Guiones IA", value: nScripts, href: "/kit/video-ia" },
        { label: "Pedidos analizados", value: nOrders, href: "/kit/pedidos" },
      ]}
      bienvenido={Boolean(bienvenido)}
      renovado={Boolean(renovado)}
    />
  );
}
