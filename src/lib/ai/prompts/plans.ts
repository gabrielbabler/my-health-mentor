import {
  ACTIVITY_LEVEL_LABELS,
  BIOLOGICAL_SEX_LABELS,
  EXPERIENCE_LEVEL_LABELS,
  PRIMARY_GOAL_LABELS,
  TRAINING_LOCATION_LABELS,
  type HealthProfileDTO,
} from "@/lib/domain/health-profile";

const DIET_SCHEMA_DESCRIPTION = `{
  "title": "string (nome curto do plano em pt-BR)",
  "dailyTargets": {
    "calories": number,
    "proteinG": number,
    "carbsG": number,
    "fatG": number,
    "waterLiters": number,
    "trainingDayNotes": "string opcional (ex: adicionar fruta no pré-treino)"
  },
  "meals": [
    {
      "name": "string (ex: Café da Manhã)",
      "time": "HH:MM",
      "foods": [
        {
          "name": "string",
          "quantity": "string (ex: 150g ou 2 unidades)",
          "calories": number opcional,
          "proteinG": number opcional,
          "carbsG": number opcional,
          "fatG": number opcional
        }
      ],
      "substitutions": ["string (opção prática de troca em pt-BR)"],
      "notes": "string opcional"
    }
  ]
}`;

const TRAINING_SCHEMA_DESCRIPTION = `{
  "title": "string (nome curto da divisão em pt-BR)",
  "weeklySplit": {
    "seg": { "label": "string", "isRestDay": boolean, "estimatedMinutes": number, "exercises": [{ "name": "string", "sets": "4", "reps": "8-10", "restSeconds": 90, "notes": "string opcional" }], "cardioNotes": "string opcional" },
    "ter": { ... },
    "qua": { ... },
    "qui": { ... },
    "sex": { ... },
    "sab": { ... },
    "dom": { ... }
  }
}`;

export function formatHealthProfileForPrompt(profile: HealthProfileDTO): string {
  const lines: string[] = [];

  if (profile.age) lines.push(`- Idade: ${profile.age} anos`);
  if (profile.biologicalSex)
    lines.push(`- Sexo biológico: ${BIOLOGICAL_SEX_LABELS[profile.biologicalSex]}`);
  if (profile.heightCm) lines.push(`- Altura: ${profile.heightCm} cm`);
  if (profile.currentWeightKg)
    lines.push(`- Peso atual: ${profile.currentWeightKg} kg`);
  if (profile.bodyFatPercent)
    lines.push(`- % Gordura estimado: ${profile.bodyFatPercent}%`);
  if (profile.waistCm) lines.push(`- Cintura: ${profile.waistCm} cm`);

  if (profile.primaryGoal)
    lines.push(`- Objetivo principal: ${PRIMARY_GOAL_LABELS[profile.primaryGoal]}`);
  if (profile.targetWeightKg)
    lines.push(`- Peso alvo: ${profile.targetWeightKg} kg`);
  if (profile.desiredPace) lines.push(`- Ritmo desejado: ${profile.desiredPace}`);
  if (profile.motivation) lines.push(`- Motivação: ${profile.motivation}`);

  if (profile.wakeTime || profile.sleepTime) {
    lines.push(
      `- Rotina de sono: acorda ${profile.wakeTime || "?"}, dorme ${profile.sleepTime || "?"}`
    );
  }
  if (profile.workActivityLevel)
    lines.push(
      `- Nível de atividade no trabalho: ${ACTIVITY_LEVEL_LABELS[profile.workActivityLevel]}`
    );
  if (profile.trainingDaysPerWeek)
    lines.push(`- Dias de treino por semana: ${profile.trainingDaysPerWeek}`);
  if (profile.preferredTrainingTime)
    lines.push(`- Horário preferido de treino: ${profile.preferredTrainingTime}`);
  if (profile.trainingDurationMinutes)
    lines.push(`- Duração por treino: ${profile.trainingDurationMinutes} min`);
  if (profile.trainingLocation)
    lines.push(
      `- Local de treino: ${TRAINING_LOCATION_LABELS[profile.trainingLocation]}`
    );
  if (profile.equipmentNotes)
    lines.push(`- Equipamentos disponíveis: ${profile.equipmentNotes}`);
  if (profile.mealsPerDay)
    lines.push(`- Número de refeições por dia: ${profile.mealsPerDay}`);
  if (profile.mealTimesNote)
    lines.push(`- Horários das refeições: ${profile.mealTimesNote}`);

  if (profile.allergies)
    lines.push(`- Alergias/intolerâncias: ${profile.allergies}`);
  if (profile.dislikedFoods)
    lines.push(`- Alimentos que não gosta: ${profile.dislikedFoods}`);
  if (profile.favoriteFoods)
    lines.push(`- Alimentos favoritos: ${profile.favoriteFoods}`);
  if (profile.cookingStyle)
    lines.push(`- Estilo de preparo: ${profile.cookingStyle}`);
  if (profile.budgetTier) lines.push(`- Orçamento: ${profile.budgetTier}`);
  if (profile.eatingOutFrequency)
    lines.push(`- Refeições fora de casa: ${profile.eatingOutFrequency}`);
  if (profile.supplements)
    lines.push(`- Suplementos: ${profile.supplements}`);

  if (profile.experienceLevel)
    lines.push(
      `- Experiência em treino: ${EXPERIENCE_LEVEL_LABELS[profile.experienceLevel]}`
    );
  if (profile.injuriesLimitations)
    lines.push(`- Lesões/limitações: ${profile.injuriesLimitations}`);
  if (profile.cardioPreference)
    lines.push(`- Preferência de cardio: ${profile.cardioPreference}`);

  return lines.length > 0
    ? lines.join("\n")
    : "- Perfil ainda com poucos detalhes preenchidos.";
}

export const PLAN_GENERATION_SYSTEM_PROMPT = `Você é o My Healthy Mentor, um coach brasileiro direto, prático e baseado em evidências de nutrição esportiva e treinamento de força.
Use exclusivamente português do Brasil (pt-BR), alimentos do dia a dia brasileiro (arroz, feijão, frango, ovo, tapioca, aveia, banana, pão francês/integral, patinho, whey, etc.) e unidades métricas (kg, cm, g, kcal, L).
Respeite rigorosamente alergias, alimentos rejeitados, lesões/limitações, local de treino e rotina do membro.
Sempre inclua todas as 7 chaves de semana (seg, ter, qua, qui, sex, sab, dom) no treino, marcando dias sem treino com "isRestDay": true e "exercises": [].`;

export function buildGeneratePlansPrompt(profile: HealthProfileDTO): string {
  return `Gere um Plano Alimentar (dietPlan) e um Plano de Treino semanal (trainingPlan) completos e realistas com base neste Perfil de Saúde:

${formatHealthProfileForPrompt(profile)}

Retorne EXATAMENTE um JSON neste formato:
{
  "dietPlan": ${DIET_SCHEMA_DESCRIPTION},
  "trainingPlan": ${TRAINING_SCHEMA_DESCRIPTION},
  "rationalePtBr": "resumo curto em pt-BR (2-4 frases) explicando as escolhas de calorias, macros e divisão de treino"
}`;
}

export const TEXT_IMPORT_SYSTEM_PROMPT = `Você é o parser inteligente do My Healthy Mentor.
Sua tarefa é ler um texto bruto colado pelo membro (pode ser uma dieta de nutricionista, uma ficha de treino ou uma conversa inteira do Gemini/ChatGPT misturando dieta e treino) e extrair os dados estruturados em português do Brasil (pt-BR).
- Se o texto contiver APENAS dieta, retorne "trainingPlan": null.
- Se o texto contiver APENAS treino, retorne "dietPlan": null.
- Se o texto contiver AMBOS, extraia os dois.
- Se algum número de macro/caloria não estiver explícito, estime de forma realista para alimentos brasileiros.
- Para treino, preencha sempre as 7 chaves (seg, ter, qua, qui, sex, sab, dom), usando "isRestDay": true e "exercises": [] nos dias de descanso.`;

export function buildTextImportPrompt(rawText: string): string {
  return `Analise o texto abaixo e extraia dietPlan e/ou trainingPlan:

"""
${rawText.slice(0, 24000)}
"""

Retorne EXATAMENTE um JSON neste formato:
{
  "dietPlan": ${DIET_SCHEMA_DESCRIPTION} | null,
  "trainingPlan": ${TRAINING_SCHEMA_DESCRIPTION} | null,
  "notesPtBr": "resumo curto em pt-BR do que foi encontrado e de eventuais ajustes/estimativas feitas"
}`;
}
