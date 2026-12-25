import { z } from 'zod';
import { AppError } from '../middleware/error.js';
import { DURATIONS } from '../models/Consultation.js';

export function validate(schema, data) {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue.path?.length ? `${issue.path.join('.')}: ` : '';
    throw new AppError(400, `${field}${issue.message}`);
  }
  return result.data;
}

const nameSchema = z
  .string({ error: 'Name is required.' })
  .trim()
  .min(2, 'Name must be at least 2 characters.')
  .max(80, 'Name is too long.');

const emailSchema = z
  .string({ error: 'Email is required.' })
  .trim()
  .toLowerCase()
  .email('Please enter a valid email address.')
  .max(254);

const passwordSchema = z
  .string({ error: 'Password is required.' })
  .min(8, 'Password must be at least 8 characters.')
  .max(128, 'Password is too long.')
  .regex(/[A-Za-z]/, 'Password must include at least one letter.')
  .regex(/\d/, 'Password must include at least one number.');

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string({ error: 'Password is required.' }).min(1, 'Password is required.').max(128),
});

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier.');

export const consultationSchema = z.object({
  symptoms: z
    .string({ error: 'Please describe your symptoms.' })
    .trim()
    .min(3, 'Please describe your symptoms in a little more detail.')
    .max(3000, 'Please keep the symptom description under 3000 characters.'),
  duration: z.enum(DURATIONS).optional().default('not_sure'),
  severity: z.coerce.number().int().min(1, 'Severity must be between 1 and 10.').max(10).optional().default(5),
  reportIds: z.array(objectIdSchema).max(10, 'Please select up to 10 reports.').optional(),
  includeHistory: z.boolean().optional().default(true),
});

export const reportUpdateSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  category: z.enum(['lab', 'imaging', 'prescription', 'discharge', 'other']).optional(),
  reportDate: z.union([z.string(), z.null()]).optional(),
  notes: z.string().max(4000).optional(),
});

export function normalizeList(value, { maxItems = 20, maxLength = 80 } = {}) {
  let items = [];
  if (Array.isArray(value)) items = value;
  else if (typeof value === 'string') items = value.split(',');
  else if (value === undefined || value === null) return [];

  const seen = new Set();
  for (const raw of items) {
    if (typeof raw !== 'string') continue;
    const cleaned = raw.replace(/\s+/g, ' ').trim().slice(0, maxLength);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (seen.size >= maxItems) break;
  }
  return Array.from(seen).map((key) => {
    const original = items.find(
      (item) => typeof item === 'string' && item.replace(/\s+/g, ' ').trim().toLowerCase() === key
    );
    return original.replace(/\s+/g, ' ').trim().slice(0, maxLength);
  });
}
