import { GoogleGenAI } from '@google/genai';
import type { SnapAnalysisResult } from '../nutrition/types.ts';

function getClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'AI meal analysis and coach require a configured GEMINI_API_KEY in Settings > Secrets.'
    );
    (err as Error & { status?: number }).status = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getUpstreamErrorMessage(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; message?: string };
  const msg = errObj?.message || 'Unable to reach AI nutrition service right now.';
  const status = typeof errObj?.status === 'number' && errObj.status >= 400 ? errObj.status : 502;
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 503,
      message:
        'Please verify your GEMINI_API_KEY in Settings > Secrets and try again.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return {
      status: 429,
      message: 'AI rate limit reached. Please wait a moment and try again.',
    };
  }
  return { status, message: msg };
}

export async function analyzeMealWithAI(input: {
  text?: string;
  imageBase64?: string;
  mimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
  dietPreference?: string;
}): Promise<SnapAnalysisResult> {
  const ai = getClient();

  const contentBlocks: Array<
    | { type: 'image'; mime_type: string; data: string }
    | { type: 'text'; text: string }
  > = [];

  if (input.imageBase64 && input.mimeType) {
    contentBlocks.push({
      type: 'image',
      mime_type: input.mimeType,
      data: input.imageBase64,
    });
  }

  const desc = input.text?.trim() || 'Analyze the meal shown in this photo.';
  contentBlocks.push({
    type: 'text',
    text: `Identify every distinct food item, estimate portion size (use familiar Indian katori/roti/piece or standard grams where appropriate), calories, protein, carbs, fat, and fiber in grams. Provide a short practical tip tailored to a ${input.dietPreference || 'balanced'} diet. Input: ${desc}`,
  });

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a careful nutrition estimation assistant specializing in Indian and global home-cooked meals. Return realistic approximate nutrition estimates only (never medical diagnoses). Keep labels concise and clear.',
      input: contentBlocks,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            mealTitle: { type: 'string' },
            healthScore: { type: 'integer' },
            healthLabel: { type: 'string' },
            summary: { type: 'string' },
            tip: { type: 'string' },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  servingLabel: { type: 'string' },
                  calories: { type: 'number' },
                  proteinG: { type: 'number' },
                  carbsG: { type: 'number' },
                  fatG: { type: 'number' },
                  fiberG: { type: 'number' },
                },
                required: [
                  'name',
                  'servingLabel',
                  'calories',
                  'proteinG',
                  'carbsG',
                  'fatG',
                  'fiberG',
                ],
              },
            },
          },
          required: ['mealTitle', 'healthScore', 'healthLabel', 'summary', 'tip', 'items'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new Error('AI returned an empty meal breakdown. Please try again.');
    }

    const parsed = JSON.parse(rawText) as {
      mealTitle: string;
      healthScore: number;
      healthLabel: string;
      summary: string;
      tip: string;
      items: Array<{
        name: string;
        servingLabel: string;
        calories: number;
        proteinG: number;
        carbsG: number;
        fatG: number;
        fiberG: number;
      }>;
    };

    const items = (parsed.items || []).slice(0, 12).map((item) => ({
      name: String(item.name || 'Food item').slice(0, 80),
      servingLabel: String(item.servingLabel || '1 serving').slice(0, 60),
      calories: Math.max(0, Math.round(Number(item.calories) || 0)),
      proteinG: Math.max(0, Math.round((Number(item.proteinG) || 0) * 10) / 10),
      carbsG: Math.max(0, Math.round((Number(item.carbsG) || 0) * 10) / 10),
      fatG: Math.max(0, Math.round((Number(item.fatG) || 0) * 10) / 10),
      fiberG: Math.max(0, Math.round((Number(item.fiberG) || 0) * 10) / 10),
    }));

    const totals = items.reduce(
      (acc, item) => ({
        calories: acc.calories + item.calories,
        proteinG: Math.round((acc.proteinG + item.proteinG) * 10) / 10,
        carbsG: Math.round((acc.carbsG + item.carbsG) * 10) / 10,
        fatG: Math.round((acc.fatG + item.fatG) * 10) / 10,
        fiberG: Math.round((acc.fiberG + item.fiberG) * 10) / 10,
      }),
      { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 }
    );

    return {
      mealTitle: String(parsed.mealTitle || 'Analyzed Meal').slice(0, 80),
      healthScore: Math.max(1, Math.min(10, Math.round(Number(parsed.healthScore) || 7))),
      healthLabel: String(parsed.healthLabel || 'Balanced estimate').slice(0, 60),
      summary: String(parsed.summary || '').slice(0, 320),
      tip: String(parsed.tip || '').slice(0, 280),
      items,
      totals,
    };
  } catch (error) {
    const mapped = getUpstreamErrorMessage(error);
    const out = new Error(mapped.message);
    (out as Error & { status?: number }).status = mapped.status;
    throw out;
  }
}

export async function chatWithCoachAI(input: {
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  userMessage: string;
  contextSummary: string;
}): Promise<string> {
  const ai = getClient();

  const recent = input.history.slice(-8);
  const transcript = recent
    .map((m) => `${m.role === 'user' ? 'User' : 'Coach'}: ${m.content}`)
    .join('\n');

  const prompt = transcript
    ? `Recent conversation:\n${transcript}\n\nUser: ${input.userMessage}`
    : input.userMessage;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are a warm, practical everyday nutrition coach specializing in Indian and global home-cooked meals. Give concise, actionable advice (usually 3–5 short sentences or 3 crisp bullets) tailored to the user's daily numbers below. Remind users to consult a registered dietitian or doctor for medical conditions. Never claim to diagnose or prescribe.\n\nToday's snapshot:\n${input.contextSummary}`,
      input: prompt,
      store: false,
      generation_config: { thinking_level: 'low' },
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      throw new Error('Coach returned an empty reply. Please try again.');
    }
    return reply;
  } catch (error) {
    const mapped = getUpstreamErrorMessage(error);
    const out = new Error(mapped.message);
    (out as Error & { status?: number }).status = mapped.status;
    throw out;
  }
}
