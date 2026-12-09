import Link from "next/link";
import { ArrowRight, Check, ChevronDown, ExternalLink, Headphones, KeyRound, LayoutDashboard, Lock, LogOut, MessageCircle, ShieldCheck, Sparkles, Tag } from "lucide-react";
import { getSession } from "@/lib/auth";
import { signOut } from "../actions";
import { MAKEDROP, SUCCESS_CASES, whatsappLink } from "@/lib/makedrop";
import { getVideoEmbed } from "@/lib/video";

export const metadata = { title: "MakeDrop IA | Planes de membresía" };

/** Paleta oscura de la página de planes. */
const BG = "#070B1A";
const CARD = "#0E1530";
const BLUE = "#2563EB";

/** Precio normal del plan mensual (USD): los precios tachados son este valor por la cantidad de meses. */
const MONTHLY = 47;

/**
 * Planes con pago en Whop (tarjeta, también internacional).
 * checkout: enlace del plan en Whop. Si está vacío, el botón lleva a WhatsApp para pedir ese plan.
 */
const PLANS = [
  {
    id: "mensual",
    name: "Mensual",
    pitch: "Para empezar y probar el método mes a mes.",
    months: 1,
    price: 47,
    period: "/ mes",
    billed: "Facturado mensual",
    badge: null as null | { text: string; className: string },
    checkout: "https://whop.com/checkout/plan_RZcAIz9pvn5lJ",
    includesTitle: "Lo que incluye",
  },
  {
    id: "trimestral",
    name: "Trimestral",
    pitch: "El tiempo justo para lanzar tus primeros productos con acompañamiento.",
    months: 3,
    price: 118,
    period: "/ 3 meses",
    billed: "Facturado cada 3 meses",
    badge: { text: "🔥 Más popular", className: "bg-[#0B1022] text-white border border-white/15" },
    checkout: "https://whop.com/checkout/plan_kJK8l7uq88Kxm",
    includesTitle: "Todo lo del plan mensual:",
  },
  {
    id: "anual",
    name: "Anual",
    pitch: "Para ir en serio todo el año, con beneficios exclusivos.",
    months: 12,
    price: 238,
    period: "/ año",
    billed: "Facturado anual",
    badge: { text: "💎 Mejor valor", className: "bg-emerald-500 text-white" },
    checkout: "https://whop.com/checkout/plan_GnhhGTh6uCkmh",
    includesTitle: "Todo lo del trimestral, y además:",
  },
];

const INCLUDED = [
  ["6 agentes de IA", " para tu tienda y tus anuncios"],
  ["Clases en vivo", " revisando tu tienda y tus procesos"],
  ["Escalado de anuncios", " paso a paso"],
  ["Productos ganadores", " cada semana, con métricas y estrategia"],
  ["Módulo Dropkiller", " con Juan Vargas, su CEO"],
  ["Tema de Shopify MakeDrop COD", " listo para vender"],
  ["Módulos actualizados", " cada semana y comunidad"],
] as const;

const QUARTER_EXTRA = [["3 meses", " para lanzar y vender con acompañamiento"]] as const;

const ANNUAL_EXTRAS = [
  ["1 llamada 1 a 1 conmigo", " cada semestre"],
  ["Soporte 24/7", " para tus dudas"],
  ["Acceso anticipado", " a los nuevos agentes de IA"],
  ["Eventos presenciales", " exclusivos"],
] as const;

const TOOLS = [
  ["MakeDrop Landing", "Tu landing ganadora con IA: textos, imágenes y archivo para Shopify."],
  ["Estudio de creativos", "Guiones, hooks y prompts para hacer tus anuncios gratis con Gemini y Flow."],
  ["Productos ganadores", "10 productos cada semana con ventas, creativos y estrategia."],
  ["Centro de pedidos", "Sube tu reporte de Dropi y mira tu utilidad real y qué pedidos salvar."],
  ["Respuestas que venden", "Respuestas a objeciones para WhatsApp y comentarios."],
  ["Calculadoras COD", "Utilidad real, combos 1·2·3 y presupuesto de testeo."],
] as const;

const FAQ = [
  {
    q: "¿Tengo un código de descuento, dónde lo uso?",
    a: "Al tocar el botón de tu plan se abre el pago en Whop. Ahí escribes tu código en el campo de cupón y el descuento se aplica antes de pagar.",
  },
  {
    q: "¿Funciona si nunca he vendido nada?",
    a: "Sí. Está pensado para empezar desde cero: la ruta te lleva paso a paso y las herramientas te arman la tienda, la landing y los creativos. En las clases en vivo revisamos tu avance.",
  },
  {
    q: "¿Qué plan me conviene?",
    a: "Si solo quieres conocer, el mensual. El trimestral te da tiempo para lanzar tus primeros productos. El anual suma la llamada 1 a 1, el soporte 24/7 y los eventos presenciales.",
  },
  {
    q: "¿Desde qué países puedo pagar?",
    a: "Desde cualquier país. El pago es con Whop y acepta tarjetas de crédito y débito internacionales.",
  },
  {
    q: "¿Cómo entro después de pagar?",
    a: "Me escribes por WhatsApp con el correo con el que pagaste y te activo el acceso a la plataforma y a la comunidad. Abajo están los pasos.",
  },
];

const usd = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2).replace(".", ",")}`;

function Bullet({ b, rest }: { b: string; rest: string }) {
  return (
    <li className="flex gap-2.5">
      <span className="mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full" style={{ background: BLUE }}>
        <Check className="size-3 text-white" strokeWidth={3} />
      </span>
      <span>
        <b className="text-white">{b}</b>
        {rest}
      </span>
    </li>
  );
}

/* eslint-disable @next/next/no-img-element */
export default async function MembershipPage() {
  const { user, profile } = await getSession();
  const canEnter = Boolean(profile?.active && (profile.role !== "kit" || !profile.access_until || new Date(profile.access_until) > new Date()));
  const video = getVideoEmbed(MAKEDROP.video);
  const waLink = whatsappLink(MAKEDROP.whatsapp, "Hola Adrián 👋 Ya pagué MakeDrop IA en Whop. Mi nombre es ____ y el correo con el que pagué es: ____");
  const questionLink = whatsappLink(MAKEDROP.whatsapp, "Hola Adrián 👋 Tengo una duda antes de entrar a MakeDrop IA:");
  const planWhatsapp = (name: string) => whatsappLink(MAKEDROP.whatsapp, `Hola Adrián 👋 Quiero el plan ${name} de MakeDrop IA. ¿Cómo lo pago?`);

  return (
    <div className="min-h-screen text-slate-300" style={{ background: BG }}>
      <header className="sticky top-0 z-20 border-b border-white/5 backdrop-blur" style={{ background: `${BG}E6` }}>
        <div className="mx-auto flex max-w-6xl items-center gap-2.5 px-4 py-3">
          <img src={MAKEDROP.logo} alt="" className="size-9 rounded-lg object-cover" />
          <span className="truncate font-extrabold tracking-tight text-white">{MAKEDROP.name}</span>
          <nav className="ml-auto flex items-center gap-1 sm:gap-2">
            {user && canEnter && (
              <Link href="/inicio" className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-semibold text-white hover:bg-white/10">
                <LayoutDashboard className="size-4" /> <span className="hidden sm:inline">Ir a mi panel</span>
              </Link>
            )}
            {!canEnter && (
              <Link href="/kit-acceso" className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-semibold text-slate-300 hover:bg-white/10 hover:text-white">
                <KeyRound className="size-4" /> <span className="hidden sm:inline">Tengo un código</span>
              </Link>
            )}
            {user ? (
              <form action={signOut}>
                <button className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-semibold text-slate-300 hover:bg-white/10 hover:text-white">
                  <LogOut className="size-4" /> <span className="hidden sm:inline">Cerrar sesión</span>
                </button>
              </form>
            ) : (
              <Link href="/login" className="rounded-lg px-2.5 py-2 text-sm font-semibold text-slate-300 hover:bg-white/10 hover:text-white">Iniciar sesión</Link>
            )}
            <a href="#planes" className="shrink-0 rounded-lg px-4 py-2 text-sm font-bold whitespace-nowrap text-white" style={{ background: BLUE }}>
              Ver planes
            </a>
          </nav>
        </div>
      </header>

      <main>
        {/* Promesa */}
        <section className="relative overflow-hidden px-4 pt-14 pb-10 text-center sm:pt-20">
          <div className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(48rem 26rem at 50% -8%, ${BLUE}40, transparent 65%)` }} />
          <div className="relative mx-auto max-w-4xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-300">
              <Sparkles className="size-3.5" /> Academia + plataforma con IA para contra entrega
            </span>
            <h1 className="mt-5 text-4xl leading-tight font-extrabold tracking-tight text-white sm:text-6xl">
              Entra a{" "}
              <span className="relative inline-block">
                MakeDrop IA
                <span className="absolute inset-x-0 -bottom-1 h-1.5 rounded-full" style={{ background: BLUE }} />
              </span>{" "}
              y empieza a vender con IA
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-slate-400">
              Comunidad, clases en vivo, productos ganadores, tu tienda lista y 6 agentes de IA que te arman la landing, los creativos y las respuestas.
            </p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a href="#planes" className="inline-flex items-center gap-2 rounded-xl px-7 py-3.5 font-bold text-white shadow-lg shadow-blue-600/30 hover:brightness-110" style={{ background: BLUE }}>
                Quiero entrar <ArrowRight className="size-4" />
              </a>
              <a href="#casos" className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-6 py-3.5 font-semibold text-white hover:bg-white/5">
                Ver resultados de estudiantes
              </a>
            </div>
          </div>
        </section>

        {video && (
          <section className="mx-auto mb-14 max-w-4xl px-4">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl shadow-blue-900/30">
              <div className="aspect-video">
                {video.type === "iframe" ? (
                  <iframe src={video.src} title="Video de MakeDrop IA" className="size-full" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
                ) : (
                  <video src={video.src} controls playsInline className="size-full" />
                )}
              </div>
            </div>
          </section>
        )}

        {/* Módulos */}
        <section className="mx-auto mb-14 max-w-5xl px-4">
          <img src="/membresia/modulos.webp" alt="Academia MakeDrop IA: +15 módulos y +60 clases, paso a paso de la A a la Z" className="w-full rounded-2xl border border-white/10" />
        </section>

        {/* Planes */}
        <section id="planes" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-16">
          <h2 className="text-center text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Elige tu plan</h2>
          <p className="mt-2 text-center text-sm text-slate-400">Precios en dólares. Pago seguro con Whop desde cualquier país.</p>
          <div className="mx-auto mt-4 flex max-w-md items-center justify-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-xs font-semibold text-emerald-300">
            <Tag className="size-3.5 shrink-0" /> ¿Tienes un código? Escríbelo al pagar en Whop y ahorra aún más.
          </div>

          <div className="mt-10 grid items-stretch gap-5 md:grid-cols-3">
            {PLANS.map((plan) => {
              const featured = plan.id === "trimestral";
              const normal = MONTHLY * plan.months;
              const price = plan.price;
              const off = Math.round((1 - price / normal) * 100);
              const monthly = price / plan.months;
              return (
                <div
                  key={plan.id}
                  className={`relative flex flex-col rounded-3xl border p-6 ${featured ? "border-blue-400/60 shadow-2xl shadow-blue-600/30" : "border-white/10"}`}
                  style={{ background: featured ? `linear-gradient(180deg, ${BLUE}, #1E40AF)` : CARD }}
                >
                  {plan.badge && (
                    <span className={`absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap ${plan.badge.className}`}>
                      {plan.badge.text}
                    </span>
                  )}
                  <h3 className="text-xl font-extrabold text-white">{plan.name}</h3>
                  <p className={`mt-1 min-h-10 text-sm ${featured ? "text-blue-100" : "text-slate-400"}`}>{plan.pitch}</p>
                  <p className="mt-4 flex flex-wrap items-baseline gap-x-2 text-white">
                    {off > 0 && <span className={`text-xl font-bold line-through ${featured ? "text-blue-200/80" : "text-slate-500"}`}>{usd(normal)}</span>}
                    <span className="text-5xl font-extrabold tracking-tight">{usd(price)}</span>
                    <span className={featured ? "text-blue-100" : "text-slate-400"}>{plan.period}</span>
                  </p>
                  <p className={`mt-1 text-sm ${featured ? "text-blue-100" : "text-slate-400"}`}>
                    <b className="text-white">{usd(Math.round(monthly * 100) / 100)}</b> / mes · {plan.billed}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {off > 0 ? (
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${featured ? "bg-white text-blue-700" : "bg-emerald-400/15 text-emerald-300"}`}>
                        {off}% de descuento · ahorras {usd(normal - price)}
                      </span>
                    ) : (
                      <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-bold text-slate-300">Precio normal · aplica tu código al pagar</span>
                    )}
                    {featured && <span className="rounded-full bg-amber-300 px-2.5 py-0.5 text-xs font-bold text-amber-950">⭐ Recomendado</span>}
                  </div>
                  {plan.checkout ? (
                    <a
                      href={plan.checkout}
                      className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 font-bold transition ${featured ? "bg-white text-blue-700 hover:bg-blue-50" : "border border-white/15 bg-white/5 text-white hover:bg-white/10"}`}
                    >
                      Elegir {plan.name.toLowerCase()} <ArrowRight className="size-4" />
                    </a>
                  ) : (
                    <a
                      href={planWhatsapp(plan.name.toLowerCase())}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 font-bold transition ${featured ? "bg-white text-blue-700 hover:bg-blue-50" : "border border-white/15 bg-white/5 text-white hover:bg-white/10"}`}
                    >
                      Elegir {plan.name.toLowerCase()} <ArrowRight className="size-4" />
                    </a>
                  )}
                  <div className={`mt-6 border-t pt-5 ${featured ? "border-white/20" : "border-white/10"}`}>
                    <p className="text-sm font-bold text-white">{plan.includesTitle}</p>
                    <ul className={`mt-3 space-y-2.5 text-sm ${featured ? "text-blue-50" : "text-slate-300"}`}>
                      {plan.id !== "anual" && INCLUDED.map(([b, rest]) => <Bullet key={b} b={b} rest={rest} />)}
                      {plan.id === "trimestral" && QUARTER_EXTRA.map(([b, rest]) => <Bullet key={b} b={b} rest={rest} />)}
                      {plan.id === "anual" && ANNUAL_EXTRAS.map(([b, rest]) => <Bullet key={b} b={b} rest={rest} />)}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {[
              { icon: ShieldCheck, title: "Cancelas cuando quieras", text: "Desde tu cuenta de Whop" },
              { icon: Lock, title: "Pago seguro", text: "Whop · tarjeta de crédito o débito de cualquier país" },
              { icon: Headphones, title: "Soporte en español", text: "Por WhatsApp y en la comunidad" },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-3 rounded-2xl border border-white/10 p-4" style={{ background: CARD }}>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 text-blue-300">
                  <Icon className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-white">{title}</p>
                  <p className="text-xs text-slate-400">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Lo que recibes en la plataforma */}
        <section className="mx-auto max-w-6xl px-4 pb-16">
          <p className="text-center text-sm font-bold tracking-widest text-blue-400 uppercase">Dentro de la plataforma</p>
          <h2 className="mt-2 text-center text-3xl font-extrabold tracking-tight text-white">6 agentes de IA que trabajan por ti</h2>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TOOLS.map(([title, text]) => (
              <div key={title} className="rounded-2xl border border-white/10 p-5" style={{ background: CARD }}>
                <p className="font-bold text-white">{title}</p>
                <p className="mt-1 text-sm text-slate-400">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Casos de éxito */}
        <section id="casos" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-16">
          <p className="text-center text-sm font-bold tracking-widest text-blue-400 uppercase">Resultados reales</p>
          <h2 className="mt-2 text-center text-3xl font-extrabold tracking-tight text-white">Lo que están logrando los estudiantes</h2>
          <figure className="mx-auto mt-8 max-w-4xl overflow-hidden rounded-2xl border border-blue-400/30 shadow-2xl shadow-blue-900/30">
            <img src="/membresia/caso-nicolas.png" alt="Caso de éxito: Nicolás, Colombia. Más de 136 millones COP en ventas y 990 pedidos en 17 días" className="w-full" />
            <figcaption className="p-4 text-sm" style={{ background: CARD }}>
              <b className="text-white">Nicolás, Colombia:</b> +136M COP (≈ 35.000 USD) y 990 pedidos en 17 días. Conversación real por WhatsApp.
            </figcaption>
          </figure>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SUCCESS_CASES.map((c) => (
              <div key={c.title} className="overflow-hidden rounded-2xl border border-white/10" style={{ background: CARD }}>
                {c.img && <img src={c.img} alt={c.title} loading="lazy" className="aspect-[4/3] w-full object-cover object-top" />}
                <div className="p-4">
                  <p className="font-bold text-white">{c.title}</p>
                  <p className="mt-1 text-sm text-slate-400">{c.text}</p>
                </div>
              </div>
            ))}
          </div>
          {MAKEDROP.gallery.length > 0 && (
            <div className="mx-auto mt-8 max-w-3xl space-y-4">
              {MAKEDROP.gallery.map((img) => (
                <img key={img.src} src={img.src} alt={img.alt} loading="lazy" className="w-full rounded-2xl border border-white/10" />
              ))}
            </div>
          )}
        </section>

        {/* Después de pagar */}
        <section className="mx-auto max-w-3xl px-4">
          <div className="rounded-3xl border border-white/10 p-6" style={{ background: CARD }}>
            <h2 className="text-lg font-extrabold text-white">¿Ya pagaste? Así entras</h2>
            <ol className="mt-4 space-y-4 text-sm">
              {[
                <><b className="text-white">Paga tu plan en Whop</b> con el botón de arriba (y tu código de descuento si tienes uno). Usa un correo que revises.</>,
                <><b className="text-white">Escríbeme por WhatsApp</b> con tu nombre y ese correo. El mensaje ya sale escrito: solo completa tus datos.</>,
                <><b className="text-white">Te activo el acceso</b> a la plataforma MakeDrop IA y a la comunidad privada. </>,
              ].map((step, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: BLUE }}>{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            <a href={waLink} target="_blank" rel="noopener noreferrer" className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 font-bold text-white hover:brightness-110" style={{ background: BLUE }}>
              <MessageCircle className="size-4" /> Ya pagué: escribir por WhatsApp
            </a>
            <a href={MAKEDROP.skoolUrl} target="_blank" rel="noopener noreferrer" className="mt-3 flex items-center justify-center gap-1 text-xs font-semibold text-blue-300 hover:underline">
              Ver la comunidad en Skool <ExternalLink className="size-3" />
            </a>
          </div>
        </section>

        {/* Preguntas */}
        <section className="mx-auto max-w-3xl px-4 py-16">
          <h2 className="text-center text-3xl font-extrabold tracking-tight text-white">Resolvemos tus dudas</h2>
          <div className="mt-8 space-y-3">
            {FAQ.map((f) => (
              <details key={f.q} className="group rounded-2xl border border-white/10" style={{ background: CARD }}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-semibold text-white">
                  {f.q}
                  <ChevronDown className="size-5 shrink-0 text-slate-500 transition group-open:rotate-180" />
                </summary>
                <p className="px-5 pb-5 text-sm leading-relaxed text-slate-400">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Cierre */}
        <section className="px-4 pb-16">
          <div className="mx-auto max-w-4xl rounded-3xl px-6 py-12 text-center text-white sm:px-12" style={{ background: `linear-gradient(135deg, #0B1A4A 0%, #1E3A8A 55%, ${BLUE} 100%)` }}>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Empieza hoy a vender contra entrega</h2>
            <p className="mx-auto mt-3 max-w-xl text-white/80">¿Dudas sobre qué plan elegir? Escríbeme y te ayudo.</p>
            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a href="#planes" className="inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 font-bold text-blue-800 shadow-lg hover:bg-white/90">
                Elegir mi plan
              </a>
              <a href={questionLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-white/40 px-6 py-3.5 font-semibold text-white hover:bg-white/10">
                <MessageCircle className="size-4" /> Tengo una duda
              </a>
            </div>
          </div>
          <p className="mt-8 text-center text-xs text-slate-500">Pagos procesados de forma segura por Whop. Precios en dólares (USD).</p>
        </section>
      </main>
    </div>
  );
}
