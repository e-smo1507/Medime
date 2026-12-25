import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from './config/db.js';
import { User } from './models/User.js';
import { PatientProfile } from './models/PatientProfile.js';
import { Report } from './models/Report.js';
import { Consultation } from './models/Consultation.js';
import { runLocalTriage } from './services/triage/localTriage.js';
import { calculateAge } from './services/context.js';

const DEMO_EMAIL = 'demo@medime.app';
const DEMO_PASSWORD = 'Demo@1234';

const seedReports = [
  {
    title: 'Complete Blood Count',
    category: 'lab',
    reportDate: new Date('2025-01-12'),
    notes: 'Feeling tired for a few weeks. Doctor asked for a CBC.',
    originalName: 'cbc-jan-2025.txt',
    extractedText: [
      'COMPLETE BLOOD COUNT',
      'Hemoglobin: 10.8 g/dL',
      'Total WBC count: 7.2 x10^3 /uL',
      'Platelet count: 245 x10^3 /uL',
      'MCV: 78 fL',
      'Serum ferritin: 11 ng/mL',
      'Reference ranges: Hemoglobin 12.0-15.0 g/dL; Platelets 150-450 x10^3/uL.',
    ].join('\n'),
  },
  {
    title: 'Lipid Profile',
    category: 'lab',
    reportDate: new Date('2025-01-12'),
    notes: 'Annual check-up.',
    originalName: 'lipid-profile-jan-2025.txt',
    extractedText: [
      'LIPID PROFILE (fasting)',
      'Total cholesterol: 212 mg/dL',
      'LDL cholesterol: 138 mg/dL',
      'HDL cholesterol: 42 mg/dL',
      'Triglycerides: 168 mg/dL',
      'Fasting blood sugar: 96 mg/dL',
    ].join('\n'),
  },
  {
    title: 'Home blood pressure log',
    category: 'other',
    reportDate: new Date('2025-02-02'),
    notes: 'Readings taken at home over one week.',
    originalName: 'bp-log.txt',
    extractedText: 'Home blood pressure log\nDay 1: BP 128/82\nDay 3: BP 132/84\nDay 5: BP 126/80\nDay 7: BP 130/84',
  },
];

async function seed() {
  await connectDB();
  console.log('Connected. Seeding demo data…');

  let user = await User.findOne({ email: DEMO_EMAIL });
  if (user) {
    user.name = 'Demo Patient';
    user.passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
    await user.save();
    await Promise.all([
      Report.deleteMany({ user: user._id }),
      Consultation.deleteMany({ user: user._id }),
      PatientProfile.deleteMany({ user: user._id }),
    ]);
  } else {
    user = await User.create({
      name: 'Demo Patient',
      email: DEMO_EMAIL,
      passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12),
    });
  }

  const profile = await PatientProfile.create({
    user: user._id,
    phone: '+91 98765 43210',
    dateOfBirth: new Date('1996-06-18'),
    sex: 'female',
    bloodGroup: 'B+',
    heightCm: 162,
    weightKg: 58,
    allergies: ['Penicillin'],
    chronicConditions: [],
    currentMedications: [],
    emergencyContact: { name: 'Aarav Gupta', phone: '+91 98765 43211', relation: 'Brother' },
    notes: 'No known long-term conditions. Penicillin allergy since childhood.',
  });

  const reports = [];
  for (const item of seedReports) {
    reports.push(
      await Report.create({
        user: user._id,
        ...item,
        fileMime: 'text/plain',
        fileSize: Buffer.byteLength(item.extractedText, 'utf8'),
        extractionStatus: 'extracted',
        extractionNote: '',
      })
    );
  }

  const age = calculateAge(profile.dateOfBirth);
  const context = {
    profile: {
      ageYears: age.ageYears,
      ageMonths: age.ageMonths,
      sex: 'Female',
      bloodGroup: 'B+',
      heightCm: 162,
      weightKg: 58,
      allergies: ['Penicillin'],
      chronicConditions: [],
      currentMedications: [],
      notes: profile.notes,
    },
    reports: reports.slice(0, 2).map((report) => report.toObject()),
    history: [],
  };
  const symptoms = 'Fever and cough for 2 days, feeling tired. I also have a runny nose.';
  const result = runLocalTriage({ symptoms, duration: '1_3_days', severity: 4, ...context });
  await Consultation.create({
    user: user._id,
    symptoms,
    duration: '1_3_days',
    severity: 4,
    reportIds: reports.slice(0, 2).map((report) => report._id),
    includeHistory: true,
    result,
  });

  console.log('\nDemo account ready:');
  console.log(`  Email:    ${DEMO_EMAIL}`);
  console.log(`  Password: ${DEMO_PASSWORD}`);
  console.log(`  Reports:  ${reports.length}`);
  console.log('  Consultation: 1\n');

  await disconnectDB();
}

seed().catch(async (error) => {
  console.error('Seed failed:', error);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
