/**
 * Follow-up post-handoff: 60 segundos (1 minuto) después de que el bot notifica al
 * encargado, pregunta al cliente si ya lo contactaron.
 *
 * • Sí → envía la encuesta de satisfacción inmediatamente (sin esperar el cron).
 * • No → envía el enlace de WhatsApp del encargado (configurado en el dashboard).
 *
 * El flujo lo orquesta SupportAgent en agent.ts:
 *  1. Cuando el LLM llama handoffHuman, se registra un alarm de 60s con el
 *     callback 'handoffFollowup'.
 *  2. handoffFollowup() envía la pregunta y pone pendingHandoffFollowup=true.
 *  3. El siguiente mensaje del cliente es interceptado en processBuffer() antes
 *     del LLM: si pendingHandoffFollowup=true, se llama handleHandoffResponse().
 */
import type { Env } from "../env";
import { Db } from "../db/client";
import { SettingsRepo, SETTING_KEYS } from "../db/settings";
import { sendOutbound } from "./send";

export const HANDOFF_FOLLOWUP_MSG =
  "¿El encargado se comunicó contigo?\nResponde:\n1) Sí\n2) No";

/** Detecta afirmación robusta: "1", "si", "sí", "yes", "claro", etc. */
export function isYes(text: string): boolean {
  const t = text.trim().toLowerCase();
  return (
    /^1$/.test(t) ||
    /\b(s[ií]|yes|claro|ya|correcto|efectivo|as[ií] es|ok|okey|perfecto|me llamaron|ya me atendieron)\b/i.test(t)
  );
}

/** Detecta negación robusta: "2", "no", "nope", "todavía no", etc. */
export function isNo(text: string): boolean {
  const t = text.trim().toLowerCase();
  return (
    /^2$/.test(t) ||
    /\b(no|nop|nope|todav[ií]a no|a[uú]n no|nunca|para nada|nadie|ninguno|nada|sin respuesta)\b/i.test(t)
  );
}

/**
 * Envía la pregunta "¿El encargado se comunicó contigo?" al cliente.
 * Llamado desde el alarm del DO (handoffFollowup callback).
 */
export async function sendHandoffFollowup(
  env: Env,
  target: { conversationId: string; channel: string; channelUserId: string },
): Promise<void> {
  await sendOutbound(env, { ...target, text: HANDOFF_FOLLOWUP_MSG });
}

/**
 * Maneja la respuesta Sí/No del cliente al follow-up.
 * Retorna: 'yes' | 'no'
 *
 * • yes → encuesta de satisfacción inmediata
 * • no  → enlace de WhatsApp del encargado (desde settings)
 */
export async function handleHandoffResponse(
  env: Env,
  target: {
    conversationId: string;
    channel: string;
    channelUserId: string;
    displayName: string | null;
  },
  userText: string,
): Promise<"yes" | "no"> {
  if (isYes(userText)) {
    const db = new Db(env.DB);
    const surveyText = target.displayName
      ? `${target.displayName}, ¿qué tan bien te atendí hoy? Del 1 al 5 (5 = excelente), respóndeme con un número 🙏`
      : "¿Qué tan bien te atendí hoy? Del 1 al 5 (5 = excelente), respóndeme con un número 🙏";

    // Claim idempotente: evita doble encuesta en la misma conversación
    const claim = await db.run(
      "INSERT OR IGNORE INTO survey_sends (conversation_id, sent_at) VALUES (?, ?)",
      [target.conversationId, Date.now()],
    );
    if ((claim.meta.changes ?? 0) > 0) {
      await sendOutbound(env, { ...target, text: surveyText });
    } else {
      await sendOutbound(env, {
        ...target,
        text: "¡Me alegra que te hayan atendido! Si necesitas algo más, aquí estaré. 😊",
      });
    }
    return "yes";
  }

  // Cualquier respuesta que no sea "Sí" (ej: "no", "2", "todavía no", etc.) envía el enlace de WhatsApp del encargado.
  const db = new Db(env.DB);
  const settingWa = await new SettingsRepo(db).get(SETTING_KEYS.handoffWaLink);
  const waNumber = (settingWa || env.OWNER_WA_NUMBER || "573017810256").trim();
  const waText = `Si deseas, puedes comunicarte con el encargado por WhatsApp a través de este enlace: https://wa.me/${waNumber}`;
  await sendOutbound(env, { ...target, text: waText });
  return "no";
}
