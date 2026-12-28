"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bot,
  Coins,
  Wallet,
  BookOpen,
  Flag,
  BarChart3,
  Calculator,
  Clapperboard,
  ClipboardCheck,
  LayoutDashboard,
  LayoutTemplate,
  LineChart,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  PackageSearch,
  Route,
  ScanSearch,
  Sparkles,
  Trophy,
  Wand2,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string; icon: LucideIcon; badge?: string; full?: boolean };
type Group = { title: string; items: Item[] };

const GROUPS: Group[] = [
  { title: "", items: [{ href: "/kit", label: "Panel", icon: LayoutDashboard }] },
  {
    title: "Investigar",
    items: [
      { href: "/kit/ganadores", label: "Productos ganadores", icon: Trophy, badge: "Top 30" },
      { href: "/kit/ganadores/anuncios", label: "Biblioteca de anuncios", icon: Megaphone, badge: "Nuevo" },
      { href: "/kit/producto", label: "Evaluador de producto", icon: ScanSearch },
    ],
  },
  {
    title: "Crear",
    items: [
      { href: "/kit/landing", label: "Landing con IA", icon: LayoutTemplate },
      { href: "/kit/creativos", label: "Estudio de creativos", icon: Megaphone },
      { href: "/kit/video-producto", label: "Creador de videos", icon: Clapperboard, badge: "Nuevo" },
      { href: "/kit/video-ia", label: "Guion IA desde video", icon: Wand2 },
      { href: "/kit/prompts", label: "Prompts y guiones", icon: Sparkles },
    ],
  },
  {
    title: "Vender",
    items: [
      { href: "/kit/respuestas", label: "Respuestas que venden", icon: MessagesSquare },
      { href: "/kit/whatsapp", label: "Mensajes de WhatsApp", icon: MessageCircle },
    ],
  },
  {
    title: "Medir",
    items: [
      { href: "/kit/finanzas", label: "Dashboard financiero", icon: Wallet, badge: "Nuevo" },
      { href: "/kit/pedidos", label: "Centro de pedidos", icon: PackageSearch },
      { href: "/kit/campanas", label: "Analizador de campañas", icon: BarChart3 },
      { href: "/calculadoras", label: "Calculadoras COD", icon: Calculator },
    ],
  },
  {
    title: "Mi camino",
    items: [
      { href: "/kit/plan-90", label: "Plan de 90 días", icon: Flag, badge: "Nuevo" },
      { href: "/kit/recursos", label: "Recursos", icon: BookOpen },
      { href: "/kit/puntos", label: "Recargar puntos", icon: Coins },
      { href: "/kit/conectar-ia", label: "Conectar con IA", icon: Bot, badge: "Nuevo" },
      { href: "/kit/ruta", label: "Ruta de 30 días", icon: Route, full: true },
      { href: "/kit/progreso", label: "Mi progreso", icon: LineChart, full: true },
      { href: "/kit/revision", label: "Revisión de tienda", icon: ClipboardCheck, full: true },
    ],
  },
];

function isActive(pathname: string, href: string) {
  if (href === "/kit") return pathname === "/kit";
  if (href === "/kit/ganadores" && pathname.startsWith("/kit/ganadores/anuncios")) return false;
  return pathname === href || pathname.startsWith(href + "/");
}

/** Navegación propia del Kit COD: cada herramienta en su sección, como un panel de software. */
export function KitNav({ isKitOnly }: { isKitOnly: boolean }) {
  const pathname = usePathname();
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !(isKitOnly && i.full)) })).filter((g) => g.items.length);
  const flat = groups.flatMap((g) => g.items);

  return (
    <>
      {/* Móvil: barra deslizable */}
      <nav className="-mx-4 mb-5 overflow-x-auto px-4 lg:hidden" aria-label="Secciones del Kit">
        <div className="flex w-max gap-2">
          {flat.map((i) => {
            const active = isActive(pathname, i.href);
            return (
              <Link
                key={i.href}
                href={i.href}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium whitespace-nowrap",
                  active ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 bg-white text-zinc-700",
                )}
              >
                <i.icon className="size-4" /> {i.label}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Escritorio: barra lateral */}
      <aside className="hidden lg:block">
        <nav className="sticky top-24 rounded-2xl bg-[#070B1A] p-3 text-sm text-zinc-300 shadow-lg" aria-label="Secciones del Kit">
          <p className="px-2 pt-1 pb-3 text-xs font-bold tracking-widest text-white uppercase">Kit COD</p>
          {groups.map((g) => (
            <div key={g.title || "panel"} className="mb-3 last:mb-0">
              {g.title && <p className="px-2 pb-1 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">{g.title}</p>}
              {g.items.map((i) => {
                const active = isActive(pathname, i.href);
                return (
                  <Link
                    key={i.href}
                    href={i.href}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition",
                      active ? "bg-white/10 font-semibold text-white" : "hover:bg-white/5 hover:text-white",
                    )}
                  >
                    <i.icon className={cn("size-4 shrink-0", active ? "text-brand" : "text-zinc-500")} />
                    <span className="truncate">{i.label}</span>
                    {i.badge && <span className="ml-auto rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-bold text-white">{i.badge}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}
