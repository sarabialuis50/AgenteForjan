/**
 * Friendly channel names for the dashboard + detection of which channels are
 * actually configured (env credentials present). Kept separate from shared.ts
 * so dashboard concerns don't touch the adapter contract.
 */
import type { Env } from "../env";

/** channel id (as stored in conversations.channel) → label the owner reads. */
export const CHANNEL_LABELS: Record<string, string> = {
  twilio: "WhatsApp",
  whatsapp: "WhatsApp", // legacy rows
  telegram: "Telegram",
  instagram: "Instagram",
  messenger: "Messenger",
  manychat: "ManyChat",
};

export function channelLabel(channel: string | null | undefined): string {
  if (!channel) return "—";
  return CHANNEL_LABELS[channel] ?? channel;
}

/** Official brand colors for channel badges across the dashboard. */
export const CHANNEL_COLORS: Record<string, string> = {
  twilio: "#25D366",     // WhatsApp Green
  whatsapp: "#25D366",   // WhatsApp Green
  telegram: "#38BDF8",   // Telegram Sky Blue / Azul Cielo
  messenger: "#2563EB",  // Messenger Royal Blue / Azul Oscuro
  instagram: "#E1306C",  // Instagram Magenta
  manychat: "#7C3AED",   // ManyChat Purple
  web: "#F59E0B",        // Web Chat Gold/Amber
};

export function channelColor(channel: string | null | undefined): string {
  if (!channel) return "var(--dim)";
  return CHANNEL_COLORS[channel] ?? "var(--accent-2)";
}

export interface ConfiguredChannel {
  id: string;
  label: string;
  detail: string;
}

/** Channels with credentials configured — shown in Mi Agente even at 0 traffic. */
export function configuredChannels(env: Env): ConfiguredChannel[] {
  const out: ConfiguredChannel[] = [];
  if (env.TWILIO_ACCOUNT_SID) {
    out.push({ id: "twilio", label: "WhatsApp", detail: "Twilio" });
  }
  if (env.TELEGRAM_BOT_TOKEN) {
    out.push({ id: "telegram", label: "Telegram", detail: "bot oficial" });
  }
  if (env.INSTAGRAM_ACCESS_TOKEN) {
    out.push({ id: "instagram", label: "Instagram", detail: "Meta oficial" });
  }
  if (env.META_PAGE_ACCESS_TOKEN) {
    out.push({ id: "messenger", label: "Messenger", detail: "Meta oficial" });
  }
  if (env.MANYCHAT_API_KEY) {
    out.push({ id: "manychat", label: "ManyChat", detail: "IG/FB vía ManyChat" });
  }
  return out;
}
