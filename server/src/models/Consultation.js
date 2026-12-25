import mongoose from 'mongoose';

export const URGENCY_LEVELS = ['emergency', 'urgent', 'routine', 'self_care'];
export const LIKELIHOODS = ['possible', 'less_likely', 'needs_exclusion'];
export const AI_STATUSES = ['ai', 'demo', 'fallback'];
export const DURATIONS = ['today', '1_3_days', '4_7_days', '1_4_weeks', 'over_month', 'not_sure'];

const possibleConditionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    likelihood: { type: String, enum: LIKELIHOODS, required: true },
    whyItFits: { type: String, required: true },
  },
  { _id: false }
);

const reportHighlightSchema = new mongoose.Schema(
  {
    label: { type: String, required: true },
    value: { type: String, required: true },
    flag: { type: String, enum: ['high', 'low', 'normal', 'unknown'], default: 'unknown' },
    note: { type: String, default: '' },
  },
  { _id: false }
);

const triageResultSchema = new mongoose.Schema(
  {
    summary: { type: String, required: true },
    urgency: { type: String, enum: URGENCY_LEVELS, required: true },
    urgencyReason: { type: String, default: '' },
    possibleConditions: { type: [possibleConditionSchema], default: [] },
    redFlags: { type: [String], default: [] },
    precautions: { type: [String], default: [] },
    suggestedTests: { type: [String], default: [] },
    doctorQuestions: { type: [String], default: [] },
    careNextSteps: { type: [String], default: [] },
    reportHighlights: { type: [reportHighlightSchema], default: [] },
    recommendedSpecialist: { type: String, default: 'General Physician' },
    disclaimer: { type: String, required: true },
    aiStatus: { type: String, enum: AI_STATUSES, default: 'demo' },
    aiNotice: { type: String, default: '' },
  },
  { _id: false }
);

const consultationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    symptoms: { type: String, required: true, trim: true, maxlength: 3000 },
    duration: { type: String, enum: DURATIONS, default: 'not_sure' },
    severity: { type: Number, min: 1, max: 10, default: 5 },
    reportIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Report' }],
    includeHistory: { type: Boolean, default: true },
    result: { type: triageResultSchema, required: true },
  },
  { timestamps: true }
);

consultationSchema.index({ user: 1, createdAt: -1 });

export const Consultation = mongoose.model('Consultation', consultationSchema);
