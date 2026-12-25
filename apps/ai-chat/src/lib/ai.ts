import OpenAI from 'openai';
import type { AiProviderType } from '@/schema/plugin-config';
import { ketch } from './browser';
import { OPENAI_BASE_URL, OPENROUTER_BASE_URL } from './constants';

export function createOpenAIClient(providerType: AiProviderType) {
  const baseUrl = providerType === 'openrouter' ? OPENROUTER_BASE_URL : OPENAI_BASE_URL;

  return new OpenAI({
    apiKey: '🐸',
    baseURL: baseUrl,
    fetch: ketch,
    dangerouslyAllowBrowser: true,
  });
}
