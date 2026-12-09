import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession, getSettings } from "@/lib/auth";
import { normalizeCode } from "@/lib/accessCodes";
import { AuthCard } from "../AuthCard";
import { ActivateForm } from "./ActivateForm";
import { RenewForm } from "./RenewForm";

export default async function KitAccessPage({ searchParams }: { searchParams: Promise<{ codigo?: string }> }) {
  const { codigo } = await searchParams;
  const code = normalizeCode(codigo) ?? undefined;
  const [{ user, profile }, settings] = await Promise.all([getSession(), getSettings()]);

  if (user && profile) {
    // Los miembros de la academia ya tienen el Kit incluido.
    if (profile.role !== "kit" && profile.active) redirect("/kit");
    return (
      <AuthCard
        settings={settings}
        title={profile.active ? "Renueva tu acceso" : "Activa tu acceso"}
        subtitle={profile.active ? "Escribe tu código nuevo y se suman los días a tu cuenta." : "Escribe el código de la Academia que te dio tu mentor."}
      >
        <RenewForm code={code} />
        {profile.active ? (
          <Link href="/kit" className="btn btn-secondary mt-3 w-full">Ir al Kit COD</Link>
        ) : (
          <Link href="/membresia" className="btn btn-secondary mt-3 w-full">¿No tienes código? Ver planes</Link>
        )}
      </AuthCard>
    );
  }

  return (
    <AuthCard
      settings={settings}
      title="Activa tu Kit COD"
      subtitle="Escribe tu código de acceso y crea tu cuenta. El código sirve una sola vez."
    >
      <ActivateForm code={code} />
      <p className="mt-5 text-center text-sm text-zinc-500">
        ¿Ya activaste tu código?{" "}
        <Link href="/login" className="font-semibold text-brand hover:underline">Inicia sesión</Link>
      </p>
    </AuthCard>
  );
}
