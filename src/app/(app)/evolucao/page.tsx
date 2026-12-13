import { EvolucaoWorkspace } from "@/components/evolucao-workspace";
import { listWeeklyCheckins } from "@/lib/services/checkins";
import { getTodayDateString } from "@/lib/services/daily-logs";
import { requireMember } from "@/lib/session";

export default async function EvolucaoPage() {
  const member = await requireMember();
  const [{ checkins, trends }, todayDate] = await Promise.all([
    listWeeklyCheckins(member.id),
    Promise.resolve(getTodayDateString(member.timezone)),
  ]);

  return (
    <EvolucaoWorkspace
      initialCheckins={checkins}
      initialTrends={trends}
      todayDate={todayDate}
    />
  );
}
