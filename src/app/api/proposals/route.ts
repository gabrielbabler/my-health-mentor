import { NextResponse } from "next/server";
import { withMember } from "@/lib/api";
import { listPendingProposals } from "@/lib/services/proposals";

export async function GET() {
  return withMember(async (member) => {
    const proposals = await listPendingProposals(member.id);
    return NextResponse.json({ proposals });
  });
}
