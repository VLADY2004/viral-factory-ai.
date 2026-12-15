import type { Prompt } from "@/server/ai/prompts";
import type { LlmProvider, LlmResult } from "./types";

/** IA simulada para pruebas automáticas: respuestas fijas y válidas. Nunca se usa en producción. */
export class MockLlmProvider implements LlmProvider {
  readonly id = "mock" as const;
  readonly isPaid = false as const;

  async generateJson(prompt: Prompt, opts?: { task?: string }): Promise<LlmResult> {
    const task = opts?.task;
    let out: unknown;
    if (task === "ideas") {
      out = {
        ideas: [1, 2, 3].map((n) => ({
          title: `Idea simulada ${n}`,
          angle: "Enfoque de prueba con tres pasos concretos.",
          hook: `¿Sabías esto? (hook simulado ${n})`,
        })),
      };
    } else if (task === "script") {
      out = {
        script: "Guion simulado. Primero, el gancho. Después, tres puntos. Al final, una llamada a la acción.",
        hooks: ["Hook simulado A", "Hook simulado B", "Hook simulado C", "Hook simulado D", "Hook simulado E"],
      };
    } else if (task === "scenes") {
      out = {
        scenes: [
          { text: "Escena simulada uno: el gancho.", query: "forest" },
          { text: "Escena simulada dos: el desarrollo.", query: "ocean" },
          { text: "Escena simulada tres: el cierre.", query: "city" },
        ],
      };
    } else if (task === "storyboard") {
      out = {
        tone: "fun",
        voice: "divertido_h",
        scenes: [
          { say: "¿Y si te digo que esto es una prueba?", template: { type: "hook", title: "Prueba animada", emoji: "👀" }, highlight: ["prueba"] },
          { say: "Primero, tres puntos clave.", template: { type: "checklist", title: "Puntos clave", items: ["Uno", "Dos", "Tres"] }, highlight: ["tres"] },
          { say: "Más de cien personas ya lo usan.", template: { type: "number", value: 100, prefix: "+", suffix: "", label: "personas" }, highlight: ["cien"] },
          { say: "¿Lo publicamos? Tú decides.", template: { type: "choice", question: "¿Publicar?", no: "Ahora no", yes: "Sí" }, highlight: ["decides"] },
        ],
      };
    } else if (task === "radar") {
      out = {
        suggestions: [
          {
            title: "Lo que nadie te contó del eclipse (simulado)",
            hook: "¿Viste el eclipse de anoche? Esto no lo sabías.",
            angle: "Tres datos curiosos explicados con gráficos animados.",
            why_now: "«Eclipse lunar (prueba)» es lo más leído en Wikipedia.",
            own_take: "Cuenta dónde lo viste tú y qué sentiste.",
            format: "animado",
            tone: "mystery",
            refs: ["Eclipse lunar (prueba)"],
          },
          {
            title: "Paisajes que parecen de otro planeta (simulado)",
            hook: "Este lugar existe de verdad.",
            angle: "Recorrido por cuatro paisajes con datos rápidos.",
            why_now: "Los vídeos de viajes están entre los más vistos hoy.",
            own_take: "Di cuál visitarías primero y por qué.",
            format: "auto",
            tone: "inspiring",
            refs: [],
          },
        ],
      };
    } else {
      out = { title: "Título simulado", description: "Descripción simulada del vídeo.", hashtags: ["#prueba", "shorts"], pinned_comment: "¿Qué te pareció? (comentario simulado)" };
    }
    return { text: JSON.stringify(out), tokensIn: prompt.user.length, tokensOut: 50, model: "mock" };
  }
}
