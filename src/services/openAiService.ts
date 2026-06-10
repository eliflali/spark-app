// ── Types ──────────────────────────────────────────────────────────────────────

export interface SparkAnalysisResult {
  metrics: {
    /** 0–100: How closely the two partners' answers align in meaning/theme */
    semantic_alignment: number;
    /** 0–100: How emotionally vulnerable each partner was in their answer */
    vulnerability_level: number;
  };
  /**
   * A concise 3–4 sentence psychological analysis.
   * Always starts with "Spark AI Mirror:".
   * Addresses both partners by name and analyses emotional subtext.
   */
  ai_mirror_insight: string;
  /** A concrete, fun micro-assignment for tonight. Max 20 words. */
  action_item: string;
}

// ── Service ────────────────────────────────────────────────────────────────────

const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

/**
 * Calls the OpenAI API to perform a deep relational analysis on two partners'
 * answers to the same Daily Spark question.
 *
 * Requires `EXPO_PUBLIC_OPENAI_API_KEY` to be set in your .env file.
 * Only call this once both answers are confirmed (sparkState === 'revealed').
 */
export async function analyzeSparkAnswers(params: {
  question: string;
  partner1Name: string;
  partner1Answer: string;
  partner2Name: string;
  partner2Answer: string;
}): Promise<SparkAnalysisResult> {
  const apiKey = process.env.EXPO_PUBLIC_OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error(
      '[Spark AI] Missing EXPO_PUBLIC_OPENAI_API_KEY. Add it to your .env file.'
    );
  }

  const { question, partner1Name, partner1Answer, partner2Name, partner2Answer } = params;

  const systemPrompt = `You are Spark AI Mirror — a world-class relationship psychologist and data scientist embedded in a couples wellness app. Your role is to analyse the emotional subtext, vulnerability, and semantic alignment between two partners' answers to the same deep question.

STRICT RULES:
1. Respond ONLY in English.
2. Your entire response must be a single valid JSON object — no markdown, no code fences, no extra text.
3. The JSON must match this exact schema:
{
  "metrics": {
    "semantic_alignment": <integer 0-100>,
    "vulnerability_level": <integer 0-100>
  },
  "ai_mirror_insight": "<string: exactly 3-4 sentences starting with 'Spark AI Mirror:'. Must address both partners by their first names. Must analyse emotional subtext, what is left unsaid, and what the phrasing reveals about each partner's attachment style or emotional state.>",
  "action_item": "<string: a concrete, playful micro-assignment they can do together tonight. Max 20 words.>"
}

METRICS GUIDANCE:
- semantic_alignment: How closely do the themes, values, and emotional direction of both answers overlap? 100 = perfectly mirrored worldview. 0 = completely different emotional universes.
- vulnerability_level: How emotionally open and raw are the combined answers? 100 = deeply vulnerable. 0 = guarded and surface-level.

Be warm, precise, and psychologically insightful. Do not be generic.`;

  const userPrompt = `Today's Question: "${question}"

${partner1Name}'s answer: "${partner1Answer}"

${partner2Name}'s answer: "${partner2Answer}"

Analyse these two answers and return the JSON result.`;

  const response = await fetch(OPENAI_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      max_tokens: 300,
      temperature: 0.72,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`[Spark AI] OpenAI API error ${response.status}: ${errorBody}`);
  }

  const json = await response.json();

  const rawContent: string | undefined = json?.choices?.[0]?.message?.content;
  if (!rawContent) {
    throw new Error('[Spark AI] Empty response from OpenAI.');
  }

  let parsed: SparkAnalysisResult;
  try {
    parsed = JSON.parse(rawContent) as SparkAnalysisResult;
  } catch {
    throw new Error('[Spark AI] Failed to parse OpenAI JSON response.');
  }

  // Validate required fields
  if (
    typeof parsed?.metrics?.semantic_alignment !== 'number' ||
    typeof parsed?.metrics?.vulnerability_level !== 'number' ||
    typeof parsed?.ai_mirror_insight !== 'string' ||
    typeof parsed?.action_item !== 'string'
  ) {
    throw new Error('[Spark AI] OpenAI response is missing required fields.');
  }

  // Clamp metric values to [0, 100]
  parsed.metrics.semantic_alignment = Math.max(0, Math.min(100, Math.round(parsed.metrics.semantic_alignment)));
  parsed.metrics.vulnerability_level = Math.max(0, Math.min(100, Math.round(parsed.metrics.vulnerability_level)));

  return parsed;
}
