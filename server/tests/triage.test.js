import test from 'node:test';
import assert from 'node:assert/strict';
import { runLocalTriage } from '../src/services/triage/localTriage.js';
import { extractReportHighlights } from '../src/services/triage/reportHighlights.js';

test('common cold pattern is not treated as an emergency', () => {
  const result = runLocalTriage({ symptoms: 'Runny nose, sneezing and a sore throat for two days', severity: 3 });
  assert.notEqual(result.urgency, 'emergency');
  assert.ok(result.possibleConditions.some((item) => item.name.includes('common cold')));
  assert.equal(result.aiStatus, 'demo');
  assert.equal('prescription' in result, false);
  assert.ok(result.careNextSteps.length > 0);
  assert.ok(result.doctorQuestions.length > 0);
});

test('fever and cough returns cautious possibilities, not a diagnosis', () => {
  const result = runLocalTriage({ symptoms: 'Fever and cough for 2 days', duration: '1_3_days', severity: 4 });
  assert.ok(result.possibleConditions.length >= 1);
  assert.ok(result.possibleConditions.every((item) => item.name !== 'You have a viral infection'));
  assert.ok(result.possibleConditions.every((item) => ['possible', 'less_likely', 'needs_exclusion'].includes(item.likelihood)));
  assert.match(result.disclaimer, /not a doctor/i);
});

test('chest pain with sweating and breathlessness is an emergency', () => {
  const result = runLocalTriage({
    symptoms: 'Severe chest pain and sweating, feeling breathless',
    severity: 9,
  });
  assert.equal(result.urgency, 'emergency');
  assert.ok(result.redFlags.includes('Chest pain or pressure'));
  assert.ok(result.redFlags.some((flag) => /breath/i.test(flag)));
  assert.ok(result.careNextSteps.some((step) => /108|112/.test(step)));
  assert.equal(result.recommendedSpecialist, 'Emergency Medicine');
  assert.ok(result.possibleConditions.some((item) => item.likelihood === 'needs_exclusion'));
});

test('negated chest pain does not trigger the emergency rule', () => {
  const result = runLocalTriage({
    symptoms: 'No chest pain. Just a sore throat, runny nose and sneezing.',
    severity: 3,
  });
  assert.notEqual(result.urgency, 'emergency');
  assert.equal(result.redFlags.includes('Chest pain or pressure'), false);
});

test('suicidal thoughts route to a mental-health specialist and crisis line', () => {
  const result = runLocalTriage({ symptoms: 'I do not want to live anymore and have thoughts of self-harm', severity: 7 });
  assert.equal(result.urgency, 'emergency');
  assert.equal(result.recommendedSpecialist, 'Mental Health Professional');
  assert.ok(result.careNextSteps.some((step) => step.includes('Tele-MANAS') || step.includes('14416')));
});

test('severe symptoms rated 9 or 10 escalate to urgent even without a red-flag phrase', () => {
  const result = runLocalTriage({ symptoms: 'A headache for one day', severity: 10 });
  assert.equal(result.urgency, 'urgent');
  assert.ok(result.redFlags.some((flag) => flag.includes('9–10')));
});

test('a baby under 3 months with fever is an emergency', () => {
  const result = runLocalTriage({
    symptoms: 'My baby has a fever and is feeding less',
    severity: 5,
    profile: { ageMonths: 2 },
  });
  assert.equal(result.urgency, 'emergency');
  assert.ok(result.redFlags.some((flag) => flag.includes('under 3 months')));
});

test('previous similar consultation is mentioned in the summary', () => {
  const result = runLocalTriage({
    symptoms: 'Burning while passing urine and going often',
    severity: 4,
    history: [
      {
        createdAt: new Date('2025-08-10'),
        symptoms: 'Burning urination',
        result: { urgency: 'routine', possibleConditions: [{ name: 'Urinary tract infection (UTI)' }] },
      },
    ],
  });
  assert.match(result.summary, /previously discussed/i);
  assert.match(result.summary, /10 Aug 2025/);
});

test('report highlights parse common values and escalate dangerous readings', () => {
  const text = [
    'Hemoglobin: 10.8 g/dL',
    'HbA1c: 6.8 %',
    'Platelets: 245 x10^3/uL',
    'BP: 185/122',
    'SpO2: 88%',
    'Creatinine: 1.1 mg/dL',
  ].join('\n');
  const { highlights, urgency, reasons } = extractReportHighlights([{ extractedText: text }]);
  assert.equal(highlights.find((item) => item.label === 'Hemoglobin').flag, 'low');
  assert.equal(highlights.find((item) => item.label === 'HbA1c').flag, 'high');
  assert.equal(highlights.find((item) => item.label === 'Blood pressure').flag, 'high');
  assert.equal(highlights.find((item) => item.label === 'SpO₂ (oxygen saturation)').flag, 'low');
  assert.equal(urgency, 'emergency');
  assert.ok(reasons.length >= 2);
});

test('report values flow into the local triage urgency and highlights', () => {
  const result = runLocalTriage({
    symptoms: 'I feel tired all the time',
    severity: 5,
    reports: [{ title: 'CBC', extractedText: 'Hemoglobin: 6.4 g/dL\nPlatelets: 45 x10^3/uL' }],
  });
  assert.equal(result.urgency, 'urgent');
  assert.ok(result.reportHighlights.length >= 2);
  assert.match(result.summary, /uploaded report/i);
});

test('local output never contains a known medicine name or dose instruction', () => {
  const result = runLocalTriage({ symptoms: 'Fever, body ache and chills', severity: 5 });
  const text = JSON.stringify(result).toLowerCase();
  for (const term of ['paracetamol', 'ibuprofen', 'azithromycin', 'amoxicillin', ' mg ', 'twice a day']) {
    assert.equal(text.includes(term), false, `unexpected medicine cue: ${term}`);
  }
});
