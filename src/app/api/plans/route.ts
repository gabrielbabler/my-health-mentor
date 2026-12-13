import { NextResponse } from "next/server";
import { withMember } from "@/lib/api";
import { getMemberPlans } from "@/lib/services/plans";

export async function GET() {
  return withMember(async (member) => {
    const plans = await getMemberPlans(member.id);
    return NextResponse.json(plans);
  });
}
