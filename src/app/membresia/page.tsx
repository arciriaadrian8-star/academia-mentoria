import { Check, ChevronDown, CreditCard, ExternalLink, Headphones, Lock, MessageCircle, ShieldCheck, Sparkles, X } from "lucide-react";
import { MAKEDROP, whatsappLink } from "@/lib/makedrop";
import { getVideoEmbed } from "@/lib/video";
import { LaunchCountdown } from "./LaunchCountdown";

export const metadata = { title: "MakeDrop IA | Planes de membresía" };

/** Colores de MakeDrop IA (los del logo). */
const NAVY = "#0F1E4A";
const BLUE = "#0A76F2";

/** Lo que incluye cualquier plan. */
const INCLUDED = [
  "Comunidad privada MakeDrop IA en Skool",
  "Plataforma MakeDrop IA con sus herramientas de IA",
  "Clases en vivo donde revisamos tu tienda y tus procesos",
  "Clases de escalado de anuncios",
  "Productos ganadores cada semana",
  "Actualización de módulos cada semana",
];

/** Lo que suma el plan anual. */
const ANNUAL_EXTRAS = [
  "1 llamada 1 a 1 conmigo cada semestre",
  "Soporte 24/7 para tus dudas",
  "Acceso anticipado a los nuevos agentes de IA",
  "Acceso exclusivo a eventos presenciales",
];

/**
 * Planes con pago en Whop (tarjeta, también internacional). Precios en dólares.
 * checkout: enlace del plan en Whop. Si está vacío, el botón lleva a WhatsApp para pedir ese plan.
 */
const PLANS = [
  {
    id: "mensual",
    name: "Mensual",
    price: 24,
    months: 1,
    period: "USD / mes",
    note: "Cobro automático cada mes con tu tarjeta.",
    checkout: "https://whop.com/checkout/plan_TCtvoJbQp3WGF",
    featured: false,
    extras: false,
  },
  {
    id: "trimestral",
    name: "Trimestral",
    price: 59,
    months: 3,
    period: "USD cada 3 meses",
    note: "Pagas cada 3 meses y ahorras frente al plan mensual.",
    checkout: "",
    featured: false,
    extras: false,
  },
  {
    id: "anual",
    name: "Anual",
    price: 99,
    months: 12,
    period: "USD / año",
    note: "Pagas una vez y tienes acceso todo el año.",
    checkout: "https://whop.com/checkout/plan_ItnqYxPrFUrpA",
    featured: true,
    extras: true,
  },
] as const;

const MONTHLY = PLANS[0].price;
const perMonth = (p: (typeof PLANS)[number]) => p.price / p.months;
const savings = (p: (typeof PLANS)[number]) => Math.round((1 - perMonth(p) / MONTHLY) * 100);
const usd = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2).replace(".", ",")}`;

const FAQ = [
  {
    q: "¿Qué plan me conviene?",
    a: "Si estás empezando y quieres probar, el mensual. Si ya decidiste vender en serio, el trimestral te da tiempo para lanzar tus primeros productos pagando menos. El anual es el que más ahorra e incluye las llamadas 1 a 1, el soporte 24/7 y los eventos presenciales.",
  },
  {
    q: "¿Cómo funcionan los planes trimestral y anual?",
    a: "Pagas una sola vez por todo el periodo (3 meses o 12 meses) y tienes acceso completo durante ese tiempo. Sale más barato por mes que el plan mensual.",
  },
  {
    q: "¿Puedo cambiar de plan?",
    a: "Sí. Escríbeme por WhatsApp y te ayudo a pasar al plan que necesites.",
  },
  {
    q: "¿Desde qué países puedo pagar?",
    a: "Desde cualquier país. El pago es con Whop y acepta tarjetas de crédito y débito internacionales.",
  },
  {
    q: "¿Cómo entro después de pagar?",
    a: "Creas tu cuenta en Skool con el mismo correo con el que pagaste, me escribes por WhatsApp y te invito a la comunidad. Abajo están los pasos.",
  },
];

/* eslint-disable @next/next/no-img-element */
export default function MembershipPage() {
  const video = getVideoEmbed(MAKEDROP.video);
  const waLink = whatsappLink(
    MAKEDROP.whatsapp,
    "Hola Adrián 👋 Ya pagué MakeDrop IA en Whop. Mi nombre es ____ y mi correo de Skool es: ____",
  );
  const planWhatsapp = (name: string) => whatsappLink(MAKEDROP.whatsapp, `Hola Adrián 👋 Quiero el plan ${name} de MakeDrop IA. ¿Cómo lo pago?`);
  // El resultado de estudiantes es para la masterclass: aquí solo van los bonos y las preguntas.
  const gallery = MAKEDROP.gallery.filter((img) => !/resultados/i.test(img.alt));

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-2.5 px-4 py-3">
          <img src={MAKEDROP.logo} alt="" className="size-9 rounded-lg object-cover" />
          <span className="truncate font-extrabold tracking-tight" style={{ color: NAVY }}>{MAKEDROP.name}</span>
          <a href="#planes" className="ml-auto shrink-0 rounded-lg px-4 py-2 text-sm font-bold whitespace-nowrap text-white" style={{ background: BLUE }}>
            Ver planes
          </a>
        </div>
      </header>

      <main>
        {/* Encabezado */}
        <section className="relative overflow-hidden px-4 pt-12 pb-10 text-center sm:pt-16">
          <div className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(50rem 24rem at 50% -10%, ${BLUE}1f, transparent 65%)` }} />
          <div className="relative mx-auto max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold" style={{ borderColor: `${BLUE}40`, background: `${BLUE}10`, color: BLUE }}>
              <Sparkles className="size-3.5" /> Membresía MakeDrop IA · Elige tu plan
            </span>
            <h1 className="mt-5 text-4xl leading-tight font-extrabold tracking-tight sm:text-5xl" style={{ color: NAVY }}>
              Vende con dropshipping{" "}
              <span className="relative inline-block" style={{ color: BLUE }}>
                contra entrega
                <svg viewBox="0 0 300 12" className="absolute -bottom-2 left-0 w-full" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M2 9 C 80 2, 220 2, 298 8" stroke={BLUE} strokeWidth="4" fill="none" strokeLinecap="round" />
                </svg>
              </span>{" "}
              con la guía de la Academia
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-slate-600">
              Comunidad, clases en vivo y las herramientas de IA de MakeDrop en un solo lugar. Elige cuánto tiempo quieres entrar.
            </p>
          </div>
        </section>

        {video && (
          <section className="mx-auto mb-10 max-w-3xl px-4">
            <div className="overflow-hidden rounded-2xl bg-black shadow-lg">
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

        {/* Planes */}
        <section id="planes" className="mx-auto max-w-5xl scroll-mt-20 px-4">
          <LaunchCountdown
            minutes={15}
            whatsappUrl={whatsappLink(MAKEDROP.whatsapp, "Hola Adrián 👋 Se me acabó el tiempo del precio de lanzamiento de MakeDrop IA. ¿Todavía queda cupo?")}
          >
            <div className="grid items-stretch gap-4 md:grid-cols-3">
              {PLANS.map((plan) => {
                const save = savings(plan);
                return (
                  <div
                    key={plan.id}
                    className={`relative flex flex-col rounded-3xl border bg-white p-6 ${plan.featured ? "order-first shadow-xl md:order-none md:-my-3 md:py-9" : "border-slate-200 shadow-sm"}`}
                    style={plan.featured ? { borderColor: BLUE, borderWidth: 2 } : undefined}
                  >
                    {plan.featured && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap text-white" style={{ background: BLUE }}>
                        Más elegido
                      </span>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-lg font-extrabold" style={{ color: NAVY }}>{plan.name}</h2>
                      {save > 0 && (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">Ahorra {save}%</span>
                      )}
                    </div>
                    <p className="mt-3 text-5xl font-extrabold tracking-tight" style={{ color: NAVY }}>
                      {usd(plan.price)}
                      <span className="ml-1 text-sm font-medium text-slate-500">{plan.period}</span>
                    </p>
                    <p className="mt-1 h-5 text-sm font-semibold" style={{ color: BLUE }}>
                      {plan.months > 1 ? `Equivale a ${usd(perMonth(plan))} USD al mes` : ""}
                    </p>
                    <p className="mt-2 text-sm text-slate-600">{plan.note}</p>
                    <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                      {plan.months > 1 && (
                        <li className="flex gap-2 font-semibold"><Check className="mt-0.5 size-4 shrink-0" style={{ color: BLUE }} /> Todo lo del plan mensual</li>
                      )}
                      {(plan.months > 1 ? [] : INCLUDED).map((b) => (
                        <li key={b} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" style={{ color: BLUE }} /> {b}</li>
                      ))}
                      {plan.extras &&
                        ANNUAL_EXTRAS.map((b) => (
                          <li key={b} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" style={{ color: BLUE }} /> {b}</li>
                        ))}
                      {plan.months > 1 && !plan.extras && (
                        <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" style={{ color: BLUE }} /> Pagas {usd(perMonth(plan))} al mes en vez de {usd(MONTHLY)}</li>
                      )}
                    </ul>
                    <div className="mt-auto pt-6">
                      {plan.checkout ? (
                        <a
                          href={plan.checkout}
                          className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 font-bold transition hover:brightness-110"
                          style={plan.featured ? { background: BLUE, color: "#fff" } : { background: "#fff", color: NAVY, border: `2px solid ${NAVY}` }}
                        >
                          <CreditCard className="size-4" /> Pagar {usd(plan.price)} USD
                        </a>
                      ) : (
                        <a
                          href={planWhatsapp(plan.name.toLowerCase())}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 font-bold transition hover:bg-slate-50"
                          style={{ color: NAVY, border: `2px solid ${NAVY}` }}
                        >
                          <MessageCircle className="size-4" /> Quiero el plan {plan.name.toLowerCase()}
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </LaunchCountdown>

          {/* Confianza */}
          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {[
              { icon: ShieldCheck, title: "Cancelas cuando quieras", text: "El plan mensual se cancela desde tu cuenta de Whop" },
              { icon: Lock, title: "Pago seguro", text: "Whop · tarjeta de crédito o débito de cualquier país" },
              { icon: Headphones, title: "Soporte en español", text: "Por WhatsApp y en la comunidad de Skool" },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg" style={{ background: `${BLUE}12`, color: BLUE }}>
                  <Icon className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-bold" style={{ color: NAVY }}>{title}</p>
                  <p className="text-xs text-slate-500">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Comparativa */}
        <section className="mx-auto max-w-5xl px-4 py-16">
          <p className="text-center text-sm font-bold tracking-widest uppercase" style={{ color: BLUE }}>Comparativa</p>
          <h2 className="mt-2 text-center text-3xl font-extrabold tracking-tight" style={{ color: NAVY }}>Qué incluye cada plan</h2>
          <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="bg-slate-50 text-left">
                  <th className="p-4 font-semibold text-slate-500">Incluye</th>
                  {PLANS.map((p) => (
                    <th key={p.id} className="p-4 text-center font-extrabold" style={{ color: p.featured ? BLUE : NAVY }}>{p.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...INCLUDED.map((b) => ({ b, annualOnly: false })), ...ANNUAL_EXTRAS.map((b) => ({ b, annualOnly: true }))].map(({ b, annualOnly }) => (
                  <tr key={b} className="border-t border-slate-100">
                    <td className="p-4 text-slate-700">{b}</td>
                    {PLANS.map((p) => (
                      <td key={p.id} className="p-4 text-center">
                        {!annualOnly || p.extras ? (
                          <Check className="mx-auto size-5" style={{ color: BLUE }} />
                        ) : (
                          <X className="mx-auto size-4 text-slate-300" />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="border-t border-slate-200 bg-slate-50 font-bold" style={{ color: NAVY }}>
                  <td className="p-4">Precio por mes</td>
                  {PLANS.map((p) => (
                    <td key={p.id} className="p-4 text-center">{usd(perMonth(p))} USD</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Después de pagar */}
        <section className="mx-auto max-w-3xl px-4">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-extrabold" style={{ color: NAVY }}>¿Ya pagaste? Así entras a la comunidad</h2>
            <ol className="mt-4 space-y-4 text-sm text-slate-700">
              {[
                <><b>Paga tu plan en Whop</b> con el botón de arriba. Usa un correo que revises, porque con ese mismo correo te vamos a invitar.</>,
                <>
                  <b>Crea tu cuenta gratis en Skool</b> con ese mismo correo, si todavía no tienes una.{" "}
                  <a href="https://www.skool.com/signup" target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline" style={{ color: BLUE }}>
                    Crear cuenta en skool.com <ExternalLink className="inline size-3" />
                  </a>
                </>,
                <><b>Escríbeme por WhatsApp</b> con tu nombre y tu correo de Skool. Toca el botón y el mensaje ya sale escrito: solo completa tus datos.</>,
                <><b>Acepta la invitación</b> que te llega a tu correo y entra a la comunidad privada de MakeDrop IA en Skool.</>,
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
          </div>
        </section>

        {gallery.length > 0 && (
          <section className="mx-auto mt-12 max-w-3xl space-y-4 px-4">
            {gallery.map((img) => (
              <img key={img.src} src={img.src} alt={img.alt} loading="lazy" className="w-full rounded-2xl shadow-sm" />
            ))}
          </section>
        )}

        {/* Preguntas */}
        <section className="mx-auto max-w-3xl px-4 py-16">
          <p className="text-center text-sm font-bold tracking-widest uppercase" style={{ color: BLUE }}>Preguntas frecuentes</p>
          <h2 className="mt-2 text-center text-3xl font-extrabold tracking-tight" style={{ color: NAVY }}>Resolvemos tus dudas</h2>
          <div className="mt-8 space-y-3">
            {FAQ.map((f) => (
              <details key={f.q} className="group rounded-2xl border border-slate-200 bg-white">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-semibold" style={{ color: NAVY }}>
                  {f.q}
                  <ChevronDown className="size-5 shrink-0 text-slate-400 transition group-open:rotate-180" />
                </summary>
                <p className="px-5 pb-5 text-sm leading-relaxed text-slate-600">{f.a}</p>
              </details>
            ))}
          </div>
          <div className="mt-10 text-center">
            <a href="#planes" className="inline-flex items-center gap-2 rounded-xl px-6 py-3 font-bold text-white hover:brightness-110" style={{ background: NAVY }}>
              <Check className="size-4" /> Elegir mi plan
            </a>
          </div>
          <p className="mt-10 text-center text-xs text-slate-400">Pagos procesados de forma segura por Whop. Precios en dólares (USD).</p>
        </section>
      </main>
    </div>
  );
}
