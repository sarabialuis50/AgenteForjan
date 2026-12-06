#!/usr/bin/env node
/**
 * Fija el webhook de Telegram al dominio propio del bot.
 *
 * Uso (PowerShell):
 *   $env:TELEGRAM_BOT_TOKEN = "123456:ABC..."
 *   node scripts/set-telegram-webhook.mjs
 *
 * Opcional:
 *   $env:TELEGRAM_WEBHOOK_URL = "https://agente.techsarb.com/webhooks/telegram"
 *
 * IMPORTANTE: nunca apuntes el webhook a *.workers.dev (está desactivado) ni
 * pegues el token en el chat: solo en la terminal.
 */

const token = (process.env.TELEGRAM_BOT_TOKEN ?? "").trim();
const webhookUrl =
  (process.env.TELEGRAM_WEBHOOK_URL ?? "").trim() ||
  "https://agente.techsarb.com/webhooks/telegram";

if (!token) {
  console.error(
    "Falta TELEGRAM_BOT_TOKEN.\n" +
      'PowerShell:  $env:TELEGRAM_BOT_TOKEN = "tu_token"\n' +
      "Luego:       node scripts/set-telegram-webhook.mjs",
  );
  process.exit(1);
}

const base = `https://api.telegram.org/bot${token}`;

async function call(method, params = "") {
  const res = await fetch(`${base}/${method}${params}`);
  const json = await res.json().catch(() => ({ ok: false, description: "respuesta no JSON" }));
  return json;
}

const set = await call("setWebhook", `?url=${encodeURIComponent(webhookUrl)}`);
if (!set.ok) {
  console.error("No se pudo fijar el webhook:", set.description ?? set);
  process.exit(1);
}

console.log(`✅ Webhook fijado: ${webhookUrl}`);

const info = await call("getWebhookInfo");
const result = info?.result ?? {};
console.log("Estado actual:");
console.log(`  url: ${result.url || "(vacía)"}`);
console.log(`  pending_update_count: ${result.pending_update_count ?? 0}`);
if (result.last_error_message) {
  console.log(`  último error: ${result.last_error_message}`);
}
