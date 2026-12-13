import { PlansWorkspace } from "@/components/plans-workspace";
import { getHealthProfile } from "@/lib/services/health-profile";
import { getMemberPlans } from "@/lib/services/plans";
import { listPendingProposals } from "@/lib/services/proposals";
import { requireMember } from "@/lib/session";

export default async function PlanosPage() {
  const member = await requireMember();

  const [plans, profile, pendingProposals] = await Promise.all([
    getMemberPlans(member.id),
    getHealthProfile(member.id),
    listPendingProposals(member.id),
  ]);

  return (
    <PlansWorkspace
      hasHealthProfile={Boolean(profile)}
      initialDiet={plans.diet}
      initialTraining={plans.training}
      initialProposals={pendingProposals}
    />
  );
}
