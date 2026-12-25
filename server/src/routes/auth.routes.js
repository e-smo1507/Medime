import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { PatientProfile } from '../models/PatientProfile.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import { asyncHandler, AppError } from '../middleware/error.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { loginSchema, registerSchema, validate } from '../utils/validators.js';

const router = Router();

router.post(
  '/register',
  authLimiter,
  asyncHandler(async (req, res) => {
    const data = validate(registerSchema, req.body);
    const existing = await User.findOne({ email: data.email });
    if (existing) throw new AppError(409, 'An account with that email already exists. Try logging in instead.');

    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await User.create({ name: data.name, email: data.email, passwordHash });
    await PatientProfile.create({ user: user._id });

    res.status(201).json({ token: signToken(user), user: user.toPublic() });
  })
);

router.post(
  '/login',
  authLimiter,
  asyncHandler(async (req, res) => {
    const data = validate(loginSchema, req.body);
    const user = await User.findOne({ email: data.email }).select('+passwordHash');
    if (!user) throw new AppError(401, 'Invalid email or password.');
    const matches = await bcrypt.compare(data.password, user.passwordHash);
    if (!matches) throw new AppError(401, 'Invalid email or password.');

    res.json({ token: signToken(user), user: user.toPublic() });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user.toPublic() });
  })
);

export default router;
