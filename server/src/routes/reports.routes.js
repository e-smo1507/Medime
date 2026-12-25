import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { Report, REPORT_CATEGORIES, reportSummary } from '../models/Report.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, AppError } from '../middleware/error.js';
import { uploadLimiter } from '../middleware/rateLimit.js';
import { extractReportText, resolveReportType } from '../services/reports/extractText.js';
import { reportUpdateSchema, validate } from '../utils/validators.js';

const router = Router();
router.use(requireAuth);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxFileMb * 1024 * 1024, files: 1 },
  fileFilter(req, file, cb) {
    if (resolveReportType(file)) return cb(null, true);
    return cb(new AppError(400, 'Unsupported file type. Upload a PDF, DOCX, TXT, CSV, PNG, JPEG or WebP file.'));
  },
});

function cleanTitle(value, fallback) {
  const title = String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
  return title || fallback;
}

function cleanNotes(value) {
  return String(value ?? '').replace(/\r\n?/g, '\n').trim().slice(0, 4000);
}

function parseReportDate(value) {
  if (value === '' || value === null || value === undefined) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new AppError(400, 'Report date is not a valid date.');
  if (date.getFullYear() < 1900 || date.getFullYear() > 2100) {
    throw new AppError(400, 'Please enter a realistic report date.');
  }
  return date;
}

function filenameWithoutExtension(name) {
  return String(name || 'Report').replace(/\.[^.]+$/, '').slice(0, 120) || 'Report';
}

function fullReport(report) {
  return {
    ...reportSummary(report),
    extractedText: report.extractedText || '',
  };
}

router.post(
  '/',
  uploadLimiter,
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new AppError(400, 'Please choose a file to upload.');

    const category = req.body.category || 'other';
    if (!REPORT_CATEGORIES.includes(category)) throw new AppError(400, 'Please choose a valid report category.');

    const notes = cleanNotes(req.body.notes);
    const title = cleanTitle(req.body.title, filenameWithoutExtension(req.file.originalname));
    const reportDate = parseReportDate(req.body.reportDate);

    const extraction = await extractReportText({
      buffer: req.file.buffer,
      mimetype: req.file.mimetype,
      originalname: req.file.originalname,
    });

    // If the user supplied notes and automatic extraction failed, the notes
    // become the report's readable text so a consultation can still use it.
    let extractedText = extraction.text;
    let extractionStatus = extraction.status;
    let extractionNote = extraction.note;
    if (!extractedText && notes) {
      extractedText = notes;
      extractionStatus = 'manual';
      extractionNote = 'Text added from your notes because automatic reading was not available.';
    }

    const report = await Report.create({
      user: req.user._id,
      title,
      category,
      reportDate,
      notes,
      originalName: req.file.originalname.slice(0, 255),
      fileMime: req.file.mimetype,
      fileSize: req.file.size,
      fileData: req.file.buffer,
      extractedText,
      extractionStatus,
      extractionNote,
      textTruncated: extraction.truncated,
    });

    res.status(201).json({ report: fullReport(report) });
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const reports = await Report.find({ user: req.user._id }).select('-fileData').sort({ createdAt: -1 });
    res.json({ reports: reports.map(reportSummary) });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const report = await Report.findOne({ _id: req.params.id, user: req.user._id }).select('-fileData');
    if (!report) throw new AppError(404, 'Report not found.');
    res.json({ report: fullReport(report) });
  })
);

router.get(
  '/:id/file',
  asyncHandler(async (req, res) => {
    const report = await Report.findOne({ _id: req.params.id, user: req.user._id }).select('+fileData');
    if (!report || !report.fileData) throw new AppError(404, 'The original file is not available for this report.');

    res.setHeader('Content-Type', report.fileMime || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(report.originalName)}`);
    res.setHeader('Content-Length', report.fileData.length);
    res.setHeader('Cache-Control', 'private, max-age=60');
    res.send(report.fileData);
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const data = validate(reportUpdateSchema, req.body || {});
    const report = await Report.findOne({ _id: req.params.id, user: req.user._id }).select('-fileData');
    if (!report) throw new AppError(404, 'Report not found.');

    if (data.title !== undefined) report.title = data.title;
    if (data.category !== undefined) report.category = data.category;
    if (data.reportDate !== undefined) report.reportDate = parseReportDate(data.reportDate);
    if (data.notes !== undefined) {
      report.notes = cleanNotes(data.notes);
      if (report.extractionStatus === 'needs_text' && report.notes) {
        report.extractedText = report.notes;
        report.extractionStatus = 'manual';
        report.extractionNote = 'Text added from your notes.';
      }
    }

    await report.save();
    res.json({ report: fullReport(report) });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const report = await Report.exists({ _id: req.params.id, user: req.user._id });
    if (!report) throw new AppError(404, 'Report not found.');
    await Report.deleteOne({ _id: req.params.id, user: req.user._id });
    res.status(204).end();
  })
);

export default router;
