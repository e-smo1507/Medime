import { Router } from 'express';
import { PatientProfile } from '../models/PatientProfile.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, AppError } from '../middleware/error.js';
import { normalizeList } from '../utils/validators.js';
import { calculateAge } from '../services/context.js';

const router = Router();
router.use(requireAuth);

const SEX_VALUES = ['', 'female', 'male', 'other', 'prefer_not_to_say'];
const BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'];

export function serializeProfile(profile) {
  const age = calculateAge(profile?.dateOfBirth);
  return {
    id: profile?._id?.toString() || null,
    phone: profile?.phone || '',
    dateOfBirth: profile?.dateOfBirth || null,
    ageYears: age.ageYears,
    sex: profile?.sex || '',
    bloodGroup: profile?.bloodGroup || '',
    heightCm: profile?.heightCm ?? null,
    weightKg: profile?.weightKg ?? null,
    allergies: profile?.allergies || [],
    chronicConditions: profile?.chronicConditions || [],
    currentMedications: profile?.currentMedications || [],
    emergencyContact: {
      name: profile?.emergencyContact?.name || '',
      phone: profile?.emergencyContact?.phone || '',
      relation: profile?.emergencyContact?.relation || '',
    },
    notes: profile?.notes || '',
    updatedAt: profile?.updatedAt || null,
  };
}

function optionalNumber(value, { min, max, label }) {
  if (value === '' || value === null || value === undefined) return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw new AppError(400, `${label} must be between ${min} and ${max}.`);
  }
  return number;
}

function optionalDate(value) {
  if (value === '' || value === null || value === undefined) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new AppError(400, 'Date of birth is not a valid date.');
  if (date > new Date()) throw new AppError(400, 'Date of birth cannot be in the future.');
  if (date.getFullYear() < 1900) throw new AppError(400, 'Please enter a realistic date of birth.');
  return date;
}

function cleanString(value, maxLength = 80) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function cleanPhone(value) {
  const phone = cleanString(value, 20);
  if (phone && !/^[0-9+\-\s()]{6,20}$/.test(phone)) {
    throw new AppError(400, 'Please enter a valid phone number.');
  }
  return phone;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    let profile = await PatientProfile.findOne({ user: req.user._id });
    if (!profile) profile = await PatientProfile.create({ user: req.user._id });
    res.json({ profile: serializeProfile(profile), account: req.user.toPublic() });
  })
);

router.put(
  '/',
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const sex = body.sex ?? '';
    const bloodGroup = body.bloodGroup ?? '';
    if (!SEX_VALUES.includes(sex)) throw new AppError(400, 'Please choose a valid option for sex.');
    if (!BLOOD_GROUPS.includes(bloodGroup)) throw new AppError(400, 'Please choose a valid blood group.');

    const payload = {
      phone: cleanPhone(body.phone),
      dateOfBirth: optionalDate(body.dateOfBirth),
      sex,
      bloodGroup,
      heightCm: optionalNumber(body.heightCm, { min: 30, max: 250, label: 'Height (cm)' }),
      weightKg: optionalNumber(body.weightKg, { min: 1, max: 400, label: 'Weight (kg)' }),
      allergies: normalizeList(body.allergies, { maxItems: 20, maxLength: 80 }),
      chronicConditions: normalizeList(body.chronicConditions, { maxItems: 20, maxLength: 80 }),
      currentMedications: normalizeList(body.currentMedications, { maxItems: 20, maxLength: 80 }),
      emergencyContact: {
        name: cleanString(body.emergencyContact?.name, 80),
        phone: cleanPhone(body.emergencyContact?.phone),
        relation: cleanString(body.emergencyContact?.relation, 40),
      },
      notes: cleanString(body.notes, 1000),
    };

    const profile = await PatientProfile.findOneAndUpdate(
      { user: req.user._id },
      { $set: payload },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    res.json({ profile: serializeProfile(profile), account: req.user.toPublic() });
  })
);

export default router;
