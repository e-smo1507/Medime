import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const base = {
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.isTest,
};

export const authLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 40,
  message: { error: 'Too many login attempts. Please wait a few minutes and try again.' },
});

export const aiLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: env.aiRateLimit,
  message: {
    error: 'You have reached the consultation limit for now. Please wait a few minutes and try again.',
  },
});

export const uploadLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 60,
  message: { error: 'Too many uploads. Please wait a few minutes and try again.' },
});
