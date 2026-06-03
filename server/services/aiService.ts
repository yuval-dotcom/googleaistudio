import { runGenerate, runGenerateStream } from './geminiProvider.js';

export interface GenerateTextInput {
  prompt: string;
  systemInstruction?: string;
}

export async function generateText(apiKey: string | undefined, input: GenerateTextInput) {
  return runGenerate(apiKey, input);
}

export async function* generateTextStream(apiKey: string | undefined, input: GenerateTextInput) {
  for await (const chunk of runGenerateStream(apiKey, input)) {
    yield chunk;
  }
}
