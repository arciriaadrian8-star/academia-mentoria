import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession, getSettings } from "@/lib/auth";
import { MakeDropHome } from "./MakeDropHome";

export const metadata: Metadata = {
  title: "MakeDrop IA | Tu landing ganadora para Shopify con IA",
  description:
    "Sube la foto de tu producto y tu oferta: MakeDrop IA te arma título, descripción, preguntas frecuentes e imágenes vendedoras listas para Shopify. Hecho para contra entrega en Latinoamérica.",
};

/** Portada: quien tiene acceso entra a la academia; los demás ven la página de MakeDrop IA. */
export default async function Home({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { ver } = await searchParams;
  const [{ user, profile }, settings] = await Promise.all([getSession(), getSettings()]);
  // Con acceso activo entra a su panel; sin acceso puede ver la página normal (y desde ahí activar o salir).
  if (user && profile?.active) redirect("/mentoria");
  // Sin acceso: al iniciar sesión va a sus opciones; con «?ver=1» puede ver la página normal.
  if (user && ver !== "1") redirect("/pendiente");
  return <MakeDropHome logo={settings.logo_url} signedIn={Boolean(user)} />;
}
