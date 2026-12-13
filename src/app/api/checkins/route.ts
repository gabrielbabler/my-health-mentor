import { NextRequest, NextResponse } from "next/server";
import { handleRouteError, ServiceError, withMember } from "@/lib/api";
import {
  createWeeklyCheckin,
  listWeeklyCheckins,
} from "@/lib/services/checkins";
import { getTodayDateString } from "@/lib/services/daily-logs";

export async function GET() {
  return withMember(async (member) => {
    const data = await listWeeklyCheckins(member.id);
    return NextResponse.json(data);
  });
}

export async function POST(request: NextRequest) {
  return withMember(async (member) => {
    try {
      const formData = await request.formData();
      const weightRaw = String(formData.get("fastingWeightKg") ?? "")
        .trim()
        .replace(",", ".");
      const weight = Number(weightRaw);
      if (!Number.isFinite(weight) || weight < 25 || weight > 350) {
        throw new ServiceError(400, "Informe um peso em jejum válido (kg).");
      }

      const waistRaw = String(formData.get("waistCm") ?? "")
        .trim()
        .replace(",", ".");
      const waistCm = waistRaw ? Number(waistRaw) : null;
      if (
        waistCm !== null &&
        (!Number.isFinite(waistCm) || waistCm < 40 || waistCm > 220)
      ) {
        throw new ServiceError(400, "Medida de cintura inválida (cm).");
      }

      const checkinDateRaw = String(formData.get("checkinDate") ?? "").trim();
      const checkinDate = /^\d{4}-\d{2}-\d{2}$/.test(checkinDateRaw)
        ? checkinDateRaw
        : getTodayDateString(member.timezone);

      const notes = String(formData.get("notes") ?? "").trim() || null;

      const photoFiles = formData.getAll("photos").filter((v): v is File => {
        return v instanceof File && v.size > 0;
      });
      const angles = formData.getAll("angles").map((v) => String(v));

      const photos: Array<{ bytes: Buffer; angleLabel: string | null }> = [];
      for (let i = 0; i < Math.min(photoFiles.length, 3); i++) {
        const arrayBuf = await photoFiles[i].arrayBuffer();
        photos.push({
          bytes: Buffer.from(arrayBuf),
          angleLabel: angles[i]?.trim() || null,
        });
      }

      const result = await createWeeklyCheckin({
        memberId: member.id,
        checkinDate,
        fastingWeightKg: weight,
        waistCm,
        notes,
        photos,
      });

      return NextResponse.json(result, { status: 201 });
    } catch (error) {
      return handleRouteError(error, "Erro ao salvar Check-in Semanal.");
    }
  });
}
