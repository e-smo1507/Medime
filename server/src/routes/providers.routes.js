import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, AppError } from '../middleware/error.js';
import { getNearbyCare } from '../services/providers/nearby.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/nearby',
  asyncHandler(async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      throw new AppError(400, 'A valid latitude is required to search nearby.');
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      throw new AppError(400, 'A valid longitude is required to search nearby.');
    }

    const data = await getNearbyCare({
      lat,
      lng,
      radius: req.query.radius,
      type: req.query.type,
      specialty: req.query.specialty,
    });
    res.json(data);
  })
);

export default router;
