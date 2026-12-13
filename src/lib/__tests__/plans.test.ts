import { describe, expect, it } from "vitest";
import { extractJsonFromText } from "../ai/json";
import {
  dietPlanPayloadSchema,
  getWeekdayKey,
  trainingPlanPayloadSchema,
} from "../domain/plans";

describe("extractJsonFromText", () => {
  it("extracts JSON from markdown code fences", () => {
    const raw = "Aqui está o plano:\n```json\n{\"ok\":true,\"value\":42}\n```\nPronto!";
    expect(extractJsonFromText(raw)).toBe('{"ok":true,"value":42}');
  });

  it("extracts JSON from prose without fences", () => {
    const raw = 'Resultado final: {"title":"Dieta"} espero que ajude.';
    expect(extractJsonFromText(raw)).toBe('{"title":"Dieta"}');
  });
});

describe("plan domain schemas", () => {
  it("validates a structured diet plan payload", () => {
    const parsed = dietPlanPayloadSchema.safeParse({
      title: "Hipertrofia Limpa",
      dailyTargets: {
        calories: 2400,
        proteinG: 170,
        carbsG: 260,
        fatG: 70,
        waterLiters: 3.5,
      },
      meals: [
        {
          name: "Almoço",
          time: "12:30",
          foods: [{ name: "Peito de frango grelhado", quantity: "180g" }],
          substitutions: ["180g de patinho moído"],
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it("validates a 7-day training plan payload", () => {
    const day = { label: "Descanso", isRestDay: true, exercises: [] };
    const parsed = trainingPlanPayloadSchema.safeParse({
      title: "ABC 5x",
      weeklySplit: {
        seg: {
          label: "Peito e Tríceps",
          isRestDay: false,
          estimatedMinutes: 60,
          exercises: [
            { name: "Supino Reto", sets: "4", reps: "8-10", restSeconds: 90 },
          ],
        },
        ter: day,
        qua: day,
        qui: day,
        sex: day,
        sab: day,
        dom: day,
      },
    });
    expect(parsed.success).toBe(true);
  });

  it("maps dates to PT-BR weekday keys", () => {
    const sunday = new Date("2026-12-13T15:00:00Z"); // Sunday in America/Sao_Paulo
    expect(getWeekdayKey(sunday)).toBe("dom");
  });
});
