import test from 'node:test';
import assert from 'node:assert/strict';
import { env } from '../src/config/env.js';
import { generateTriage } from '../src/services/ai/aiTriage.js';

const realFetch = global.fetch;
const originalKey = env.openaiApiKey;
const originalModel = env.openaiModel;

const aiPayload = {
  summary:
    'Your runny nose and sneezing could be a common cold. Rest and fluids are usually enough, but see a doctor if fever or breathlessness appears.',
  urgency: 'self_care',
  urgencyReason: 'The symptoms sound mild and there are no warning signs in the text.',
  possibleConditions: [
    { name: 'Viral upper respiratory infection', likelihood: 'possible', whyItFits: 'Runny nose and sneezing are typical of a cold.' },
    { name: 'Allergic rhinitis', likelihood: 'less_likely', whyItFits: 'Allergies can also cause sneezing and a runny nose.' },
  ],
  redFlags: [],
  precautions: ['Wash your hands often.', 'Avoid close contact with high-risk people while unwell.'],
  suggestedTests: ['No test is usually needed unless symptoms last more than 10 days.'],
  doctorQuestions: ['How long should I wait before seeing a doctor?'],
  careNextSteps: ['Rest and drink fluids.', 'See a doctor if fever or breathlessness appears.'],
  reportHighlights: [],
  recommendedSpecialist: 'General Physician',
};

function mockChat(content, status = 200) {
  global.fetch = async () => ({
    ok: status >= 200 && status < 300,
    status,
    async text() {
      if (status >= 400) return JSON.stringify({ error: { message: content } });
      return JSON.stringify({ choices: [{ message: { content } }] });
    },
  });
}

test('generateTriage uses the AI provider when configured and keeps the safety baseline', async () => {
  env.openaiApiKey = 'test-key';
  env.openaiModel = 'test-model';
  let captured;
  global.fetch = async (url, options) => {
    captured = { url, options };
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify({ choices: [{ message: { content: JSON.stringify(aiPayload) } }] });
      },
    };
  };

  try {
    const result = await generateTriage({
      symptoms: 'Runny nose and sneezing since yesterday',
      duration: '1_3_days',
      severity: 2,
      profile: { ageYears: 30, sex: 'Female', allergies: ['Penicillin'], chronicConditions: [], currentMedications: [], notes: '' },
      reports: [],
      history: [],
    });
    assert.equal(result.aiStatus, 'ai');
    assert.equal(result.aiNotice, '');
    assert.equal(result.summary, aiPayload.summary);
    assert.equal(result.possibleConditions[0].name, 'Viral upper respiratory infection');
    assert.equal(captured.url, `${env.openaiBaseUrl}/chat/completions`);
    assert.equal(captured.options.headers.Authorization, 'Bearer test-key');
    const body = JSON.parse(captured.options.body);
    assert.equal(body.model, 'test-model');
    assert.match(body.messages[0].content, /Never prescribe/i);
    assert.match(body.messages[1].content, /Penicillin/);
  } finally {
    env.openaiApiKey = originalKey;
    env.openaiModel = originalModel;
    global.fetch = realFetch;
  }
});

test('generateTriage falls back to rule-based guidance on a provider 429', async () => {
  env.openaiApiKey = 'test-key';
  env.openaiModel = 'test-model';
  mockChat('Rate limit exceeded for test-model', 429);

  try {
    const result = await generateTriage({
      symptoms: 'Fever and cough for two days',
      duration: '1_3_days',
      severity: 4,
      profile: { ageYears: 30 },
      reports: [],
      history: [],
    });
    assert.equal(result.aiStatus, 'fallback');
    assert.match(result.aiNotice, /429/);
    assert.ok(result.possibleConditions.length >= 1);
    assert.equal(result.disclaimer, (await import('../src/services/triage/localTriage.js')).DISCLAIMER);
  } finally {
    env.openaiApiKey = originalKey;
    env.openaiModel = originalModel;
    global.fetch = realFetch;
  }
});

test('generateTriage scrubs a model that ignores the no-medicine rule', async () => {
  env.openaiApiKey = 'test-key';
  env.openaiModel = 'test-model';
  mockChat(
    JSON.stringify({
      ...aiPayload,
      careNextSteps: ['Take paracetamol 650 mg three times a day.', 'Rest and drink fluids.'],
      possibleConditions: [{ name: 'Viral infection', likelihood: 'possible', whyItFits: 'Take azithromycin 500 mg for 3 days.' }],
    })
  );

  try {
    const result = await generateTriage({
      symptoms: 'Runny nose and sneezing',
      duration: '1_3_days',
      severity: 2,
      profile: { ageYears: 30 },
      reports: [],
      history: [],
    });
    assert.equal(result.aiStatus, 'ai');
    const text = JSON.stringify(result).toLowerCase();
    assert.equal(text.includes('paracetamol'), false);
    assert.equal(text.includes('azithromycin'), false);
    assert.equal(text.includes('650 mg'), false);
    assert.equal(result.careNextSteps[0], 'A licensed doctor will decide whether any medicine is needed. Do not start, stop or change any medicine on your own.');
    assert.ok(result.careNextSteps.includes('Rest and drink fluids.'));
  } finally {
    env.openaiApiKey = originalKey;
    env.openaiModel = originalModel;
    global.fetch = realFetch;
  }
});
