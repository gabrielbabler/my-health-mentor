import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { HealthProfileWizard } from "@/components/health-profile-wizard";
import { getHealthProfile } from "@/lib/services/health-profile";
import { requireMember } from "@/lib/session";

export default async function EditarPerfilPage() {
  const member = await requireMember();
  const profile = await getHealthProfile(member.id);

  return (
    <div className="space-y-4 py-2">
      <div className="flex items-center gap-2">
        <Link
          href="/perfil"
          className="w-9 h-9 rounded-lg bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors"
          aria-label="Voltar para Perfil"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
            Contexto Base do Mentor
          </p>
          <h1 className="text-xl font-bold tracking-tight">Meu Perfil de Saúde</h1>
        </div>
      </div>

      <HealthProfileWizard initialProfile={profile} />
    </div>
  );
}
