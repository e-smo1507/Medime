import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env, aiMode } from './config/env.js';
import { AppError, errorHandler, notFound } from './middleware/error.js';
import authRoutes from './routes/auth.routes.js';
import profileRoutes from './routes/profile.routes.js';
import reportsRoutes from './routes/reports.routes.js';
import consultationsRoutes from './routes/consultations.routes.js';
import providersRoutes from './routes/providers.routes.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.isProd ? 1 : false);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // The API uses Bearer tokens (not cookies), so reflecting the origin is safe.
  // In production we still reject unknown cross-origin callers, while allowing
  // same-origin requests such as the Vite module scripts served by this server.
  app.use(cors({ origin: true }));
  app.use((req, res, next) => {
    if (!env.isProd) return next();
    const origin = req.headers.origin;
    if (!origin) return next();
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
    const proto = forwardedProto || req.protocol;
    const sameOrigin = origin === `${proto}://${req.headers.host}`;
    if (sameOrigin || env.clientOrigins.includes(origin)) return next();
    return next(new AppError(403, 'This origin is not allowed to call the API.'));
  });

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'medime-api',
      version: env.appVersion,
      ai: aiMode(),
      time: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/profile', profileRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/consultations', consultationsRoutes);
  app.use('/api/providers', providersRoutes);

  // In production the API can serve the built Vite app from ../client/dist.
  const clientDist = fileURLToPath(new URL('../../client/dist', import.meta.url));
  const indexHtml = path.join(clientDist, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(express.static(clientDist, { index: false, maxAge: env.isProd ? '1h' : 0 }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
      return res.sendFile(indexHtml);
    });
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
