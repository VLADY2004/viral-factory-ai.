import type { Prompt } from "@/server/ai/prompts";

export type LlmResult = { text: string; tokensIn: number; tokensOut: number; model: string };

export interface LlmProvider {
  readonly id: "gemini" | "mock";
  readonly isPaid: false;
  generateJson(prompt: Prompt, opts?: { task?: string; schema?: object }): Promise<LlmResult>;
}

export class LlmError extends Error {
  constructor(
    message: string,
    public readonly kind: "not_configured" | "quota" | "invalid_key" | "blocked" | "network" | "busy" | "schema" | "bad_model" | "unknown",
  ) {
    super(message);
  }
}
