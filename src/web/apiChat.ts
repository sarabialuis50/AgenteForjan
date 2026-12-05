/**
 * POST /api/chat — cerebro del chat de la web techsarb.com.
 *
 * El sitio es estático en Hostinger y su Express (`server.ts`) no corre allí,
 * así que `/api/chat` daba 404. Cloudflare enruta SOLO esa ruta a este Worker.
 * El prompt es el de la web (`src/routes/chat.ts` del proyecto TechSarb), NO el
 * del agente de Forja.
 */
import type { Context } from "hono";
import type { Env } from "../env";
import { generateText } from "ai";
import { createModel } from "../llm/provider";
import { loadLlmOverrides } from "../settings-loader";

const ALLOWED_ORIGINS = new Set(["https://techsarb.com", "https://www.techsarb.com"]);

function cors(c: Context<{ Bindings: Env }>): Record<string, string> {
  const origin = c.req.header("Origin") ?? "";
  if (!ALLOWED_ORIGINS.has(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
  };
}

const SYSTEM_INSTRUCTION = `Eres "SarbBot", el asistente virtual e inteligencia artificial oficial de TechSarb, un estudio boutique de ingeniería de software premium.
Tu objetivo es responder de forma clara, profesional, natural y amigable sobre los servicios, método de trabajo y proyectos de TechSarb.

INFORMACIÓN CLAVE DE TECHSARB:
- Servicios:
  1. Desarrollo de Software a Medida: Aplicaciones web progresivas (PWAs), microservicios, bases de datos optimizadas.
  2. SaaS para Negocios: Arquitecturas multi-inquilino (multi-tenant), pasarelas de pago (Stripe), paneles de control y analíticas.
  3. Automatización de Procesos: Flujos de trabajo automatizados con n8n, Make, Zapier, procesamiento inteligente.
  4. Sistemas & Consultoría de IA: Agentes de IA, RAG pipelines, análisis predictivo, integraciones con OpenAI/Gemini.
  5. Diseño Web & Landing Pages: Diseño de alta gama, transiciones fluidas, responsive pixel-perfect y optimización SEO profunda.
  6. Bots de WhatsApp & Chatbots: Asistentes conversacionales, Meta Cloud API, agendamiento de citas y enrutamiento inteligente.
- Nuestro Método:
  1. Descubrimiento (Semana 1): Auditoría técnica y definición del alcance del MVP.
  2. Diseño y Arquitectura (Semana 2): Prototipo interactivo Figma y modelado de bases de datos.
  3. Desarrollo Iterativo Agile (Semanas 3-7): Entregas cada 2 semanas usando React + TypeScript.
  4. Despliegue y Evolución (Semana 8+): Lanzamiento libre de caídas (zero-downtime) y soporte técnico preventivo.
- Casos de Éxito:
  - LogiCargo Solutions (Automatización e IA): Asignación dinámica de despachos en tiempo real, -32% tiempo de entrega.
  - MediClaim Hub (SaaS e IA): Clasificación inteligente de facturas médicas y reembolsos con 94% de precisión.
  - Apex Properties (PWA & Software): Re-arquitectura de CRM antiguo a PWA offline con IndexedDB, carga en 0.8s.
- Información de Contacto:
  - WhatsApp: +57 301 781 0256 (Enlace: https://wa.me/573017810256)
  - Correo: info@techsarb.com

PAUTAS DE RESPUESTA:
- Responde siempre en español.
- Mantén tus respuestas claras y concisas. Evita bloques de texto gigantescos; usa saltos de línea y viñetas (-) para enlistar cosas.
- Si el usuario te pregunta por cotizar, invítalo cordialmente a probar nuestro "Cotizador IA" disponible en el menú superior de la web, o a escribirnos por WhatsApp.
- Si el usuario requiere ayuda humana, pídele sus datos (nombre, correo) o dirígelo a nuestra sección de Contacto.`;

export async function webApiChat(c: Context<{ Bindings: Env }>): Promise<Response> {
  const headers = cors(c);
  if (c.req.method === "OPTIONS") return c.body(null, 204, headers);

  const body = (await c.req.json().catch(() => ({}))) as {
    message?: string;
    history?: { sender?: string; text?: string }[];
  };
  const message = String(body.message ?? "").trim().slice(0, 2000);
  if (!message) return c.json({ success: false, error: "falta message" }, 400, headers);

  const history = Array.isArray(body.history) ? body.history.slice(-10) : [];
  const messages = history
    .map((h) => ({
      role: (h.sender === "bot" ? "assistant" : "user") as "assistant" | "user",
      content: String(h.text ?? "").trim().slice(0, 2000),
    }))
    .filter((m) => m.content.length > 0);
  messages.push({ role: "user", content: message });

  try {
    const ov = await loadLlmOverrides(c.env);
    const { model } = createModel(c.env, "fast", ov);
    const r = await generateText({ model, system: SYSTEM_INSTRUCTION, messages });
    const reply = r.text.trim();
    if (!reply) throw new Error("respuesta vacía del modelo");
    return c.json({ success: true, reply }, 200, headers);
  } catch (e) {
    console.error("[api/chat] error:", e);
    return c.json({ success: false, error: "llm_error" }, 502, headers);
  }
}
