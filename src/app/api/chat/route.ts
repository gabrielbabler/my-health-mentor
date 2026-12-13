import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleRouteError, parseJsonBody, withMember } from "@/lib/api";
import { getMentorThread, sendMentorMessage } from "@/lib/services/mentor";

const postChatSchema = z.object({
  content: z.string().trim().min(1, "Digite uma mensagem.").max(4000),
});

export async function GET() {
  return withMember(async (member) => {
    const messages = await getMentorThread(member.id);
    return NextResponse.json({ messages });
  });
}

export async function POST(request: NextRequest) {
  return withMember(async (member) => {
    const body = await parseJsonBody(request, postChatSchema);
    if (!body.ok) return body.response;

    try {
      const result = await sendMentorMessage({
        memberId: member.id,
        channel: "web",
        content: body.data.content,
      });
      return NextResponse.json(result, { status: 201 });
    } catch (error) {
      return handleRouteError(error, "Erro ao enviar mensagem ao Mentor.");
    }
  });
}
