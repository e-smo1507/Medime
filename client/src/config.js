export const APP_VERSION = '1.0.0';
export const APP_BUILD = '2026-12-25';

export const URGENCY_META = {
  emergency: {
    label: 'Emergency',
    short: 'Act now',
    headline: 'Get emergency care now',
    description: 'Call 108 or 112, or go to the nearest emergency department.',
  },
  urgent: {
    label: 'Urgent',
    short: 'Within 24 hours',
    headline: 'See a doctor within 24 hours',
    description: 'This should not wait for a routine appointment.',
  },
  routine: {
    label: 'Routine',
    short: 'Book an appointment',
    headline: 'Book a routine appointment',
    description: 'No emergency warning sign was found, but a clinician should assess this.',
  },
  self_care: {
    label: 'Self-care',
    short: 'Monitor at home',
    headline: 'Usually manageable at home',
    description: 'Watch for warning signs and see a doctor if things change.',
  },
};

export const DURATION_OPTIONS = [
  { value: 'today', label: 'Started today' },
  { value: '1_3_days', label: '1–3 days' },
  { value: '4_7_days', label: '4–7 days' },
  { value: '1_4_weeks', label: '1–4 weeks' },
  { value: 'over_month', label: 'More than a month' },
  { value: 'not_sure', label: 'Not sure' },
];

export const SEVERITY_LABELS = {
  1: 'Very mild',
  2: 'Very mild',
  3: 'Mild',
  4: 'Mild',
  5: 'Moderate',
  6: 'Moderate',
  7: 'Quite uncomfortable',
  8: 'Severe',
  9: 'Very severe',
  10: 'Worst imaginable',
};

export const LIKELIHOOD_LABELS = {
  possible: 'Possible',
  less_likely: 'Less likely',
  needs_exclusion: 'Needs exclusion',
};

export const CATEGORY_LABELS = {
  lab: 'Lab report',
  imaging: 'Imaging / scan',
  prescription: 'Prescription',
  discharge: 'Discharge summary',
  other: 'Other',
};

export const REPORT_STATUS = {
  extracted: { label: 'Text ready', tone: 'good' },
  manual: { label: 'Text from notes', tone: 'info' },
  needs_text: { label: 'Needs text', tone: 'warn' },
};

export const EMERGENCY_NOTE =
  'For chest pain, trouble breathing, fainting, one-sided weakness, slurred speech or heavy bleeding, call 108 or 112 now.';

export const SYMPTOM_EXAMPLES = [
  'Fever and cough for 2 days',
  'Burning while passing urine',
  'Headache with nausea and light sensitivity',
  'Chest tightness and sweating',
  'Itchy rash on my arm for a week',
];

export const MAX_REPORT_SELECTION = 5;
