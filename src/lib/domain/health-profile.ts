import { z } from "zod";

export const primaryGoalValues = [
  "fat_loss",
  "hypertrophy",
  "recomposition",
  "maintenance",
  "conditioning",
] as const;

export const PRIMARY_GOAL_LABELS: Record<
  (typeof primaryGoalValues)[number],
  string
> = {
  fat_loss: "Emagrecimento (Perda de Gordura)",
  hypertrophy: "Hipertrofia (Ganho de Massa)",
  recomposition: "Recomposição Corporal",
  maintenance: "Manutenção",
  conditioning: "Condicionamento Físico",
};

export const biologicalSexValues = ["male", "female", "other"] as const;

export const BIOLOGICAL_SEX_LABELS: Record<
  (typeof biologicalSexValues)[number],
  string
> = {
  male: "Masculino",
  female: "Feminino",
  other: "Outro",
};

export const activityLevelValues = [
  "sedentary",
  "light",
  "moderate",
  "intense",
] as const;

export const ACTIVITY_LEVEL_LABELS: Record<
  (typeof activityLevelValues)[number],
  string
> = {
  sedentary: "Sedentário (escritório)",
  light: "Leve (caminhadas eventuais)",
  moderate: "Moderado (rotina ativa)",
  intense: "Intenso (trabalho físico)",
};

export const experienceLevelValues = [
  "beginner",
  "intermediate",
  "advanced",
] as const;

export const EXPERIENCE_LEVEL_LABELS: Record<
  (typeof experienceLevelValues)[number],
  string
> = {
  beginner: "Iniciante",
  intermediate: "Intermediário",
  advanced: "Avançado",
};

export const trainingLocationValues = ["gym", "home", "both"] as const;

export const TRAINING_LOCATION_LABELS: Record<
  (typeof trainingLocationValues)[number],
  string
> = {
  gym: "Academia",
  home: "Casa",
  both: "Academia e Casa",
};

export const healthProfileSchema = z.object({
  // Step 1: Corpo e Dados Básicos
  age: z.coerce.number().int().min(12).max(110).nullable().optional(),
  biologicalSex: z.enum(biologicalSexValues).nullable().optional(),
  heightCm: z.coerce.number().int().min(100).max(250).nullable().optional(),
  currentWeightKg: z.coerce.number().min(25).max(350).nullable().optional(),
  bodyFatPercent: z.coerce.number().min(3).max(65).nullable().optional(),
  waistCm: z.coerce.number().min(40).max(220).nullable().optional(),

  // Step 2: Objetivo e Prazo
  primaryGoal: z.enum(primaryGoalValues).nullable().optional(),
  targetWeightKg: z.coerce.number().min(25).max(350).nullable().optional(),
  desiredPace: z.string().max(120).optional().default(""),
  motivation: z.string().max(500).optional().default(""),

  // Step 3: Rotina
  wakeTime: z.string().max(20).optional().default(""),
  sleepTime: z.string().max(20).optional().default(""),
  workActivityLevel: z.enum(activityLevelValues).nullable().optional(),
  trainingDaysPerWeek: z.coerce
    .number()
    .int()
    .min(1)
    .max(7)
    .nullable()
    .optional(),
  preferredTrainingTime: z.string().max(60).optional().default(""),
  trainingDurationMinutes: z.coerce
    .number()
    .int()
    .min(15)
    .max(240)
    .nullable()
    .optional(),
  trainingLocation: z.enum(trainingLocationValues).nullable().optional(),
  equipmentNotes: z.string().max(300).optional().default(""),
  mealsPerDay: z.coerce.number().int().min(1).max(8).nullable().optional(),
  mealTimesNote: z.string().max(300).optional().default(""),

  // Step 4: Preferências Alimentares
  allergies: z.string().max(300).optional().default(""),
  dislikedFoods: z.string().max(400).optional().default(""),
  favoriteFoods: z.string().max(500).optional().default(""),
  cookingStyle: z.string().max(200).optional().default(""),
  budgetTier: z.string().max(80).optional().default(""),
  eatingOutFrequency: z.string().max(150).optional().default(""),
  supplements: z.string().max(300).optional().default(""),

  // Step 5: Histórico e Saúde
  experienceLevel: z.enum(experienceLevelValues).nullable().optional(),
  injuriesLimitations: z.string().max(400).optional().default(""),
  cardioPreference: z.string().max(300).optional().default(""),
  communicationToneNote: z.string().max(400).optional().default(""),
  acceptDisclaimer: z.boolean().optional(),
});

export type HealthProfileInput = z.infer<typeof healthProfileSchema>;

export interface HealthProfileDTO extends HealthProfileInput {
  disclaimerAcceptedAt: string | null;
  updatedAt: string | null;
}

export function buildHealthProfileDbValues(input: HealthProfileInput) {
  return {
    age: input.age ?? null,
    biologicalSex: input.biologicalSex ?? null,
    heightCm: input.heightCm ?? null,
    currentWeightKg:
      input.currentWeightKg != null ? input.currentWeightKg.toFixed(2) : null,
    targetWeightKg:
      input.targetWeightKg != null ? input.targetWeightKg.toFixed(2) : null,
    primaryGoal: input.primaryGoal ?? null,
    goalDetails: {
      bodyFatPercent: input.bodyFatPercent ?? null,
      waistCm: input.waistCm ?? null,
      desiredPace: input.desiredPace ?? "",
      motivation: input.motivation ?? "",
    },
    routineDetails: {
      wakeTime: input.wakeTime ?? "",
      sleepTime: input.sleepTime ?? "",
      workActivityLevel: input.workActivityLevel ?? null,
      trainingDaysPerWeek: input.trainingDaysPerWeek ?? null,
      preferredTrainingTime: input.preferredTrainingTime ?? "",
      trainingDurationMinutes: input.trainingDurationMinutes ?? null,
      trainingLocation: input.trainingLocation ?? null,
      equipmentNotes: input.equipmentNotes ?? "",
      mealsPerDay: input.mealsPerDay ?? null,
      mealTimesNote: input.mealTimesNote ?? "",
    },
    dietPreferences: {
      allergies: input.allergies ?? "",
      dislikedFoods: input.dislikedFoods ?? "",
      favoriteFoods: input.favoriteFoods ?? "",
      cookingStyle: input.cookingStyle ?? "",
      budgetTier: input.budgetTier ?? "",
      eatingOutFrequency: input.eatingOutFrequency ?? "",
      supplements: input.supplements ?? "",
    },
    trainingHealthHistory: {
      experienceLevel: input.experienceLevel ?? null,
      injuriesLimitations: input.injuriesLimitations ?? "",
      cardioPreference: input.cardioPreference ?? "",
    },
    communicationToneNote: input.communicationToneNote ?? "",
  };
}

export function mapDbRowToHealthProfileDTO(row: {
  age: number | null;
  biologicalSex: string | null;
  heightCm: number | null;
  currentWeightKg: string | null;
  targetWeightKg: string | null;
  primaryGoal: string | null;
  goalDetails: Record<string, unknown> | null;
  routineDetails: Record<string, unknown> | null;
  dietPreferences: Record<string, unknown> | null;
  trainingHealthHistory: Record<string, unknown> | null;
  communicationToneNote: string | null;
  disclaimerAcceptedAt: Date | null;
  updatedAt: Date | null;
}): HealthProfileDTO {
  const goal = row.goalDetails ?? {};
  const routine = row.routineDetails ?? {};
  const diet = row.dietPreferences ?? {};
  const history = row.trainingHealthHistory ?? {};

  return {
    age: row.age,
    biologicalSex:
      (row.biologicalSex as HealthProfileInput["biologicalSex"]) ?? null,
    heightCm: row.heightCm,
    currentWeightKg: row.currentWeightKg ? Number(row.currentWeightKg) : null,
    targetWeightKg: row.targetWeightKg ? Number(row.targetWeightKg) : null,
    primaryGoal: (row.primaryGoal as HealthProfileInput["primaryGoal"]) ?? null,
    bodyFatPercent:
      typeof goal.bodyFatPercent === "number" ? goal.bodyFatPercent : null,
    waistCm: typeof goal.waistCm === "number" ? goal.waistCm : null,
    desiredPace: typeof goal.desiredPace === "string" ? goal.desiredPace : "",
    motivation: typeof goal.motivation === "string" ? goal.motivation : "",
    wakeTime: typeof routine.wakeTime === "string" ? routine.wakeTime : "",
    sleepTime: typeof routine.sleepTime === "string" ? routine.sleepTime : "",
    workActivityLevel:
      (routine.workActivityLevel as HealthProfileInput["workActivityLevel"]) ??
      null,
    trainingDaysPerWeek:
      typeof routine.trainingDaysPerWeek === "number"
        ? routine.trainingDaysPerWeek
        : null,
    preferredTrainingTime:
      typeof routine.preferredTrainingTime === "string"
        ? routine.preferredTrainingTime
        : "",
    trainingDurationMinutes:
      typeof routine.trainingDurationMinutes === "number"
        ? routine.trainingDurationMinutes
        : null,
    trainingLocation:
      (routine.trainingLocation as HealthProfileInput["trainingLocation"]) ??
      null,
    equipmentNotes:
      typeof routine.equipmentNotes === "string" ? routine.equipmentNotes : "",
    mealsPerDay:
      typeof routine.mealsPerDay === "number" ? routine.mealsPerDay : null,
    mealTimesNote:
      typeof routine.mealTimesNote === "string" ? routine.mealTimesNote : "",
    allergies: typeof diet.allergies === "string" ? diet.allergies : "",
    dislikedFoods:
      typeof diet.dislikedFoods === "string" ? diet.dislikedFoods : "",
    favoriteFoods:
      typeof diet.favoriteFoods === "string" ? diet.favoriteFoods : "",
    cookingStyle:
      typeof diet.cookingStyle === "string" ? diet.cookingStyle : "",
    budgetTier: typeof diet.budgetTier === "string" ? diet.budgetTier : "",
    eatingOutFrequency:
      typeof diet.eatingOutFrequency === "string"
        ? diet.eatingOutFrequency
        : "",
    supplements: typeof diet.supplements === "string" ? diet.supplements : "",
    experienceLevel:
      (history.experienceLevel as HealthProfileInput["experienceLevel"]) ??
      null,
    injuriesLimitations:
      typeof history.injuriesLimitations === "string"
        ? history.injuriesLimitations
        : "",
    cardioPreference:
      typeof history.cardioPreference === "string"
        ? history.cardioPreference
        : "",
    communicationToneNote: row.communicationToneNote ?? "",
    disclaimerAcceptedAt: row.disclaimerAcceptedAt
      ? row.disclaimerAcceptedAt.toISOString()
      : null,
    updatedAt: row.updatedAt ? row.updatedAt.toISOString() : null,
  };
}
