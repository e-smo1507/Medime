process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/medime_test';
process.env.JWT_SECRET = 'test-secret';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';
process.env.OPENAI_API_KEY = '';
process.env.OPENAI_MODEL = '';
process.env.GOOGLE_MAPS_API_KEY = '';
process.env.OCR_ENABLED = 'false';

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';

const PDF_PATH = fileURLToPath(new URL('./fixtures/cbc.pdf', import.meta.url));
const realFetch = global.fetch;

let app;
const state = {};

async function register(name, email, password = 'Secret1234') {
  const response = await request(app).post('/api/auth/register').send({ name, email, password });
  return response;
}

before(async () => {
  await connectDB(process.env.MONGODB_URI);
  await mongoose.connection.dropDatabase();
  app = createApp();
});

after(async () => {
  global.fetch = realFetch;
  await mongoose.connection.dropDatabase().catch(() => {});
  await disconnectDB();
});

test('GET /api/health reports service and AI mode', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
  assert.equal(res.body.service, 'medime-api');
  assert.equal(res.body.ai, 'demo');
});

test('auth: register, duplicate email, login, me and validation', async () => {
  const bad = await register('A', 'not-an-email', 'short');
  assert.equal(bad.status, 400);

  const alice = await register('Alice Sharma', 'Alice@Example.com');
  assert.equal(alice.status, 201);
  assert.ok(alice.body.token);
  assert.equal(alice.body.user.email, 'alice@example.com');
  assert.equal('passwordHash' in alice.body.user, false);
  state.aliceToken = alice.body.token;

  const duplicate = await register('Another Alice', 'alice@example.com');
  assert.equal(duplicate.status, 409);

  const wrong = await request(app).post('/api/auth/login').send({ email: 'alice@example.com', password: 'WrongPass123' });
  assert.equal(wrong.status, 401);

  const login = await request(app).post('/api/auth/login').send({ email: 'alice@example.com', password: 'Secret1234' });
  assert.equal(login.status, 200);
  assert.ok(login.body.token);
  state.aliceToken = login.body.token;

  const noToken = await request(app).get('/api/auth/me');
  assert.equal(noToken.status, 401);

  const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${state.aliceToken}`);
  assert.equal(me.status, 200);
  assert.equal(me.body.user.name, 'Alice Sharma');

  const bob = await register('Bob Verma', 'bob@example.com');
  assert.equal(bob.status, 201);
  state.bobToken = bob.body.token;
});

test('profile: defaults, update, persistence and validation', async () => {
  const empty = await request(app).get('/api/profile').set('Authorization', `Bearer ${state.aliceToken}`);
  assert.equal(empty.status, 200);
  assert.deepEqual(empty.body.profile.allergies, []);

  const updated = await request(app)
    .put('/api/profile')
    .set('Authorization', `Bearer ${state.aliceToken}`)
    .send({
      phone: '+91 98765 43210',
      dateOfBirth: '1996-06-18',
      sex: 'female',
      bloodGroup: 'B+',
      heightCm: 162,
      weightKg: 58,
      allergies: 'Penicillin, Dust',
      chronicConditions: ['Migraine'],
      currentMedications: [],
      emergencyContact: { name: 'Ravi Sharma', phone: '+91 98765 43211', relation: 'Brother' },
      notes: 'Penicillin allergy since childhood.',
    });
  assert.equal(updated.status, 200);
  assert.deepEqual(updated.body.profile.allergies, ['Penicillin', 'Dust']);
  assert.deepEqual(updated.body.profile.chronicConditions, ['Migraine']);
  assert.ok(updated.body.profile.ageYears >= 29);
  assert.equal(updated.body.profile.emergencyContact.name, 'Ravi Sharma');

  const fetched = await request(app).get('/api/profile').set('Authorization', `Bearer ${state.aliceToken}`);
  assert.equal(fetched.body.profile.bloodGroup, 'B+');
  assert.equal(fetched.body.profile.phone, '+91 98765 43210');

  const invalid = await request(app)
    .put('/api/profile')
    .set('Authorization', `Bearer ${state.aliceToken}`)
    .send({ sex: 'invalid', heightCm: 500 });
  assert.equal(invalid.status, 400);
});

test('reports: upload text and PDF, list, detail, download, notes update', async () => {
  const text = 'Complete Blood Count\nHemoglobin: 10.8 g/dL\nWBC: 7.2 x10^3/uL\nPlatelets: 245 x10^3/uL';
  const upload = await request(app)
    .post('/api/reports')
    .set('Authorization', `Bearer ${state.aliceToken}`)
    .field('title', 'CBC report')
    .field('category', 'lab')
    .field('reportDate', '2025-01-12')
    .field('notes', 'Feeling tired for a few weeks.')
    .attach('file', Buffer.from(text, 'utf8'), { filename: 'cbc.txt', contentType: 'text/plain' });
  assert.equal(upload.status, 201);
  assert.equal(upload.body.report.extractionStatus, 'extracted');
  assert.match(upload.body.report.extractedText, /Hemoglobin: 10\.8/);
  state.reportId = upload.body.report.id;

  const pdfUpload = await request(app)
    .post('/api/reports')
    .set('Authorization', `Bearer ${state.aliceToken}`)
    .field('title', 'CBC PDF')
    .field('category', 'lab')
    .attach('file', PDF_PATH);
  assert.equal(pdfUpload.status, 201);
  assert.equal(pdfUpload.body.report.extractionStatus, 'extracted');
  assert.match(pdfUpload.body.report.extractedText, /Hemoglobin: 9\.4/);
  state.pdfReportId = pdfUpload.body.report.id;

  const list = await request(app).get('/api/reports').set('Authorization', `Bearer ${state.aliceToken}`);
  assert.equal(list.status, 200);
  assert.equal(list.body.reports.length, 2);
  assert.equal('fileData' in list.body.reports[0], false);
  assert.equal('extractedText' in list.body.reports[0], false);

  const detail = await request(app)
    .get(`/api/reports/${state.reportId}`)
    .set('Authorization', `Bearer ${state.aliceToken}`);
  assert.equal(detail.status, 200);
  assert.match(detail.body.report.extractedText, /Platelets: 245/);

  const file = await request(app)
    .get(`/api/reports/${state.reportId}/file`)
    .set('Authorization', `Bearer ${state.aliceToken}`);
  assert.equal(file.status, 200);
  assert.match(file.headers['content-type'], /text\/plain/);
  assert.match(file.text, /Hemoglobin: 10\.8/);

  const patched = await request(app)
    .patch(`/api/reports/${state.reportId}`)
    .set('Authorization', `Bearer ${state.aliceToken}`)
    .send({ notes: 'Updated note: tiredness and heavy periods.' });
  assert.equal(patched.status, 200);
  assert.equal(patched.body.report.notes, 'Updated note: tiredness and heavy periods.');
  assert.match(patched.body.report.extractedText, /Platelets: 245/);

  const unsupported = await request(app)
    .post('/api/reports')
    .set('Authorization', `Bearer ${state.aliceToken}`)
    .attach('file', Buffer.from('MZ fake exe'), { filename: 'virus.exe', contentType: 'application/x-msdownload' });
  assert.equal(unsupported.status, 400);

  const bobList = await request(app).get('/api/reports').set('Authorization', `Bearer ${state.bobToken}`);
  assert.equal(bobList.body.reports.length, 0);
  const bobDetail = await request(app)
    .get(`/api/reports/${state.reportId}`)
    .set('Authorization', `Bearer ${state.bobToken}`);
  assert.equal(bobDetail.status, 404);
  const bobFile = await request(app)
    .get(`/api/reports/${state.reportId}/file`)
    .set('Authorization', `Bearer ${state.bobToken}`);
  assert.equal(bobFile.status, 404);
});

test('consultations: fever + cough with report uses local triage and report highlights', async () => {
  const res = await request(app)
    .post('/api/consultations')
    .set('Authorization', `Bearer ${state.aliceToken}`)
    .send({
      symptoms: 'Fever and cough for 2 days, feeling tired.',
      duration: '1_3_days',
      severity: 4,
      reportIds: [state.reportId],
      includeHistory: true,
    });
  assert.equal(res.status, 201);
  const { consultation } = res.body;
  assert.equal(consultation.result.aiStatus, 'demo');
  assert.notEqual(consultation.result.urgency, 'emergency');
  assert.ok(consultation.result.possibleConditions.length >= 1);
  assert.equal('prescription' in consultation.result, false);
  assert.ok(consultation.result.reportHighlights.some((item) => item.label === 'Hemoglobin' && item.flag === 'low'));
  assert.equal(consultation.reportIds[0].id, state.reportId);
  state.consultationId = consultation.id;

  const badReport = await request(app)
    .post('/api/consultations')
    .set('Authorization', `Bearer ${state.aliceToken}`)
    .send({ symptoms: 'Fever and cough', reportIds: ['64b000000000000000000000'] });
  assert.equal(badReport.status, 400);
});

test('consultations: emergency red flags override and include 108/112', async () => {
  const res = await request(app)
    .post('/api/consultations')
    .set('Authorization', `Bearer ${state.aliceToken}`)
    .send({ symptoms: 'Severe chest pain with sweating and shortness of breath', duration: 'today', severity: 9 });
  assert.equal(res.status, 201);
  const result = res.body.consultation.result;
  assert.equal(result.urgency, 'emergency');
  assert.ok(result.redFlags.includes('Chest pain or pressure'));
  assert.ok(result.careNextSteps.some((step) => /108|112/.test(step)));
  assert.equal(result.recommendedSpecialist, 'Emergency Medicine');
  state.emergencyId = res.body.consultation.id;
});

test('consultations: self-harm is an emergency routed to mental-health support', async () => {
  const res = await request(app)
    .post('/api/consultations')
    .set('Authorization', `Bearer ${state.aliceToken}`)
    .send({ symptoms: 'I do not want to live anymore and have been thinking of self-harm', severity: 7 });
  assert.equal(res.status, 201);
  const result = res.body.consultation.result;
  assert.equal(result.urgency, 'emergency');
  assert.equal(result.recommendedSpecialist, 'Mental Health Professional');
  assert.ok(result.careNextSteps.some((step) => step.includes('Tele-MANAS') || step.includes('14416')));
});

test('consultations: history is used on a repeat symptom pattern', async () => {
  const first = await request(app)
    .post('/api/consultations')
    .set('Authorization', `Bearer ${state.aliceToken}`)
    .send({ symptoms: 'Burning while passing urine and going often', severity: 4, reportIds: [], includeHistory: false });
  assert.equal(first.status, 201);
  assert.equal(first.body.consultation.result.urgency, 'routine');

  const second = await request(app)
    .post('/api/consultations')
    .set('Authorization', `Bearer ${state.aliceToken}`)
    .send({ symptoms: 'Burning while passing urine and going often again', severity: 4, reportIds: [], includeHistory: true });
  assert.equal(second.status, 201);
  assert.match(second.body.consultation.result.summary, /previously discussed/i);
  state.utiId = second.body.consultation.id;
});

test('consultations: list, detail, ownership isolation and delete', async () => {
  const list = await request(app).get('/api/consultations?limit=50').set('Authorization', `Bearer ${state.aliceToken}`);
  assert.equal(list.status, 200);
  assert.ok(list.body.consultations.length >= 5);
  assert.equal(list.body.consultations[0].id, state.utiId);

  const detail = await request(app)
    .get(`/api/consultations/${state.emergencyId}`)
    .set('Authorization', `Bearer ${state.aliceToken}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.consultation.result.urgency, 'emergency');

  const bobList = await request(app).get('/api/consultations').set('Authorization', `Bearer ${state.bobToken}`);
  assert.equal(bobList.body.consultations.length, 0);
  const bobDetail = await request(app)
    .get(`/api/consultations/${state.emergencyId}`)
    .set('Authorization', `Bearer ${state.bobToken}`);
  assert.equal(bobDetail.status, 404);
  const bobDelete = await request(app)
    .delete(`/api/consultations/${state.emergencyId}`)
    .set('Authorization', `Bearer ${state.bobToken}`);
  assert.equal(bobDelete.status, 404);

  const deleted = await request(app)
    .delete(`/api/consultations/${state.utiId}`)
    .set('Authorization', `Bearer ${state.aliceToken}`);
  assert.equal(deleted.status, 204);
  const gone = await request(app)
    .get(`/api/consultations/${state.utiId}`)
    .set('Authorization', `Bearer ${state.aliceToken}`);
  assert.equal(gone.status, 404);
});

test('providers: nearby uses OpenStreetMap when no Google key is configured', async () => {
  global.fetch = async () => ({
    ok: true,
    status: 200,
    async json() {
      return {
        elements: [
          {
            type: 'node',
            id: 10,
            lat: 28.62,
            lon: 77.21,
            tags: { amenity: 'hospital', name: 'City Care Hospital', 'addr:street': 'Ring Road' },
          },
          {
            type: 'node',
            id: 11,
            lat: 28.625,
            lon: 77.215,
            tags: { amenity: 'pharmacy', name: 'Health Plus Pharmacy', 'addr:city': 'Delhi', phone: '+91 99999 00000' },
          },
        ],
      };
    },
  });

  try {
    const res = await request(app)
      .get('/api/providers/nearby?lat=28.6139&lng=77.209&radius=5000&type=all&specialty=Cardiologist')
      .set('Authorization', `Bearer ${state.aliceToken}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.source, 'openstreetmap');
    assert.equal(res.body.places.length, 2);
    assert.equal(res.body.places[0].name, 'City Care Hospital');
    assert.ok(res.body.searchLinks.some((link) => link.label === 'Cardiologist near me'));

    const invalid = await request(app)
      .get('/api/providers/nearby?lat=999&lng=77')
      .set('Authorization', `Bearer ${state.aliceToken}`);
    assert.equal(invalid.status, 400);
  } finally {
    global.fetch = realFetch;
  }
});

test('report deletion removes the report', async () => {
  const res = await request(app)
    .delete(`/api/reports/${state.pdfReportId}`)
    .set('Authorization', `Bearer ${state.aliceToken}`);
  assert.equal(res.status, 204);
  const gone = await request(app)
    .get(`/api/reports/${state.pdfReportId}`)
    .set('Authorization', `Bearer ${state.aliceToken}`);
  assert.equal(gone.status, 404);
});
