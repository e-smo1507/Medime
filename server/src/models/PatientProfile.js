import mongoose from 'mongoose';

const profileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    phone: { type: String, default: '', maxlength: 20 },
    dateOfBirth: { type: Date, default: null },
    sex: {
      type: String,
      enum: ['', 'female', 'male', 'other', 'prefer_not_to_say'],
      default: '',
    },
    bloodGroup: {
      type: String,
      enum: ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'],
      default: '',
    },
    heightCm: { type: Number, min: 30, max: 250, default: null },
    weightKg: { type: Number, min: 1, max: 400, default: null },
    allergies: { type: [String], default: [] },
    chronicConditions: { type: [String], default: [] },
    currentMedications: { type: [String], default: [] },
    emergencyContact: {
      name: { type: String, default: '', maxlength: 80 },
      phone: { type: String, default: '', maxlength: 20 },
      relation: { type: String, default: '', maxlength: 40 },
    },
    notes: { type: String, default: '', maxlength: 1000 },
  },
  { timestamps: true }
);

export const PatientProfile = mongoose.model('PatientProfile', profileSchema);
