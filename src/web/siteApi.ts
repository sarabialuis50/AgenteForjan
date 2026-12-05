/**
 * APIs del sitio techsarb.com que vivían en `server.ts` (Express) y no corren
 * en el hosting estático de Hostinger:
 *   POST /api/scope    → Cotizador IA (devuelve el análisis en JSON)
 *   POST /api/contact  → formulario de contacto
 *   GET  /api/contact  → lista de consultas (panel del sitio)
 *
 * Cloudflare enruta solo estas rutas al Worker; el resto del sitio sigue en
 * Hostinger. El almacenamiento de consultas usa la D1 del bot (tabla propia).
 */
import type { Context } from "hono";
import type { Env } from "../env";
import { generateObject } from "ai";
import { z } from "zod";
import { createModel } from "../llm/provider";
import { loadLlmOverrides } from "../settings-loader";

const ALLOWED_ORIGINS = new Set(["https://techsarb.com", "https://www.techsarb.com"]);

function cors(c: Context<{ Bindings: Env }>): Record<string, string> {
  const origin = c.req.header("Origin") ?? "";
  if (!ALLOWED_ORIGINS.has(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
  };
}

const ScopeSchema = z.object({
  projectName: z.string(),
  description: z.string(),
  techStack: z.array(z.string()),
  architectureSummary: z.string(),
  estimatedTimeline: z.string(),
  suggestedSteps: z.array(z.string()),
  approximateComplexity: z.enum(["Baja", "Media", "Alta", "Complejo/Corporativo"]),
});

const SCOPE_SYSTEM = `Eres el CTO y consultor de inteligencia artificial de TechSarb, un estudio boutique de desarrollo de software premium.
Generas estimaciones y propuestas técnicas detalladas, confiables y profesionales. Responde siempre en español.`;

export function siteOptions(c: Context<{ Bindings: Env }>): Response {
  return c.body(null, 204, cors(c));
}

export async function siteScope(c: Context<{ Bindings: Env }>): Promise<Response> {
  const headers = cors(c);
  if (c.req.method === "OPTIONS") return c.body(null, 204, headers);

  const body = (await c.req.json().catch(() => ({}))) as {
    description?: string;
    projectType?: string;
    budget?: string;
  };
  const description = String(body.description ?? "").trim();
  if (description.length < 10) {
    return c.json(
      { error: "Por favor, introduce una descripción más detallada de tu proyecto (mínimo 10 caracteres)." },
      400,
      headers,
    );
  }

  const prompt = `Analiza la siguiente descripción de proyecto para generar un análisis de alcance.

INFORMACIÓN DEL PROYECTO:
- Tipo de Proyecto: ${body.projectType || "Desarrollo General"}
- Presupuesto estimado: ${body.budget || "A convenir"}
- Descripción del cliente: "${description.slice(0, 2000)}"

Devuelve un nombre de proyecto profesional, un resumen ejecutivo (2-3 frases), un stack tecnológico moderno (5 tecnologías), la arquitectura recomendada (1-2 frases), un rango de tiempo estimado, 4 pasos sugeridos y la complejidad aproximada.`;

  try {
    const ov = await loadLlmOverrides(c.env);
    const { model } = createModel(c.env, "fast", ov);
    const r = await generateObject({
      model,
      system: SCOPE_SYSTEM,
      prompt,
      schema: ScopeSchema,
    });
    return c.json({ success: true, result: r.object }, 200, headers);
  } catch (e) {
    console.error("[api/scope] error:", e);
    return c.json({ error: "Error en el asistente de scoping inteligente." }, 502, headers);
  }
}

interface InquiryRow {
  id: string;
  name: string;
  email: string;
  company: string | null;
  project_type: string | null;
  budget: string | null;
  description: string;
  created_at: number;
}

export async function siteContactGet(c: Context<{ Bindings: Env }>): Promise<Response> {
  const headers = cors(c);
  try {
    const rows = await c.env.DB.prepare(
      `SELECT id, name, email, company, project_type, budget, description, created_at
         FROM site_inquiries ORDER BY created_at DESC LIMIT 50`,
    ).all<InquiryRow>();
    const inquiries = (rows.results ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      company: r.company ?? "",
      projectType: r.project_type ?? "General",
      budget: r.budget ?? "No especificado",
      description: r.description,
      timestamp: new Date(r.created_at).toISOString(),
      status: "new",
    }));
    return c.json(inquiries, 200, headers);
  } catch (e) {
    console.error("[api/contact GET] error:", e);
    return c.json({ error: "Error al recuperar consultas." }, 500, headers);
  }
}

export async function siteContactPost(c: Context<{ Bindings: Env }>): Promise<Response> {
  const headers = cors(c);
  const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
  const name = String(body.name ?? "").trim().slice(0, 120);
  const email = String(body.email ?? "").trim().slice(0, 200);
  const description = String(body.description ?? "").trim().slice(0, 4000);

  if (!name || !email || !description) {
    return c.json(
      { error: "Nombre, email y descripción son campos requeridos." },
      400,
      headers,
    );
  }

  const inquiry = {
    id: `inq_${crypto.randomUUID().slice(0, 8)}`,
    name,
    email,
    company: String(body.company ?? "").trim().slice(0, 160),
    projectType: String(body.projectType ?? "General").trim().slice(0, 80),
    budget: String(body.budget ?? "No especificado").trim().slice(0, 80),
    description,
    createdAt: Date.now(),
  };

  try {
    await c.env.DB.prepare(
      `INSERT INTO site_inquiries (id, name, email, company, project_type, budget, description, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        inquiry.id,
        inquiry.name,
        inquiry.email,
        inquiry.company,
        inquiry.projectType,
        inquiry.budget,
        inquiry.description,
        inquiry.createdAt,
      )
      .run();
  } catch (e) {
    console.error("[api/contact POST] error:", e);
    return c.json({ error: "Error al registrar la consulta." }, 500, headers);
  }

  return c.json(
    {
      success: true,
      message: "Consulta recibida exitosamente.",
      inquiry: {
        id: inquiry.id,
        name: inquiry.name,
        email: inquiry.email,
        company: inquiry.company,
        projectType: inquiry.projectType,
        budget: inquiry.budget,
        description: inquiry.description,
        timestamp: new Date(inquiry.createdAt).toISOString(),
        status: "new",
      },
    },
    201,
    headers,
  );
}
