const NEGATION_BEFORE = /\b(no|not|without|denies|denied|never|none|nothing like|ruled out|nahi|nahin)\b[^.!?\n]{0,28}$/i;

function isNegated(text, index) {
  const before = text.slice(Math.max(0, index - 48), index);
  return NEGATION_BEFORE.test(before);
}

function findNonNegated(text, pattern) {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  const regex = new RegExp(pattern.source, flags);
  let match;
  while ((match = regex.exec(text)) !== null) {
    if (!isNegated(text, match.index)) return match[0];
    if (match[0].length === 0) regex.lastIndex += 1;
  }
  return null;
}

/**
 * Each flag is a warning sign that should change the urgency of a consultation.
 * These are deliberately conservative: a false alarm is safer than a missed emergency.
 */
export const RED_FLAG_RULES = [
  {
    id: 'chest_pain',
    label: 'Chest pain or pressure',
    level: 'emergency',
    pattern:
      /\b(chest (pain|pressure|tightness|heaviness|discomfort)|crushing chest|pain (in|radiating to) (the )?(chest|left arm|jaw)|chest pain spreading)\b/i,
    advice:
      'Call 108 or 112 now and go to the nearest emergency department. Do not drive yourself. A heart or lung emergency needs to be checked in person.',
  },
  {
    id: 'breathing',
    label: 'Difficulty breathing',
    level: 'emergency',
    pattern:
      /\b(can(?:not|'t) breathe|difficulty breathing|trouble breathing|severe shortness of breath|breathless at rest|gasping|choking|blue lips|turning blue)\b/i,
    advice:
      'Call 108 or 112 now. Sit upright, stay calm, and get emergency help. Do not wait for an online answer.',
  },
  {
    id: 'stroke',
    label: 'Possible stroke warning sign',
    level: 'emergency',
    pattern:
      /\b(face droop|drooping (of )?(the )?face|one[- ]sided (weakness|numbness)|slurred speech|sudden confusion|sudden vision loss|(cannot|can't) speak|arm weakness|weakness on one side)\b/i,
    advice:
      'Call 108 or 112 now and note the time symptoms started. Do not give food or drink. Stroke treatment is time-sensitive.',
  },
  {
    id: 'fainting',
    label: 'Fainting or loss of consciousness',
    level: 'emergency',
    pattern: /\b(fainted|fainting|passed out|loss of consciousness|unconscious|unresponsive)\b/i,
    advice:
      'Call 108 or 112 now. If the person is unconscious and breathing, place them on their side. If not breathing normally, start CPR if you are trained.',
  },
  {
    id: 'seizure',
    label: 'Seizure or convulsions',
    level: 'emergency',
    pattern: /\b(seizure|seizures|convulsion|convulsions|epileptic fits|having fits)\b/i,
    advice:
      'Call 108 or 112 now. Protect the person from injury, do not put anything in their mouth, and time the seizure.',
  },
  {
    id: 'severe_headache',
    label: 'Sudden severe headache or meningitis warning sign',
    level: 'emergency',
    pattern:
      /\b(worst headache of my life|thunderclap headache|sudden severe headache|headache with (a )?(stiff neck|confusion)|fever[^.!?\n]{0,80}(stiff neck|neck stiffness|rash that does not fade))\b/i,
    advice:
      'Call 108 or 112 now. A sudden severe headache, stiff neck with fever, or confusion needs emergency assessment.',
  },
  {
    id: 'bleeding',
    label: 'Severe bleeding or vomiting blood',
    level: 'emergency',
    pattern:
      /\b(vomiting blood|blood in vomit|black tarry stools|severe bleeding|heavy bleeding|coughing up blood|bleeding that (will not|won't) stop)\b/i,
    advice:
      'Call 108 or 112 now or go to the nearest emergency department. Apply firm pressure to any external bleeding.',
  },
  {
    id: 'suicidal',
    label: 'Thoughts of self-harm or suicide',
    level: 'emergency',
    specialist: 'Mental Health Professional',
    pattern:
      /\b(suicid(?:e|al)|kill myself|end my life|want to die|don'?t want to live|self[- ]harm|hurt myself|overdos(?:e|ed))\b/i,
    advice:
      'You deserve support right now. Call Tele-MANAS 14416 (24x7) or 112, or go to the nearest emergency department with someone you trust. If you are in immediate danger, call 108 or 112.',
  },
  {
    id: 'anaphylaxis',
    label: 'Severe allergic reaction',
    level: 'emergency',
    pattern:
      /\b(swelling of (the )?(lips|tongue|throat|face)|throat (is )?(closing|tightening)|severe allergic reaction|anaphylaxis)\b/i,
    advice:
      'Call 108 or 112 now. This can worsen quickly. Use an adrenaline auto-injector only if one has been prescribed to you and you know how to use it.',
  },
  {
    id: 'poisoning',
    label: 'Possible poisoning or overdose',
    level: 'emergency',
    pattern: /\b(poisoning|swallowed (a )?(poison|chemical|pills)|took too many (pills|tablets)|overdosed?)\b/i,
    advice:
      'Call 108 or 112 now and keep the container or medicine strip with you. Do not make yourself vomit unless a doctor tells you to.',
  },
  {
    id: 'pregnancy_bleeding',
    label: 'Bleeding or severe pain in pregnancy',
    level: 'emergency',
    pattern: /\b(pregnan\w*[^.!?\n]{0,80}(bleeding|severe (abdominal )?pain|fluid leak|water broke))\b/i,
    advice:
      'Call 108 or 112 or go to the nearest maternity emergency department now. Do not wait for an online assessment.',
  },
  {
    id: 'breathing_urgent',
    label: 'Shortness of breath',
    level: 'urgent',
    pattern: /\b(breathless|breathlessness|shortness of breath|short of breath|winded)\b/i,
    advice:
      'Get a same-day medical review. Go to an emergency department now if you are breathless at rest, cannot finish a sentence, or have chest pain or blue lips.',
  },
  {
    id: 'severe_abdominal',
    label: 'Severe abdominal pain',
    level: 'urgent',
    pattern: /\b(severe abdominal pain|severe stomach pain|rigid abdomen|board[- ]like abdomen|abdomen (is|feels) hard)\b/i,
    advice:
      'Get a same-day medical review. If the pain is severe, the abdomen is hard, or you are vomiting blood, go to an emergency department.',
  },
  {
    id: 'blood_in_urine',
    label: 'Blood in urine',
    level: 'urgent',
    pattern: /\b(blood in (my |the )?urine|pink or red urine|red urine)\b/i,
    advice: 'Arrange a same-day or next-day medical review. Blood in urine needs to be checked, even if it is painless.',
  },
  {
    id: 'dehydration',
    label: 'Signs of dehydration',
    level: 'urgent',
    pattern:
      /\b(not passing urine|no urine for (8|12|24) hours|sunken eyes|very dry mouth|feeling very drowsy|lethargic|dizzy when standing)\b/i,
    advice:
      'Get a same-day medical review. Small frequent sips of oral rehydration solution can help while you arrange care, especially for children and older adults.',
  },
];

export function detectRedFlags(text, { ageMonths = null, severity = 5 } = {}) {
  const source = String(text || '');
  const found = [];

  for (const rule of RED_FLAG_RULES) {
    const matched = findNonNegated(source, rule.pattern);
    if (matched) found.push({ ...rule, matched });
  }

  // A fever in a baby under 3 months is an emergency, even if the parent
  // describes it as mild.
  if (ageMonths !== null && ageMonths < 3) {
    const fever = findNonNegated(source, /\b(fever|high temperature|temperature|chills)\b/i);
    if (fever) {
      found.push({
        id: 'infant_fever',
        label: 'Fever in a baby under 3 months',
        level: 'emergency',
        matched: fever,
        advice:
          'Call 108 or 112 or go to the nearest emergency department now. Fever in a baby under 3 months needs urgent in-person assessment.',
      });
    }
  }

  if (severity >= 9) {
    found.push({
      id: 'severe_pain',
      label: 'Severe symptoms (rated 9–10 out of 10)',
      level: 'urgent',
      matched: 'severity',
      advice: 'Get urgent medical advice today. If you feel very unwell or the symptoms are worsening quickly, go to an emergency department.',
    });
  }

  const seen = new Set();
  const unique = found.filter((flag) => {
    if (seen.has(flag.id)) return false;
    seen.add(flag.id);
    return true;
  });

  return {
    flags: unique,
    redFlags: unique.map((flag) => flag.label),
    hasEmergency: unique.some((flag) => flag.level === 'emergency'),
    hasUrgent: unique.some((flag) => flag.level === 'urgent'),
  };
}
