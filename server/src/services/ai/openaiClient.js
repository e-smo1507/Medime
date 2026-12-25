import { env } from '../../config/env.js';

export class AIProviderError extends Error {
  constructor(message, { status = 0, providerMessage = '', cause = null } = {}) {
    super(message);
    this.name = 'AIProviderError';
    this.status = status;
    this.providerMessage = providerMessage;
    this.cause = cause;
  }
}

function extractErrorMessage(text) {
  if (!text) return '';
  try {
    const data = JSON.parse(text);
    return String(data?.error?.message || data?.message || data?.detail || '').slice(0, 400);
  } catch {
    return String(text).replace(/\s+/g, ' ').trim().slice(0, 400);
  }
}

/**
 * Calls any OpenAI-compatible /chat/completions endpoint. The model and base
 * URL come from the environment; there is no model discovery or fallback list.
 */
export async function callChatCompletion({ system, user }) {
  if (!env.openaiApiKey || !env.openaiModel) {
    throw new AIProviderError('AI provider is not configured.');
  }

  let response;
  try {
    response = await fetch(`${env.openaiBaseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: env.openaiModel,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
      signal: AbortSignal.timeout(env.openaiTimeoutMs),
    });
  } catch (error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new AIProviderError('The AI provider took too long to respond.', { cause: error });
    }
    throw new AIProviderError('Could not reach the AI provider.', { cause: error });
  }

  const rawText = await response.text();
  if (!response.ok) {
    const providerMessage = extractErrorMessage(rawText);
    throw new AIProviderError(
      providerMessage || `The AI provider returned HTTP ${response.status}.`,
      { status: response.status, providerMessage }
    );
  }

  let data;
  try {
    data = JSON.parse(rawText);
  } catch (error) {
    throw new AIProviderError('The AI provider returned a non-JSON response.', { cause: error });
  }

  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new AIProviderError('The AI provider returned an empty response.');
  }
  return content;
}
