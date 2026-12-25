import { CONDITIONS } from './knowledgeBase.js';
import { detectRedFlags } from './redFlags.js';
import { extractReportHighlights } from './reportHighlights.js';

export const DISCLAIMER =
  'MediMe is an educational triage tool, not a doctor. It cannot diagnose you or prescribe medicines. Only a licensed clinician who examines you can decide your diagnosis and treatment. If symptoms are severe or worsening, seek emergency care.';

const URGENCY_RANK = { self_care: 0, routine: 1, urgent: 2, emergency: 3 };

export function maxUrgency(...levels) {
  return levels.filter(Boolean).reduce((best, level) => {
    return (URGENCY_RANK[level] ?? 0) > (URGENCY_RANK[best] ?? 0) ? level : best;
  }, 'self_care');
}

export function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9%]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasKeyword(text, keyword) {
  const normalized = normalizeText(keyword);
  if (!normalized) return false;
  if (normalized.includes(' ')) return text.includes(normalized);
  return new RegExp(`\\b${escapeRegex(normalized)}\\b`).test(text);
}

function matchConditions(text) {
  return CONDITIONS.map((condition, index) => {
    const matched = condition.keywords.filter((keyword) => hasKeyword(text, keyword));
    return { condition, index, score: matched.length, matched };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index);
}

function selectConditions(scored) {
  if (!scored.length) return [];
  const topScore = scored[0].score;
  const threshold = topScore >= 3 ? topScore - 1 : topScore;
  return scored.filter((item) => item.score >= threshold).slice(0, 3);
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

function historyMatch(history, conditionName) {
  if (!Array.isArray(history) || !history.length || !conditionName) return null;
  for (const entry of history) {
    const previous = entry?.result?.possibleConditions || [];
    const same = previous.some((item) => item.name === conditionName);
    if (same) {
      const date = entry.createdAt ? new Date(entry.createdAt) : null;
      const when = date && !Number.isNaN(date.getTime())
        ? date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
        : 'an earlier consultation';
      return `You previously discussed ${conditionName} (${when}); a recurrence or a related problem should be checked.`;
    }
  }
  return null;
}

function genericCondition(urgency) {
  const emergency = urgency === 'emergency';
  return {
    id: 'generic',
    name: emergency ? 'Condition needing emergency assessment' : 'Symptoms that need a clinician’s assessment',
    specialist: emergency ? 'Emergency Medicine' : 'General Physician',
    urgency,
    why: emergency
      ? 'There is a warning sign in what you shared that needs immediate in-person assessment. An online tool cannot safely narrow this down.'
      : 'There is not enough detail in your description to narrow this down safely. A clinician can ask more questions and examine you.',
    tests: ['A clinician will decide what examination or tests are needed based on your symptoms and history.'],
    questions: ['What could be causing these symptoms?', 'Which warning signs should make me go to hospital?'],
    care: emergency
      ? ['Go to the nearest emergency department or call 108 or 112 now.']
      : ['Book an appointment with a general physician and monitor your symptoms.'],
    precautions: ['Seek urgent care if symptoms become severe or new warning signs appear.'],
  };
}

/**
 * Deterministic triage used when no AI provider is configured and as the
 * safety baseline for AI-assisted results.
 */
export function runLocalTriage(input = {}) {
  const symptoms = String(input.symptoms || '');
  const text = normalizeText(symptoms);
  const severity = Math.min(10, Math.max(1, Number(input.severity) || 5));
  const ageMonths = input.profile?.ageMonths ?? null;
  const reports = Array.isArray(input.reports) ? input.reports : [];
  const history = Array.isArray(input.history) ? input.history : [];

  const redFlagResult = detectRedFlags(symptoms, { ageMonths, severity });
  const reportResult = extractReportHighlights(reports);
  const scored = matchConditions(text);
  let selected = selectConditions(scored);

  // A condition can be escalated by specific words even when its base urgency
  // is lower (for example, fever with a UTI).
  let conditionUrgency = 'self_care';
  for (const item of selected) {
    let level = item.condition.urgency;
    if (
      item.condition.escalateKeywords?.some((keyword) => hasKeyword(text, keyword))
    ) {
      level = maxUrgency(level, item.condition.escalatedUrgency || 'urgent');
    }
    conditionUrgency = maxUrgency(conditionUrgency, level);
  }

  let urgency = maxUrgency(
    conditionUrgency,
    reportResult.urgency,
    redFlagResult.hasEmergency ? 'emergency' : null,
    redFlagResult.hasUrgent ? 'urgent' : null,
    severity >= 8 ? 'urgent' : null
  );

  if (redFlagResult.hasEmergency) urgency = 'emergency';

  if (!selected.length) {
    selected = [{ condition: genericCondition(urgency), score: 0, matched: [], index: 0 }];
  }

  const top = selected[0].condition;
  const emergencyFlag = redFlagResult.flags.find((flag) => flag.level === 'emergency');
  const urgentFlag = redFlagResult.flags.find((flag) => flag.level === 'urgent');

  let recommendedSpecialist = top.specialist;
  if (urgency === 'emergency') {
    recommendedSpecialist = emergencyFlag?.specialist || 'Emergency Medicine';
  }

  const previousNote = historyMatch(history, top.name);
  const reportReasons = reportResult.reasons;
  const hasReports = reports.length > 0;

  let summary;
  if (urgency === 'emergency') {
    summary =
      'Your symptoms include at least one warning sign that needs emergency care now. Please do not wait for an online assessment.';
  } else if (urgency === 'urgent') {
    summary =
      'Your symptoms need a medical review within 24 hours. They do not look like an immediate emergency from what you shared, but they should not be left for weeks.';
  } else if (urgency === 'routine') {
    summary =
      'Your symptoms are best reviewed in a routine appointment. There is no emergency warning sign in what you shared, but only a clinician who examines you can decide what is going on.';
  } else {
    summary =
      'Your symptoms may be manageable with self-care, but this is not a diagnosis. Watch for warning signs and see a doctor if things change.';
  }

  if (reportReasons.length) {
    summary += ` Your uploaded report also has ${reportReasons.length === 1 ? 'a value' : 'values'} worth discussing: ${reportReasons.join(' ')}`;
  } else if (reportResult.highlights.length) {
    const count = reportResult.highlights.length;
    summary += ` Your uploaded report also has ${count === 1 ? 'a value' : `${count} values`} worth reviewing with your doctor; they are listed below.`;
  }
  if (previousNote) summary += ` ${previousNote}`;

  let urgencyReason;
  if (urgency === 'emergency') {
    urgencyReason = emergencyFlag
      ? `Warning sign detected: ${emergencyFlag.label}.`
      : `A value in your uploaded report needs emergency medical review.`;
  } else if (urgency === 'urgent') {
    if (redFlagResult.hasUrgent && urgentFlag) urgencyReason = `Warning sign detected: ${urgentFlag.label}.`;
    else if (reportResult.urgency === 'urgent' && reportReasons.length) urgencyReason = reportReasons.join(' ');
    else if (severity >= 8) urgencyReason = `You rated your symptoms ${severity} out of 10.`;
    else urgencyReason = 'Your symptoms or report values need a medical review within 24 hours.';
  } else if (urgency === 'routine') {
    urgencyReason =
      'No emergency warning sign was detected in what you shared, but your symptoms need a clinician’s assessment.';
  } else {
    urgencyReason =
      'No emergency warning sign was detected and the pattern is often mild. This does not rule out a serious problem.';
  }

  const possibleConditions = selected.map((item, index) => {
    const condition = item.condition;
    let likelihood = index === 0 ? 'possible' : 'less_likely';
    if (urgency === 'emergency' || condition.emergency) likelihood = 'needs_exclusion';
    const why =
      index === 0 && previousNote && !condition.why.includes(previousNote)
        ? `${condition.why} ${previousNote}`
        : condition.why;
    return { name: condition.name, likelihood, whyItFits: why };
  });

  const precautions = uniqueStrings(
    [
      ...selected.slice(0, 2).flatMap((item) => item.condition.precautions || []),
      urgency === 'emergency' ? 'Do not drive yourself to hospital; call an ambulance or ask someone to take you.' : null,
      'Seek urgent care if symptoms get worse or new warning signs appear.',
    ].filter(Boolean),
    6
  );

  const suggestedTests = uniqueStrings(
    [
      ...selected.slice(0, 2).flatMap((item) => item.condition.tests || []),
      hasReports && !reportResult.highlights.length
        ? 'Take your uploaded report to the appointment and ask what the marked values mean.'
        : null,
    ].filter(Boolean),
    5
  );

  const doctorQuestions = uniqueStrings(
    [
      ...selected.slice(0, 2).flatMap((item) => item.condition.questions || []),
      previousNote ? 'Could this be a recurrence of the problem discussed earlier?' : null,
      hasReports ? 'Are the values in my uploaded report related to these symptoms?' : null,
    ].filter(Boolean),
    6
  );

  let careNextSteps;
  if (urgency === 'emergency') {
    const emergencyFlags = redFlagResult.flags.filter((flag) => flag.level === 'emergency');
    careNextSteps = uniqueStrings(
      [
        ...emergencyFlags.map((flag) => flag.advice),
        'Call 108 (ambulance) or 112 (all-in-one emergency number) if you have not already. Do not drive yourself.',
        ...selected.slice(0, 1).flatMap((item) => item.condition.care || []),
      ],
      5
    );
  } else {
    careNextSteps = uniqueStrings(
      [
        ...selected.slice(0, 2).flatMap((item) => item.condition.care || []),
        urgency === 'urgent' ? 'Arrange a same-day or next-day appointment.' : null,
        urgency === 'routine' ? `Book a routine appointment with a ${recommendedSpecialist.toLowerCase()}.` : null,
        urgency === 'self_care' ? 'Reassess in 48–72 hours. See a doctor if symptoms worsen or do not improve.' : null,
      ].filter(Boolean),
      6
    );
  }

  return {
    summary,
    urgency,
    urgencyReason,
    possibleConditions,
    redFlags: redFlagResult.redFlags,
    precautions,
    suggestedTests,
    doctorQuestions,
    careNextSteps,
    reportHighlights: reportResult.highlights,
    recommendedSpecialist,
    disclaimer: DISCLAIMER,
    aiStatus: 'demo',
    aiNotice: '',
  };
}
