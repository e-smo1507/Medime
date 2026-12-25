import dotenv from 'dotenv';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';
const jwtSecret = process.env.JWT_SECRET || (isProd ? '' : 'dev-only-medime-secret-change-me');

if (!jwtSecret) {
  throw new Error('JWT_SECRET is required when NODE_ENV=production.');
}

const clientOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  isTest: process.env.NODE_ENV === 'test',
  port: Number(process.env.PORT || 5000),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/medime',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigins,
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiBaseUrl: (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
  openaiModel: process.env.OPENAI_MODEL || '',
  openaiTimeoutMs: Number(process.env.OPENAI_TIMEOUT_MS || 45000),
  googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
  ocrEnabled: process.env.OCR_ENABLED !== 'false',
  maxFileMb: Number(process.env.MAX_FILE_MB || 10),
  aiRateLimit: Number(process.env.AI_RATE_LIMIT || 20),
  appVersion: '1.0.0',
};

export function isAiConfigured() {
  return Boolean(env.openaiApiKey && env.openaiModel);
}

export function aiMode() {
  return isAiConfigured() ? 'configured' : 'demo';
}
