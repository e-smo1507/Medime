import { DISCLAIMER } from './localTriage.js';

const DOSE_PATTERN = /\b\d+(?:\.\d+)?\s*(?:mg|mcg|µg|ug|g|ml|iu)\b/i;
const DRUG_FORM_PATTERN = /\b(?:tablet|capsule|syrup|injection|ointment|drops|inhaler|inhalers)\b/i;
const DIRECT_INSTRUCTION_PATTERN =
  /\b(?:start|take|stop|begin|increase|decrease|use|apply)\s+(?:a\s+|the\s+|one\s+|two\s+)?(?:course\s+of\s+)?(?:medicine|medication|tablet|capsule|antibiotic|painkiller|drug|inhaler|inhalers|syrup|injection|ointment|drops)\b/i;
const PRESCRIBE_PATTERN = /\b(?:i|we)\s+(?:prescribe|recommend|suggest)\b[^.!?\n]{0,100}\b(?:mg|tablet|capsule|medicine|drug|antibiotic)\b/i;
const FREQUENCY_PATTERN = /\b(?:once|twice|thrice|two times|three times|\d+\s*times)\s*(?:a|per)\s*day\b/i;

// Specific medicine names are never needed in a triage summary. The list is
// intentionally about common examples, not a complete pharmacology database:
// the prompt already tells the model not to name any medicine.
const DRUG_NAMES = [
  'paracetamol',
  'acetaminophen',
  'ibuprofen',
  'aspirin',
  'diclofenac',
  'naproxen',
  'azithromycin',
  'amoxicillin',
  'augmentin',
  'cefixime',
  'ceftriaxone',
  'doxycycline',
  'ciprofloxacin',
  'levofloxacin',
  'metronidazole',
  'ivermectin',
  'hydroxychloroquine',
  'oseltamivir',
  'cetirizine',
  'loratadine',
  'montelukast',
  'salbutamol',
  'albuterol',
  'budesonide',
  'prednisolone',
  'dexamethasone',
  'metformin',
  'glimepiride',
  'insulin',
  'atorvastatin',
  'rosuvastatin',
  'amlodipine',
  'telmisartan',
  'losartan',
  'ramipril',
  'atenolol',
  'metoprolol',
  'pantoprazole',
  'omeprazole',
  'ranitidine',
  'domperidone',
  'ondansetron',
  'loperamide',
  'dextromethorphan',
  'codeine',
  'tramadol',
  'morphine',
  'warfarin',
  'heparin',
  'clopidogrel',
  'levothyroxine',
  'thyroxine',
  'folic acid',
  'iron tablet',
  'ferrous',
  'calcium supplement',
  'vitamin d supplement',
  'sertraline',
  'fluoxetine',
  'escitalopram',
  'alprazolam',
  'diazepam',
  'amitriptyline',
  'gabapentin',
  'pregabalin',
  'sildenafil',
  'tadalafil',
  'hydrocortisone',
  'clotrimazole',
  'fluconazole',
  'acyclovir',
  'oseltamivir',
];

const DRUG_NAME_PATTERN = new RegExp(`\\b(?:${DRUG_NAMES.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'i');

const SAFE_LINES = {
  careNextSteps:
    'A licensed doctor will decide whether any medicine is needed. Do not start, stop or change any medicine on your own.',
  precautions: 'Do not start, stop or change any medicine without your doctor’s advice.',
  default: 'Medicine decisions are for a licensed doctor who has examined you.',
};

export function cleanText(value, maxLength = 1200) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function hasPrescriptionCue(text, field = 'default') {
  const value = String(text || '');
  if (!value.trim()) return false;
  // Saline nasal drops are a standard non-medicated comfort measure.
  const checkValue = value.replace(/\bsaline (?:nasal )?drops\b/gi, 'saline rinse');
  if (DOSE_PATTERN.test(checkValue)) return true;
  if (PRESCRIBE_PATTERN.test(checkValue)) return true;
  if (DRUG_NAME_PATTERN.test(checkValue)) return true;
  if (field === 'doctorQuestions') return false;
  if (DIRECT_INSTRUCTION_PATTERN.test(checkValue)) return true;
  if (FREQUENCY_PATTERN.test(checkValue) && DRUG_FORM_PATTERN.test(checkValue)) return true;
  if (field === 'careNextSteps' && DRUG_FORM_PATTERN.test(checkValue) && /\b(?:take|use|apply|start|stop)\b/i.test(checkValue)) {
    return true;
  }
  return false;
}

export function scrubText(value, field = 'default', maxLength = 1200) {
  const cleaned = cleanText(value, maxLength);
  if (!cleaned) return '';
  if (hasPrescriptionCue(cleaned, field)) {
    return SAFE_LINES[field] || SAFE_LINES.default;
  }
  return cleaned;
}

function scrubList(items, field, { maxItems = 8, maxLength = 400 } = {}) {
  if (!Array.isArray(items)) return [];
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const cleaned = scrubText(item, field, maxLength);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

/**
 * Remove any medicine names, doses or instructions to start/stop medicines
 * from a model result before it is shown or stored. This is a guardrail, not
 * a substitute for the prompt.
 */
export function scrubTriageResult(result) {
  const input = result || {};
  const possibleConditions = Array.isArray(input.possibleConditions)
    ? input.possibleConditions.slice(0, 5).map((item) => {
        const name = cleanText(item?.name, 160);
        const why = cleanText(item?.whyItFits, 700);
        return {
          name: hasPrescriptionCue(name) ? 'A condition your doctor should assess' : name,
          likelihood: ['possible', 'less_likely', 'needs_exclusion'].includes(item?.likelihood)
            ? item.likelihood
            : 'possible',
          whyItFits: hasPrescriptionCue(why) ? SAFE_LINES.default : why,
        };
      })
    : [];

  const reportHighlights = Array.isArray(input.reportHighlights)
    ? input.reportHighlights.slice(0, 12).map((item) => ({
        label: cleanText(item?.label, 100),
        value: cleanText(item?.value, 80),
        flag: ['high', 'low', 'normal', 'unknown'].includes(item?.flag) ? item.flag : 'unknown',
        note: cleanText(item?.note, 500),
      }))
    : [];

  return {
    summary: scrubText(input.summary, 'default', 1400),
    urgency: ['emergency', 'urgent', 'routine', 'self_care'].includes(input.urgency)
      ? input.urgency
      : 'routine',
    urgencyReason: scrubText(input.urgencyReason, 'default', 600),
    possibleConditions,
    redFlags: scrubList(input.redFlags, 'default', { maxItems: 10, maxLength: 180 }),
    precautions: scrubList(input.precautions, 'precautions', { maxItems: 8, maxLength: 400 }),
    suggestedTests: scrubList(input.suggestedTests, 'default', { maxItems: 8, maxLength: 400 }),
    doctorQuestions: scrubList(input.doctorQuestions, 'doctorQuestions', { maxItems: 8, maxLength: 400 }),
    careNextSteps: scrubList(input.careNextSteps, 'careNextSteps', { maxItems: 8, maxLength: 400 }),
    reportHighlights,
    recommendedSpecialist: scrubText(input.recommendedSpecialist, 'default', 120) || 'General Physician',
    disclaimer: DISCLAIMER,
    aiStatus: 'ai',
    aiNotice: '',
  };
}
