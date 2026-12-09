import { redirect } from "next/navigation";

/** Solo se entra con código de la Academia: el registro libre lleva a la página del código. */
export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ codigo?: string }> }) {
  const { codigo } = await searchParams;
  redirect(codigo ? `/kit-acceso?codigo=${encodeURIComponent(codigo)}` : "/kit-acceso");
}
