import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession, getSettings } from "@/lib/auth";
import { MAKEDROP, whatsappLink } from "@/lib/makedrop";
import { signOut } from "../actions";
import { AuthCard } from "../AuthCard";

/** Cuenta sin acceso activo: se queda aquí con todas sus opciones (no se la manda a la fuerza a la membresía). */
export default async function PendingPage() {
  const { profile } = await getSession();
  if (!profile) redirect("/login");
  if (profile.active) redirect("/");
  const settings = await getSettings();
  const wa = whatsappLink(MAKEDROP.whatsapp, `Hola Adrián 👋 Creé mi cuenta en MakeDrop IA con el correo ${profile.email}. ¿Me ayudas a activar mi acceso?`);
  const title = profile.pending ? "¡Cuenta creada! 🙌" : profile.role === "kit" ? "Activa tu acceso" : "Cuenta sin acceso";
  const text = profile.pending
    ? "Tu cuenta está pendiente de aprobación. Si eres miembro de la Academia, tu mentor te da acceso en breve. También puedes entrar ya con tu código."
    : profile.role === "kit"
      ? "Tu cuenta todavía no tiene acceso. Entra con el código que te dio tu mentor o elige un plan de la Academia."
      : "Tu cuenta no tiene acceso en este momento. Escríbele a tu mentor para recuperarlo.";
  return (
    <AuthCard settings={settings} title={title}>
      <p className="text-center text-sm text-zinc-600">{text}</p>
      <div className="mt-6 grid gap-2">
        <Link href="/kit-acceso" className="btn btn-primary w-full">Tengo un código de acceso</Link>
        <Link href="/membresia" className="btn btn-secondary w-full">Ver planes de la Academia</Link>
        <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-secondary w-full">Escribir por WhatsApp</a>
        <Link href="/?ver=1" className="btn btn-ghost w-full">Ir a la página principal</Link>
      </div>
      <form action={signOut} className="mt-3">
        <button className="btn btn-ghost w-full text-zinc-500">Cerrar sesión e ingresar con otra cuenta</button>
      </form>
    </AuthCard>
  );
}
