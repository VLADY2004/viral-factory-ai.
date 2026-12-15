// Ejecuta una tarea de IA con las salvaguardas de la app:
// 1) reserva la llamada en la base de datos (aplica el límite diario de forma atómica),
// 2) llama al proveedor gratuito, 3) valida la respuesta con Zod y 4) registra el resultado.
// La salida es siempre un BORRADOR: nunca aprueba ni publica nada.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { getLlmProvider, LlmError } from "@/server/adapters/llm";
import {
  buildPrompt,
  type CopyInput,
  type IdeasInput,
  type ScenesInput,
  type ScriptInput,
  type StoryboardInput,
} from "./prompts";
import { AiOutputError, parseAiOutput, responseSchemaFor, type AiOutput, type AiTask } from "./schemas";

type Inputs = { ideas: IdeasInput; script: ScriptInput; copy: CopyInput; scenes: ScenesInput; storyboard: StoryboardInput };

export type AiRunResult<T extends AiTask> = { ok: true; data: AiOutput<T> } | { ok: false; error: string };

export async function runAiTask<T extends AiTask>(
  supabase: SupabaseClient<Database>,
  task: T,
  input: Inputs[T],
): Promise<AiRunResult<T>> {
  let provider;
  try {
    provider = getLlmProvider();
  } catch (e) {
    return { ok: false, error: e instanceof LlmError ? e.message : "La IA no está disponible." };
  }

  const { data: reserved, error: reserveError } = await supabase.rpc("reserve_ai_call", {
    p_provider: provider.id,
    p_operation: task,
  });
  if (reserveError) {
    return { ok: false, error: reserveError.code === "P0001" ? reserveError.message : "No se pudo registrar el uso de IA." };
  }
  const callId = Number(reserved);

  // Sobrecarga de buildPrompt según la tarea.
  const prompt = (buildPrompt as (t: AiTask, i: Inputs[AiTask]) => ReturnType<typeof buildPrompt>)(task, input);
  try {
    const result = await provider.generateJson(prompt, { task, schema: responseSchemaFor(task) });
    const data = parseAiOutput(task, result.text);
    await supabase.rpc("finish_ai_call", {
      p_id: callId,
      p_ok: true,
      p_tokens_in: result.tokensIn,
      p_tokens_out: result.tokensOut,
    });
    return { ok: true, data };
  } catch (e) {
    await supabase.rpc("finish_ai_call", { p_id: callId, p_ok: false });
    if (e instanceof LlmError || e instanceof AiOutputError) return { ok: false, error: e.message };
    console.error("Error inesperado de IA", e);
    return { ok: false, error: "Error inesperado al generar con IA." };
  }
}
