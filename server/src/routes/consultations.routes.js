import { Router } from 'express';
import { Consultation } from '../models/Consultation.js';
import { Report } from '../models/Report.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, AppError } from '../middleware/error.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { consultationSchema, validate } from '../utils/validators.js';
import { buildPatientContext } from '../services/context.js';
import { generateTriage } from '../services/ai/aiTriage.js';

const router = Router();
router.use(requireAuth);

function serializeConsultation(doc) {
  const item = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: item._id.toString(),
    symptoms: item.symptoms,
    duration: item.duration,
    severity: item.severity,
    reportIds: (item.reportIds || []).map((report) => {
      if (report && typeof report === 'object' && report._id) {
        return { id: report._id.toString(), title: report.title, category: report.category };
      }
      return { id: report.toString(), title: '', category: '' };
    }),
    includeHistory: item.includeHistory,
    result: item.result,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

router.post(
  '/',
  aiLimiter,
  asyncHandler(async (req, res) => {
    const data = validate(consultationSchema, req.body || {});

    if (Array.isArray(data.reportIds) && data.reportIds.length) {
      const uniqueIds = [...new Set(data.reportIds)];
      const found = await Report.countDocuments({ user: req.user._id, _id: { $in: uniqueIds } });
      if (found !== uniqueIds.length) {
        throw new AppError(400, 'One or more selected reports could not be found. Please refresh and try again.');
      }
    }

    const context = await buildPatientContext(req.user, {
      reportIds: data.reportIds,
      includeHistory: data.includeHistory,
    });

    const result = await generateTriage({
      symptoms: data.symptoms,
      duration: data.duration,
      severity: data.severity,
      profile: context.profile,
      reports: context.reports,
      history: context.history,
    });

    const consultation = await Consultation.create({
      user: req.user._id,
      symptoms: data.symptoms,
      duration: data.duration,
      severity: data.severity,
      reportIds: context.reports.map((report) => report._id),
      includeHistory: data.includeHistory,
      result,
    });

    const populated = await Consultation.findById(consultation._id).populate('reportIds', 'title category');
    res.status(201).json({ consultation: serializeConsultation(populated) });
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const consultations = await Consultation.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('reportIds', 'title category');
    res.json({ consultations: consultations.map(serializeConsultation) });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const consultation = await Consultation.findOne({ _id: req.params.id, user: req.user._id }).populate(
      'reportIds',
      'title category'
    );
    if (!consultation) throw new AppError(404, 'Consultation not found.');
    res.json({ consultation: serializeConsultation(consultation) });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const consultation = await Consultation.exists({ _id: req.params.id, user: req.user._id });
    if (!consultation) throw new AppError(404, 'Consultation not found.');
    await Consultation.deleteOne({ _id: req.params.id, user: req.user._id });
    res.status(204).end();
  })
);

export default router;
