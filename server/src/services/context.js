import { Consultation } from '../models/Consultation.js';
import { PatientProfile } from '../models/PatientProfile.js';
import { Report } from '../models/Report.js';

const SEX_LABELS = {
  female: 'Female',
  male: 'Male',
  other: 'Other',
  prefer_not_to_say: 'Prefer not to say',
};

export function calculateAge(dateOfBirth, now = new Date()) {
  if (!dateOfBirth) return { ageYears: null, ageMonths: null };
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime()) || dob > now) return { ageYears: null, ageMonths: null };
  let months = (now.getFullYear() - dob.getFullYear()) * 12 + (now.getMonth() - dob.getMonth());
  if (now.getDate() < dob.getDate()) months -= 1;
  months = Math.max(0, months);
  return { ageYears: Math.floor(months / 12), ageMonths: months };
}

export function profileForPrompt(profile) {
  if (!profile) {
    return {
      ageYears: null,
      ageMonths: null,
      sex: '',
      bloodGroup: '',
      heightCm: null,
      weightKg: null,
      allergies: [],
      chronicConditions: [],
      currentMedications: [],
      notes: '',
    };
  }
  const age = calculateAge(profile.dateOfBirth);
  return {
    ageYears: age.ageYears,
    ageMonths: age.ageMonths,
    sex: SEX_LABELS[profile.sex] || '',
    bloodGroup: profile.bloodGroup === 'unknown' ? '' : profile.bloodGroup || '',
    heightCm: profile.heightCm ?? null,
    weightKg: profile.weightKg ?? null,
    allergies: profile.allergies || [],
    chronicConditions: profile.chronicConditions || [],
    currentMedications: profile.currentMedications || [],
    notes: profile.notes || '',
  };
}

/**
 * Load the minimum context needed for a triage. If reportIds is omitted, the
 * three most recent reports are used. If an explicit array is supplied, only
 * those reports are used.
 */
export async function buildPatientContext(user, { reportIds, includeHistory = true } = {}) {
  const profileDoc = await PatientProfile.findOne({ user: user._id }).lean();

  let reportQuery;
  if (Array.isArray(reportIds)) {
    reportQuery = Report.find({ user: user._id, _id: { $in: reportIds } });
  } else {
    reportQuery = Report.find({ user: user._id }).sort({ createdAt: -1 }).limit(3);
  }
  const reportDocs = await reportQuery.select('-fileData').lean();
  const reports = reportDocs
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  let history = [];
  if (includeHistory) {
    history = await Consultation.find({ user: user._id })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('symptoms duration severity result createdAt')
      .lean();
  }

  return {
    profile: profileForPrompt(profileDoc),
    reports,
    history,
  };
}
