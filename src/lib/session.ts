import crypto from "crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { allowlistEntries, members } from "@/db/schema";
import { normalizeEmail } from "./allowlist";
import { auth } from "./auth";

export type AuthenticatedMember = typeof members.$inferSelect;

export function isLocalDevAuthBypassEnabled(
  nodeEnv = process.env.NODE_ENV,
  bypassFlag = process.env.DEV_BYPASS_AUTH
): boolean {
  return nodeEnv === "development" && bypassFlag !== "false";
}

async function getOrCreateLocalDevMember(): Promise<AuthenticatedMember> {
  const email = normalizeEmail(
    process.env.ADMIN_EMAIL?.trim() || "local@myhealthymentor.dev"
  );

  const [existing] = await db
    .select()
    .from(members)
    .where(eq(members.email, email))
    .limit(1);

  if (existing) {
    return existing;
  }

  await db
    .insert(allowlistEntries)
    .values({
      id: crypto.randomUUID(),
      email,
    })
    .onConflictDoNothing({ target: allowlistEntries.email });

  const [created] = await db
    .insert(members)
    .values({
      id: crypto.randomUUID(),
      name: "Membro Local",
      email,
      emailVerified: true,
      role: "admin",
      timezone: "America/Sao_Paulo",
    })
    .onConflictDoNothing({ target: members.email })
    .returning();

  if (created) {
    return created;
  }

  const [refetched] = await db
    .select()
    .from(members)
    .where(eq(members.email, email))
    .limit(1);

  return refetched;
}

export async function getCurrentMember(): Promise<AuthenticatedMember | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (session?.user?.id) {
    const [member] = await db
      .select()
      .from(members)
      .where(eq(members.id, session.user.id))
      .limit(1);

    if (member) {
      return member;
    }
  }

  if (isLocalDevAuthBypassEnabled()) {
    return getOrCreateLocalDevMember();
  }

  return null;
}

export async function requireMember(): Promise<AuthenticatedMember> {
  const member = await getCurrentMember();
  if (!member) {
    redirect("/login");
  }
  return member;
}
