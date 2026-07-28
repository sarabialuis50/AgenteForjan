// member/config.local.ts — generado por `forja init`. Edítalo cuando quieras.
// NUNCA se sobrescribe al actualizar el bot.

export const memberConfig = {
  businessName: "TechSarb",
  botName: "Asistente",
  language: "es" as "es" | "en",
  tier: "free" as "free" | "pro",
  timezone: "America/Bogota",
  contactEmail: "contacto@techsarb.com",
};
export type MemberConfig = typeof memberConfig;

export const businessConfig = {
  hours: "Lunes a Viernes de 9:00 am a 6:00 pm",
  services: [
    { name: "Desarrollo de Software a Medida", price: 0 },
    { name: "Automatización de Procesos", price: 0 },
    { name: "Sistemas & Consultoría de IA", price: 0 },
    { name: "Bots de WhatsApp & Chatbots", price: 0 }
  ] as { name: string; price: number }[],
  location: "Online / Remoto",
  paymentMethods: [] as string[],
  contactPhone: "3017810256",
  customFields: {
  "tono": "Profesional, tecnológico, experto en ingeniería de software e inteligencia artificial.",
  "diferenciadores": "Ingeniería de código limpio, enfoque orientado al negocio, soluciones escalables."
} as Record<string, string>,
};

import type { CommentFunnel } from "../src/channels/comment-funnel";
export const commentFunnels: CommentFunnel[] = [];

export const catalog: { name: string; price: number; description?: string; sku?: string }[] = [];
