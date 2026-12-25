import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeAiWithLocal, parseAiResult, describeAiFailure } from '../src/services/ai/aiTriage.js';
import { runLocalTriage } from '../src/services/triage/localTriage.js';
import { scrubTriageResult, hasPrescriptionCue } from '../src/services/triage/safety.js';
import { AIProviderError } from '../src/services/ai/openaiClient.js';

const validAi = {
  summary: 'Your symptoms could be due to a viral infection. Most people improve with rest and fluids. See a doctor if fever lasts more than three days.',
  urgency: 'self_care',
  urgencyReason: 'The pattern sounds mild and there are no warning signs in the text.',
  possibleConditions: [
    { name: 'Viral upper respiratory infection', likelihood: 'possible', whyItFits: 'Runny nose and sore throat are common with a cold.' },
    { name: 'Influenza', likelihood: 'less_likely', whyItFits: 'Flu can also cause these symptoms.' },
  ],
  redFlags: [],
  precautions: ['Rest and drink fluids.', 'Wash your hands often.'],
  suggestedTests: ['No test is usually needed unless symptoms persist.'],
  doctorQuestions: ['How long should I wait before seeing a doctor?'],
  careNextSteps: ['Rest and drink fluids.', 'See a doctor if fever lasts more than 3 days.'],
  reportHighlights: [],
  recommendedSpecialist: 'General Physician',
};

test('parseAiResult accepts a fenced JSON response', () => {
  const parsed = parseAiResult('```json\n' + JSON.stringify(validAi) + '\n```');
  assert.equal(parsed.urgency, 'self_care');
  assert.equal(parsed.possibleConditions.length, 2);
});

test('parseAiResult rejects non-JSON and missing fields', () => {
  assert.throws(() => parseAiResult('not json at all'), /JSON object/);
  assert.throws(() => parseAiResult(JSON.stringify({ summary: 'short' })));
});

test('scrubTriageResult removes medicine names, doses and instructions', () => {
  const dirty = {
    ...validAi,
    summary: 'Take paracetamol 500 mg twice a day and you will be fine.',
    possibleConditions: [{ name: 'Paracetamol deficiency', likelihood: 'possible', whyItFits: 'Take azithromycin 500 mg for 3 days.' }],
    careNextSteps: ['Start tablet azithromycin 500 mg once a day for 5 days.', 'Rest and drink fluids.'],
    precautions: ['Take ibuprofen 400 mg for pain.'],
    doctorQuestions: ['Should I take metformin 500 mg?', 'Do I need antibiotics?'],
    reportHighlights: [{ label: 'Hemoglobin', value: '10.8 g/dL', flag: 'low', note: 'Low on commonly used ranges.' }],
  };
  const safe = scrubTriageResult(dirty);
  const text = JSON.stringify(safe).toLowerCase();
  assert.equal(text.includes('paracetamol'), false);
  assert.equal(text.includes('azithromycin'), false);
  assert.equal(text.includes('ibuprofen'), false);
  assert.equal(text.includes('metformin'), false);
  assert.equal(text.includes('500 mg'), false);
  assert.equal(safe.careNextSteps[0], 'A licensed doctor will decide whether any medicine is needed. Do not start, stop or change any medicine on your own.');
  assert.equal(safe.precautions[0], 'Do not start, stop or change any medicine without your doctor’s advice.');
  assert.equal(safe.possibleConditions[0].name, 'A condition your doctor should assess');
  assert.equal(safe.doctorQuestions[1], 'Do I need antibiotics?');
  assert.equal(safe.reportHighlights[0].value, '10.8 g/dL');
});

test('hasPrescriptionCue does not flag ordinary supportive advice', () => {
  assert.equal(hasPrescriptionCue('Rest, drink fluids and use saline nasal drops.', 'careNextSteps'), false);
  assert.equal(hasPrescriptionCue('Take tablet paracetamol 650 mg three times a day.', 'careNextSteps'), true);
  assert.equal(hasPrescriptionCue('A clinician may prescribe antibiotics if there is a bacterial infection.', 'careNextSteps'), false);
});

test('mergeAiWithLocal lets the safety baseline escalate urgency and keep red flags', () => {
  const local = runLocalTriage({ symptoms: 'Chest pain and sweating, breathless', severity: 9 });
  const ai = scrubTriageResult({ ...validAi, urgency: 'self_care', redFlags: [] });
  const merged = mergeAiWithLocal(ai, local);
  assert.equal(merged.urgency, 'emergency');
  assert.ok(merged.redFlags.includes('Chest pain or pressure'));
  assert.ok(merged.careNextSteps.some((step) => /108|112/.test(step)));
  assert.equal(merged.recommendedSpecialist, 'Emergency Medicine');
  assert.ok(merged.possibleConditions.every((item) => item.likelihood !== 'possible'));
  assert.equal(merged.disclaimer, local.disclaimer);
});

test('mergeAiWithLocal keeps AI guidance when it is not less safe', () => {
  const local = runLocalTriage({ symptoms: 'Runny nose and sneezing', severity: 2 });
  const ai = scrubTriageResult(validAi);
  const merged = mergeAiWithLocal(ai, local);
  assert.equal(merged.urgency, local.urgency === 'self_care' ? 'self_care' : merged.urgency);
  assert.equal(merged.aiStatus, 'ai');
  assert.equal(merged.summary, ai.summary);
  assert.equal(merged.possibleConditions[0].name, 'Viral upper respiratory infection');
});

test('describeAiFailure gives actionable messages for auth and quota errors', () => {
  assert.match(describeAiFailure(new AIProviderError('bad key', { status: 401 })), /401.*OPENAI_API_KEY/);
  assert.match(describeAiFailure(new AIProviderError('quota', { status: 429 })), /429/);
  assert.match(describeAiFailure(new Error('boom')), /rule-based guidance/);
});
