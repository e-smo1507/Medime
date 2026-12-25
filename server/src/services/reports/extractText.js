import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';
import { createWorker } from 'tesseract.js';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/error.js';

export const MAX_TEXT_CHARS = 50000;

export const ALLOWED_REPORT_TYPES = new Map([
  ['application/pdf', { kind: 'pdf', ext: '.pdf', label: 'PDF' }],
  [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    { kind: 'docx', ext: '.docx', label: 'Word document' },
  ],
  ['text/plain', { kind: 'text', ext: '.txt', label: 'Text file' }],
  ['text/csv', { kind: 'text', ext: '.csv', label: 'CSV file' }],
  ['image/png', { kind: 'image', ext: '.png', label: 'PNG image' }],
  ['image/jpeg', { kind: 'image', ext: '.jpg', label: 'JPEG image' }],
  ['image/webp', { kind: 'image', ext: '.webp', label: 'WebP image' }],
]);

const EXTENSION_TYPES = new Map([
  ['.pdf', 'application/pdf'],
  ['.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['.txt', 'text/plain'],
  ['.csv', 'text/csv'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
]);

export function extensionOf(filename = '') {
  const match = /\.[a-z0-9]+$/i.exec(String(filename));
  return match ? match[0].toLowerCase() : '';
}

export function resolveReportType(file) {
  const mime = String(file?.mimetype || '').toLowerCase();
  const ext = extensionOf(file?.originalname || '');
  if (ALLOWED_REPORT_TYPES.has(mime)) return { mime, ...ALLOWED_REPORT_TYPES.get(mime) };
  const byExt = EXTENSION_TYPES.get(ext);
  if (byExt) return { mime: byExt, ...ALLOWED_REPORT_TYPES.get(byExt) };
  return null;
}

export function cleanExtractedText(value) {
  return String(value || '')
    .replace(/\u0000/g, ' ')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function withTimeout(promise, ms, message) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function extractPdf(buffer) {
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return result?.text || '';
  } finally {
    await parser.destroy().catch(() => {});
  }
}

async function extractDocx(buffer) {
  const result = await mammoth.extractRawText({ buffer });
  return result?.value || '';
}

async function extractImage(buffer) {
  if (!env.ocrEnabled) {
    throw new Error('Image text recognition is turned off.');
  }
  const worker = await withTimeout(
    createWorker('eng'),
    45000,
    'The image text reader took too long to start.'
  );
  try {
    const result = await withTimeout(
      worker.recognize(buffer),
      60000,
      'The image text reader took too long to finish.'
    );
    return result?.data?.text || '';
  } finally {
    await worker.terminate().catch(() => {});
  }
}

function emptyResult(note) {
  return {
    text: '',
    status: 'needs_text',
    note,
    truncated: false,
  };
}

/**
 * Extract readable text from an uploaded report. Text-based PDFs, DOCX, TXT
 * and CSV work offline. Images use Tesseract OCR (English) when enabled.
 */
export async function extractReportText({ buffer, mimetype, originalname }) {
  const type = resolveReportType({ mimetype, originalname });
  if (!type) {
    throw new AppError(400, 'Unsupported file type. Upload a PDF, DOCX, TXT, CSV, PNG, JPEG or WebP file.');
  }
  if (!buffer?.length) {
    throw new AppError(400, 'The uploaded file is empty.');
  }

  let rawText = '';
  let failureNote = '';

  try {
    if (type.kind === 'pdf') rawText = await extractPdf(buffer);
    else if (type.kind === 'docx') rawText = await extractDocx(buffer);
    else if (type.kind === 'text') rawText = buffer.toString('utf8');
    else if (type.kind === 'image') rawText = await extractImage(buffer);
  } catch (error) {
    if (type.kind === 'image') {
      failureNote =
        'Automatic text reading from images is unavailable right now. Type the key values in the report notes, or upload a text-based PDF.';
    } else if (type.kind === 'pdf') {
      throw new AppError(
        400,
        'We could not read this PDF. It may be password-protected or corrupted. Try exporting it again as a text-based PDF.'
      );
    } else if (type.kind === 'docx') {
      throw new AppError(400, 'We could not read this Word document. Try saving it as a PDF or TXT file and uploading again.');
    } else {
      throw new AppError(400, 'We could not read this file. Please check that it is a valid text file.');
    }
  }

  const cleaned = cleanExtractedText(rawText);
  if (cleaned.length < 20) {
    if (failureNote) return emptyResult(failureNote);
    if (type.kind === 'image') {
      return emptyResult(
        'No text could be read from this image. Try a clearer, well-lit photo, or type the key values in the report notes.'
      );
    }
    if (type.kind === 'pdf') {
      return emptyResult(
        'No selectable text was found. This may be a scanned PDF. Upload a text-based PDF, or type the key values in the report notes.'
      );
    }
    return emptyResult('No readable text was found in this file. You can type the key values in the report notes.');
  }

  const truncated = cleaned.length > MAX_TEXT_CHARS;
  return {
    text: truncated ? cleaned.slice(0, MAX_TEXT_CHARS) : cleaned,
    status: 'extracted',
    note: truncated ? 'Only the first part of this report was stored for analysis.' : '',
    truncated,
  };
}
