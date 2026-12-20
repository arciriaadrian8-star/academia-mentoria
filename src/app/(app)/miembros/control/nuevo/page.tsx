import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { FormMessage } from "@/components/FormMessage";
import { PageHeader } from "@/components/PageHeader";
import { SubmitButton } from "@/components/SubmitButton";
import { createAcademyMember } from "../actions";
import { MemberFields } from "../MemberFields";

export default async function NewAcademyMemberPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  await requireAdmin();
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/miembros/control" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
        <ArrowLeft className="size-4" /> Control de membresías
      </Link>
      <PageHeader
        title="Agregar alumno"
        description="Si ya tiene cuenta del Kit COD con ese correo, se vincula sola y su acceso queda hasta la fecha de pago + 3 días."
      />
      {error && <div className="mb-4"><FormMessage error={error} /></div>}
      <form action={createAcademyMember} className="card grid gap-4 p-6 sm:grid-cols-2">
        <MemberFields />
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="first_payment" defaultChecked className="accent-brand" />
          Registrar el primer pago en su historial
        </label>
        <div className="sm:col-span-2">
          <SubmitButton pendingText="Guardando...">Agregar alumno</SubmitButton>
        </div>
      </form>
    </div>
  );
}
