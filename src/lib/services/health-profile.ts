import crypto from "crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { healthProfiles } from "@/db/schema";
import {
  buildHealthProfileDbValues,
  mapDbRowToHealthProfileDTO,
  type HealthProfileDTO,
  type HealthProfileInput,
} from "@/lib/domain/health-profile";

export async function getHealthProfile(
  memberId: string
): Promise<HealthProfileDTO | null> {
  const [row] = await db
    .select()
    .from(healthProfiles)
    .where(eq(healthProfiles.memberId, memberId))
    .limit(1);

  return row ? mapDbRowToHealthProfileDTO(row) : null;
}

export async function upsertHealthProfile(
  memberId: string,
  input: HealthProfileInput
): Promise<{ profile: HealthProfileDTO; created: boolean }> {
  const [existing] = await db
    .select()
    .from(healthProfiles)
    .where(eq(healthProfiles.memberId, memberId))
    .limit(1);

  const values = buildHealthProfileDbValues(input);
  const now = new Date();
  const disclaimerAcceptedAt =
    existing?.disclaimerAcceptedAt ?? (input.acceptDisclaimer ? now : null);

  if (existing) {
    const [updated] = await db
      .update(healthProfiles)
      .set({
        ...values,
        disclaimerAcceptedAt,
        updatedAt: now,
      })
      .where(eq(healthProfiles.memberId, memberId))
      .returning();

    return {
      profile: mapDbRowToHealthProfileDTO(updated),
      created: false,
    };
  }

  const [inserted] = await db
    .insert(healthProfiles)
    .values({
      id: crypto.randomUUID(),
      memberId,
      ...values,
      disclaimerAcceptedAt,
      updatedAt: now,
    })
    .returning();

  return {
    profile: mapDbRowToHealthProfileDTO(inserted),
    created: true,
  };
}
