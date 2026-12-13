import { z } from "zod";

export const foodItemSchema = z.object({
  name: z.string().min(1),
  quantity: z.string().min(1),
  calories: z.coerce.number().min(0).optional(),
  proteinG: z.coerce.number().min(0).optional(),
  carbsG: z.coerce.number().min(0).optional(),
  fatG: z.coerce.number().min(0).optional(),
});

export const mealSchema = z.object({
  name: z.string().min(1),
  time: z.string().optional().default(""),
  foods: z.array(foodItemSchema).min(1),
  substitutions: z.array(z.string()).optional().default([]),
  notes: z.string().optional().default(""),
});

export const dailyTargetsSchema = z.object({
  calories: z.coerce.number().min(800).max(8000),
  proteinG: z.coerce.number().min(0).max(500),
  carbsG: z.coerce.number().min(0).max(1000),
  fatG: z.coerce.number().min(0).max(300),
  waterLiters: z.coerce.number().min(0.5).max(12).optional().default(3),
  trainingDayNotes: z.string().optional().default(""),
});

export const dietPlanPayloadSchema = z.object({
  title: z.string().min(1).max(160),
  dailyTargets: dailyTargetsSchema,
  meals: z.array(mealSchema).min(1),
});

export type DietPlanPayload = z.infer<typeof dietPlanPayloadSchema>;
export type MealItem = z.infer<typeof mealSchema>;
export type FoodItem = z.infer<typeof foodItemSchema>;

export const WEEKDAYS = [
  "seg",
  "ter",
  "qua",
  "qui",
  "sex",
  "sab",
  "dom",
] as const;

export type WeekdayKey = (typeof WEEKDAYS)[number];

export const WEEKDAY_LABELS: Record<WeekdayKey, string> = {
  seg: "Seg",
  ter: "Ter",
  qua: "Qua",
  qui: "Qui",
  sex: "Sex",
  sab: "Sáb",
  dom: "Dom",
};

export const WEEKDAY_FULL_LABELS: Record<WeekdayKey, string> = {
  seg: "Segunda-feira",
  ter: "Terça-feira",
  qua: "Quarta-feira",
  qui: "Quinta-feira",
  sex: "Sexta-feira",
  sab: "Sábado",
  dom: "Domingo",
};

export const exerciseSchema = z.object({
  name: z.string().min(1),
  sets: z.string().min(1),
  reps: z.string().min(1),
  restSeconds: z.coerce.number().int().min(0).max(600).optional(),
  notes: z.string().optional().default(""),
});

export const trainingDaySchema = z.object({
  label: z.string().min(1),
  isRestDay: z.boolean().default(false),
  estimatedMinutes: z.coerce.number().int().min(0).max(240).optional(),
  exercises: z.array(exerciseSchema).optional().default([]),
  cardioNotes: z.string().optional().default(""),
});

export const weeklySplitSchema = z.object({
  seg: trainingDaySchema,
  ter: trainingDaySchema,
  qua: trainingDaySchema,
  qui: trainingDaySchema,
  sex: trainingDaySchema,
  sab: trainingDaySchema,
  dom: trainingDaySchema,
});

export const trainingPlanPayloadSchema = z.object({
  title: z.string().min(1).max(160),
  weeklySplit: weeklySplitSchema,
});

export type TrainingPlanPayload = z.infer<typeof trainingPlanPayloadSchema>;
export type TrainingDay = z.infer<typeof trainingDaySchema>;
export type ExerciseItem = z.infer<typeof exerciseSchema>;

export const parsedImportResultSchema = z.object({
  dietPlan: dietPlanPayloadSchema.nullable().optional(),
  trainingPlan: trainingPlanPayloadSchema.nullable().optional(),
  notesPtBr: z.string().optional().default(""),
});

export type ParsedImportResult = z.infer<typeof parsedImportResultSchema>;

export const generatedPlansResultSchema = z.object({
  dietPlan: dietPlanPayloadSchema,
  trainingPlan: trainingPlanPayloadSchema,
  rationalePtBr: z.string().optional().default(""),
});

export type GeneratedPlansResult = z.infer<typeof generatedPlansResultSchema>;

export function getWeekdayKey(date: Date = new Date()): WeekdayKey {
  const short = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone: "America/Sao_Paulo",
  })
    .format(date)
    .toLowerCase();

  switch (short) {
    case "mon":
      return "seg";
    case "tue":
      return "ter";
    case "wed":
      return "qua";
    case "thu":
      return "qui";
    case "fri":
      return "sex";
    case "sat":
      return "sab";
    default:
      return "dom";
  }
}

export function createEmptyTrainingDay(label = "Descanso", isRestDay = true): TrainingDay {
  return {
    label,
    isRestDay,
    estimatedMinutes: isRestDay ? 0 : 60,
    exercises: [],
    cardioNotes: "",
  };
}
