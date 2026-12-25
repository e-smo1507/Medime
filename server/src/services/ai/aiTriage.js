import { z } from 'zod';
import { env, isAiConfigured } from '../../config/env.js';
import { callChatCompletion, AIProviderError } from './openaiClient.js';
import { buildTriageUserPrompt, TRIAGE_SYSTEM_PROMPT } from './triagePrompt.js';
import { maxUrgency, runLocalTriage } from '../triage/localTriage.js';
import { scrubTriageResult } from '../triage/safety.js';

const conditionSchema = z.object({
  name: z.string().trim().min(2).max(160),
  likelihood: z.enum(['possible', 'less_likely', 'needs_exclusion']),
  whyItFits: z.string().trim().min(2).max(700),
});

const highlightSchema = z.object({
  label: z.string().trim().min(1).max(100),
  value: z.string().trim().min(1).max(80),
  flag: z.enum(['high', 'low', 'normal', 'unknown']).default('unknown'),
  note: z.string().trim().max(500).default(''),
});

const aiTriageSchema = z.object({
  summary: z.string().trim().min(20).max(1400),
  urgency: z.enum(['emergency', 'urgent', 'routine', 'self_care']),
  urgencyReason: z.string().trim().min(3).max(600),
  possibleConditions: z.array(conditionSchema).min(1).max(5),
  redFlags: z.array(z.string().trim().min(1).max(180)).max(10).default([]),
  precautions: z.array(z.string().trim().min(1).max(400)).max(8).default([]),
  suggestedTests: z.array(z.string().trim().min(1).max(400)).max(8).default([]),
  doctorQuestions: z.array(z.string().trim().min(1).max(400)).max(8).default([]),
  careNextSteps: z.array(z.string().trim().min(1).max(400)).max(8).default([]),
  reportHighlights: z.array(highlightSchema).max(12).default([]),
  recommendedSpecialist: z.string().trim().min(2).max(120),
});

export function parseAiResult(raw) {
  let text = String(raw || '').trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) text = fenced[1].trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('The AI response did not contain a JSON object.');
  }
  let parsed;
  try {
    parsed = JSON.parse(text.slice(start, end + 1));
  } catch (error) {
    throw new Error(`The AI response was not valid JSON: ${error.message}`);
  }
  return aiTriageSchema.parse(parsed);
}

function uniqueStrings(items, limit) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    if (typeof item !== 'string') continue;
    const cleaned = item.replace(/\s+/g, ' ').trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= limit) break;
  }
  return out;
}

function mergeHighlights(localHighlights, aiHighlights) {
  const out = [];
  const seen = new Set();
  for (const item of [...(localHighlights || []), ...(aiHighlights || [])]) {
    const key = String(item?.label || '').toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= 12) break;
  }
  return out;
}

/**
 * The AI enriches the deterministic baseline, but the baseline keeps a veto:
 * urgency can only go up, and local red flags can never be removed.
 */
export function mergeAiWithLocal(ai, local) {
  const urgency = maxUrgency(local.urgency, ai.urgency);
  const isEmergency = urgency === 'emergency';
  const redFlags = uniqueStrings([...local.redFlags, ...ai.redFlags], 10);

  let possibleConditions = ai.possibleConditions.length ? ai.possibleConditions : local.possibleConditions;
  if (isEmergency && local.urgency === 'emergency') {
    const localTop = local.possibleConditions[0];
    if (localTop && !possibleConditions.some((item) => item.name === localTop.name)) {
      possibleConditions = [localTop, ...possibleConditions].slice(0, 5);
    }
    possibleConditions = possibleConditions.map((item) => ({
      ...item,
      likelihood: item.likelihood === 'possible' ? 'needs_exclusion' : item.likelihood,
    }));
  }

  const emergencyIntro =
    'Call 108 (ambulance) or 112 (all-in-one emergency number) now, or go to the nearest emergency department. Do not drive yourself.';

  let careNextSteps = ai.careNextSteps.length ? ai.careNextSteps : local.careNextSteps;
  if (isEmergency) {
    careNextSteps = uniqueStrings(
      [
        emergencyIntro,
        ...(local.urgency === 'emergency' ? local.careNextSteps : []),
        ...careNextSteps,
      ],
      6
    );
  }

  return {
    summary: ai.summary || local.summary,
    urgency,
    urgencyReason:
      isEmergency && local.urgency === 'emergency'
        ? local.urgencyReason
        : ai.urgencyReason || local.urgencyReason,
    possibleConditions,
    redFlags,
    precautions: ai.precautions.length ? uniqueStrings([...ai.precautions, ...local.precautions.slice(0, 1)], 8) : local.precautions,
    suggestedTests: ai.suggestedTests.length ? ai.suggestedTests : local.suggestedTests,
    doctorQuestions: ai.doctorQuestions.length ? ai.doctorQuestions : local.doctorQuestions,
    careNextSteps,
    reportHighlights: mergeHighlights(local.reportHighlights, ai.reportHighlights),
    recommendedSpecialist: isEmergency
      ? local.recommendedSpecialist
      : ai.recommendedSpecialist || local.recommendedSpecialist,
    disclaimer: local.disclaimer,
    aiStatus: 'ai',
    aiNotice: '',
  };
}

export function describeAiFailure(error) {
  if (error instanceof AIProviderError) {
    if (error.status === 401 || error.status === 403) {
      return `The AI provider rejected the API key (HTTP ${error.status}). Check OPENAI_API_KEY and the model access on your account. Showing rule-based guidance instead.`;
    }
    if (error.status === 429) {
      return 'The AI provider is rate-limited or out of quota (HTTP 429). Showing rule-based guidance instead.';
    }
    if (error.status === 400 || error.status === 404) {
      const detail = error.providerMessage ? ` ${error.providerMessage}` : '';
      return `The AI provider rejected the request (HTTP ${error.status}).${detail} Check OPENAI_MODEL and the provider settings. Showing rule-based guidance instead.`;
    }
    if (error.status >= 500) {
      return `The AI provider is having trouble (HTTP ${error.status}). Showing rule-based guidance instead.`;
    }
    return `${error.message} Showing rule-based guidance instead.`;
  }
  if (error?.name === 'ZodError') {
    return 'The AI response was incomplete or in the wrong format. Showing rule-based guidance instead.';
  }
  return 'The AI summary could not be generated. Showing rule-based guidance instead.';
}

export async function generateTriage(input) {
  const local = runLocalTriage(input);
  if (!isAiConfigured()) return local;

  try {
    const raw = await callChatCompletion({
      system: TRIAGE_SYSTEM_PROMPT,
      user: buildTriageUserPrompt(input),
    });
    const parsed = parseAiResult(raw);
    const safe = scrubTriageResult(parsed);
    return mergeAiWithLocal(safe, local);
  } catch (error) {
    if (!env.isTest) console.warn('[medime] AI triage fallback:', error.message);
    return { ...local, aiStatus: 'fallback', aiNotice: describeAiFailure(error) };
  }
}
