/**
 * Server-only Gemini provider. Never import this from client code.
 */
import { GoogleGenAI } from '@google/genai';

const MODEL = 'gemini-2.0-flash';
const TEMPERATURE = 0.7;

export async function runGenerate(
  apiKey: string | undefined,
  {
    prompt,
    systemInstruction,
  }: { prompt: string; systemInstruction?: string },
): Promise<{ text: string }> {
  if (!apiKey?.trim()) {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
  const result = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: systemInstruction
      ? { systemInstruction, temperature: TEMPERATURE }
      : { temperature: TEMPERATURE },
  });
  return { text: result?.text ?? '' };
}

export async function runGenerateGrounded(
  apiKey: string | undefined,
  {
    prompt,
    systemInstruction,
  }: { prompt: string; systemInstruction?: string },
): Promise<{
  text: string;
  sources: { title: string; uri: string }[];
  queries: string[];
}> {
  if (!apiKey?.trim()) {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
  const result = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      systemInstruction,
      temperature: 0.35,
      tools: [{ googleSearch: {} }],
    },
  });

  const metadata = result.candidates?.[0]?.groundingMetadata;
  const sources = (metadata?.groundingChunks || [])
    .map((chunk) => ({
      title: chunk.web?.title || chunk.web?.uri || 'Source',
      uri: chunk.web?.uri || '',
    }))
    .filter((source) => source.uri);

  return {
    text: result?.text ?? '',
    sources,
    queries: metadata?.webSearchQueries || [],
  };
}

export async function* runGenerateStream(
  apiKey: string | undefined,
  {
    prompt,
    systemInstruction,
  }: { prompt: string; systemInstruction?: string },
): AsyncGenerator<string> {
  if (!apiKey?.trim()) {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
  const stream = await ai.models.generateContentStream({
    model: MODEL,
    contents: prompt,
    config: {
      systemInstruction: systemInstruction ?? undefined,
      temperature: TEMPERATURE,
    },
  });
  for await (const chunk of stream) {
    if (chunk?.text) yield chunk.text;
  }
}
