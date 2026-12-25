import mongoose from 'mongoose';

export const REPORT_CATEGORIES = ['lab', 'imaging', 'prescription', 'discharge', 'other'];

const reportSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, enum: REPORT_CATEGORIES, default: 'other' },
    reportDate: { type: Date, default: null },
    notes: { type: String, default: '', maxlength: 4000 },
    originalName: { type: String, required: true, maxlength: 255 },
    fileMime: { type: String, required: true, maxlength: 120 },
    fileSize: { type: Number, required: true, min: 1 },
    // Stored in the document for a simple single-database deployment. The field is
    // excluded from list/detail queries by default and capped at MAX_FILE_MB.
    fileData: { type: Buffer, select: false },
    extractedText: { type: String, default: '', maxlength: 60000 },
    extractionStatus: {
      type: String,
      enum: ['extracted', 'needs_text', 'manual'],
      default: 'needs_text',
    },
    extractionNote: { type: String, default: '', maxlength: 500 },
    textTruncated: { type: Boolean, default: false },
  },
  { timestamps: true }
);

reportSchema.index({ user: 1, createdAt: -1 });

export function reportSummary(report) {
  return {
    id: report._id.toString(),
    title: report.title,
    category: report.category,
    reportDate: report.reportDate,
    notes: report.notes,
    originalName: report.originalName,
    fileMime: report.fileMime,
    fileSize: report.fileSize,
    extractionStatus: report.extractionStatus,
    extractionNote: report.extractionNote,
    textTruncated: report.textTruncated,
    extractedPreview: report.extractedText ? report.extractedText.slice(0, 180) : '',
    hasText: Boolean(report.extractedText),
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
  };
}

export const Report = mongoose.model('Report', reportSchema);
