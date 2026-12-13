import crypto from "crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { members, telegramLinkTokens } from "@/db/schema";
import { withMember } from "@/lib/api";

export async function POST() {
  return withMember(async (member) => {
    const botUsername = process.env.TELEGRAM_BOT_USERNAME?.trim().replace(
      /^@/,
      ""
    );
    if (!botUsername) {
      return NextResponse.json(
        {
          error:
            "TELEGRAM_BOT_USERNAME não configurado no servidor.",
        },
        { status: 503 }
      );
    }

    const token = crypto.randomBytes(16).toString("hex");
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await db.insert(telegramLinkTokens).values({
      id: crypto.randomUUID(),
      token,
      memberId: member.id,
      expiresAt,
    });

    return NextResponse.json({
      deepLink: `https://t.me/${botUsername}?start=${token}`,
      expiresAt: expiresAt.toISOString(),
    });
  });
}

export async function DELETE() {
  return withMember(async (member) => {
    await db
      .update(members)
      .set({ telegramChatId: null, updatedAt: new Date() })
      .where(eq(members.id, member.id));

    return NextResponse.json({ unlinked: true });
  });
}
