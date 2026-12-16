// Picks the AI provider from the shape of the API key. Used by handlers/run.ts.

import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";

/**
 * sk-ant-… → Anthropic, other sk-… → OpenAI, anything else → Gemini.
 * Model ids can be overridden with ANTHROPIC_MODEL / OPENAI_MODEL / GEMINI_MODEL.
 */
export function modelForKey(apiKey: string) {
  if (apiKey.startsWith("sk-ant-")) {
    return createAnthropic({ apiKey })(
      process.env.ANTHROPIC_MODEL ?? "claude-sonnet-5-5",
    );
  }
  if (apiKey.startsWith("sk-")) {
    return createOpenAI({ apiKey })(process.env.OPENAI_MODEL ?? "gpt-5.4-mini");
  }
  return createGoogleGenerativeAI({ apiKey })(
    process.env.GEMINI_MODEL ?? "gemini-3.8-flash",
  );
}
