// "Conexiones" tab — el mapa de canales del bot. Cada canal es una card con
// estado VERDE (conectado) o gris (sin conectar), qué falta exactamente para
// conectarlo, y su webhook URL lista para copiar. Es la vista que guía el
// paso 4 del onboarding (CLAUDE.md): conectar canales uno por uno y verlos
// ponerse verdes.
import type { Env } from "../../env";
import { traductor } from "../i18n";
import { layout, renderConfigPrompt } from "./layout";
import { selfOriginFromRequest } from "../../lib/self-origin";

interface ChannelStatus {
  id: string;
  name: string;
  icon: string; // lucide icon name
  desc: string;
  ok: boolean;
  /** Piezas faltantes (nombre de secret/var) cuando NO está conectado. */
  missing: string[];
  /** Ruta del webhook a registrar en el proveedor (si aplica). */
  webhookPath?: string;
  /** Nota de seguridad opcional (ej. secret del webhook sin configurar). */
  securityNote?: string;
  /** Cómo conectar, en 1-2 líneas. */
  howTo: string;
}

export function channelStatuses(env: Env): ChannelStatus[] {
  const tr = traductor(env);
  const has = (v?: string) => Boolean(v && v.trim() !== "");

  const telegramMissing = [!has(env.TELEGRAM_BOT_TOKEN) && "TELEGRAM_BOT_TOKEN"].filter(
    Boolean,
  ) as string[];
  const twilioMissing = [
    !has(env.TWILIO_ACCOUNT_SID) && "TWILIO_ACCOUNT_SID",
    !has(env.TWILIO_AUTH_TOKEN) && "TWILIO_AUTH_TOKEN",
    !has(env.TWILIO_WA_FROM) && "TWILIO_WA_FROM",
  ].filter(Boolean) as string[];
  const instagramMissing = [
    !has(env.INSTAGRAM_ACCESS_TOKEN || env.META_PAGE_ACCESS_TOKEN) && "INSTAGRAM_ACCESS_TOKEN",
    !has(env.META_VERIFY_TOKEN) && "META_VERIFY_TOKEN",
    !has(env.INSTAGRAM_APP_SECRET || env.META_APP_SECRET) && "META_APP_SECRET",
  ].filter(Boolean) as string[];
  const messengerMissing = [
    !has(env.META_PAGE_ACCESS_TOKEN) && "META_PAGE_ACCESS_TOKEN",
    !has(env.META_VERIFY_TOKEN) && "META_VERIFY_TOKEN",
    !has(env.META_APP_SECRET) && "META_APP_SECRET",
  ].filter(Boolean) as string[];
  const whatsappCloudMissing = [
    !has(env.WHATSAPP_PHONE_NUMBER_ID) && "WHATSAPP_PHONE_NUMBER_ID",
    !has(env.WHATSAPP_ACCESS_TOKEN) && "WHATSAPP_ACCESS_TOKEN",
    !has(env.WHATSAPP_VERIFY_TOKEN || env.META_VERIFY_TOKEN) && "WHATSAPP_VERIFY_TOKEN",
    !has(env.WHATSAPP_APP_SECRET || env.META_APP_SECRET) && "WHATSAPP_APP_SECRET",
  ].filter(Boolean) as string[];
  const manychatMissing = [!has(env.MANYCHAT_API_KEY) && "MANYCHAT_API_KEY"].filter(
    Boolean,
  ) as string[];

  const webSitios = (env.WEB_SITES ?? "").split(",").map((x) => x.trim()).filter(Boolean);

  return [
    {
      id: "web",
      name: tr("conexiones.canalWebNombre"),
      icon: "globe",
      desc: tr("conexiones.canalWebDesc"),
      ok: webSitios.length > 0,
      missing: webSitios.length === 0 ? ["WEB_SITES"] : [],
      howTo:
        webSitios.length > 0
          ? `${tr("conexiones.canalWebActivoEn")} ${webSitios.join(", ")}. ${tr("conexiones.canalWebPegaScriptAbajo")}`
          : tr("conexiones.canalWebComoConectar"),
    },
    {
      id: "telegram",
      name: "Telegram",
      icon: "send",
      desc: tr("conexiones.canalTelegramDesc"),
      ok: telegramMissing.length === 0,
      missing: telegramMissing,
      webhookPath: "/webhooks/telegram",
      howTo: tr("conexiones.canalTelegramComoConectar"),
    },
    {
      id: "whatsapp",
      name: "WhatsApp (Twilio)",
      icon: "phone",
      desc: tr("conexiones.canalTwilioDesc"),
      ok: twilioMissing.length === 0,
      missing: twilioMissing,
      webhookPath: "/webhooks/twilio",
      securityNote:
        twilioMissing.length === 0 && !has(env.TWILIO_HANDOFF_CONTENT_SID)
          ? tr("conexiones.canalTwilioNotaHandoff")
          : undefined,
      howTo: tr("conexiones.canalTwilioComoConectar"),
    },
    {
      id: "whatsapp-cloud",
      name: tr("conexiones.canalWhatsappCloudNombre"),
      icon: "message-circle",
      desc: tr("conexiones.canalWhatsappCloudDesc"),
      ok: whatsappCloudMissing.length === 0,
      missing: whatsappCloudMissing,
      webhookPath: "/webhooks/whatsapp",
      howTo: tr("conexiones.canalWhatsappCloudComoConectar"),
    },
    {
      id: "instagram",
      name: "Instagram (Meta)",
      icon: "instagram",
      desc: "DMs de Instagram con la API oficial de Meta.",
      ok: instagramMissing.length === 0,
      missing: instagramMissing,
      webhookPath: "/webhooks/meta",
      howTo: "En Meta for Developers: conecta tu cuenta de Instagram y apunta el webhook a la URL de abajo.",
    },
    {
      id: "messenger",
      name: "Facebook Messenger (Meta)",
      icon: "message-square",
      desc: "Mensajes de Facebook Messenger con la API oficial de Meta.",
      ok: messengerMissing.length === 0,
      missing: messengerMissing,
      webhookPath: "/webhooks/meta",
      howTo: "En Meta for Developers: conecta tu Página de Facebook y apunta el webhook a la URL de abajo.",
    },
  ];
}

function esc(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]!),
  );
}

// ---------------------------------------------------------------------------
// Logos de marca reales (solo presentación — no toca channelStatuses ni el
// resto de la lógica de arriba). Los paths de Telegram/WhatsApp/Instagram/Messenger
// son los oficiales estilo simple-icons (CC0), coloreados con el color de marca.
// ---------------------------------------------------------------------------

const LOGO_PATHS: Record<string, string> = {
  telegram:
    "M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z",
  whatsapp:
    "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z",
  instagram:
    "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077",
  messenger:
    "M12 0C5.373 0 0 4.974 0 11.111c0 3.498 1.744 6.614 4.469 8.654V24l4.088-2.242c1.091.304 2.246.464 3.443.464 6.627 0 12-4.974 12-11.111S18.627 0 12 0zm1.191 14.963l-3.055-3.26-5.963 3.26 6.559-6.963 3.13 3.259 5.889-3.259-6.56 6.964z",
};

const CHANNEL_VISUAL: Record<string, { color: string; tag?: string; tileBg: string; logo: string }> = {
  telegram: {
    color: "#229ED9",
    tileBg: "rgba(34,158,217,.16)",
    logo: `<svg viewBox="0 0 24 24" width="25" height="25" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><path fill="#229ED9" d="${LOGO_PATHS.telegram}"/></svg>`,
  },
  whatsapp: {
    color: "#25D366",
    tag: "Twilio",
    tileBg: "rgba(37,211,102,.16)",
    logo: `<svg viewBox="0 0 24 24" width="25" height="25" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><path fill="#25D366" d="${LOGO_PATHS.whatsapp}"/></svg>`,
  },
  "whatsapp-cloud": {
    color: "#25D366",
    tag: "Meta",
    tileBg: "rgba(37,211,102,.16)",
    logo: `<svg viewBox="0 0 24 24" width="25" height="25" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><path fill="#25D366" d="${LOGO_PATHS.whatsapp}"/></svg>`,
  },
  instagram: {
    color: "#E1306C",
    tag: "Meta",
    tileBg: "linear-gradient(45deg,#FEDA75 0%,#FA7E1E 25%,#D62976 50%,#962FBF 75%,#4F5BD5 100%)",
    logo: `<svg viewBox="0 0 24 24" width="24" height="24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><path fill="#fff" d="${LOGO_PATHS.instagram}"/></svg>`,
  },
  messenger: {
    color: "#2563EB",
    tag: "Meta",
    tileBg: "rgba(37,99,235,.16)",
    logo: `<svg viewBox="0 0 24 24" width="24" height="24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><path fill="#2563EB" d="${LOGO_PATHS.messenger}"/></svg>`,
  },
};

/** Tile redondeado (~44px) con el logo real de marca del canal, tintado con su color. */
function channelLogo(id: string): string {
  const v = CHANNEL_VISUAL[id];
  if (!v) return "";
  return `<div style="width:44px;height:44px;flex:none;border-radius:12px;display:flex;align-items:center;justify-content:center;background:${v.tileBg};box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)">${v.logo}</div>`;
}

export async function renderConexiones(env: Env, reqUrl: string): Promise<string> {
  const tr = traductor(env);
  const channels = channelStatuses(env);
  const connected = channels.filter((ch) => ch.ok).length;
  const base = await selfOriginFromRequest(env, reqUrl);

  const cards = channels
    .map((ch) => {
      const v = CHANNEL_VISUAL[ch.id] ?? { color: "var(--accent)", tileBg: "var(--panel2)", logo: "" };

      const badge = ch.ok
        ? `<span style="display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:600;color:var(--ok);flex:none">
             <span style="width:7px;height:7px;border-radius:50%;background:var(--ok);box-shadow:0 0 0 3px rgba(127,183,126,.16)"></span>
             ${esc(tr("conexiones.estadoConectado"))}
           </span>`
        : `<span style="display:inline-flex;align-items:center;gap:6px;font-size:11.5px;color:var(--dim);flex:none">
             <span style="width:7px;height:7px;border-radius:50%;border:1.5px solid var(--dim)"></span>
             ${esc(tr("conexiones.estadoSinConectar"))}
           </span>`;

      const missing = ch.ok
        ? ""
        : `<div style="border-left:2px solid var(--bad);padding:2px 0 2px 10px;display:flex;flex-direction:column;gap:4px">
             <div class="text-[11.5px]" style="color:var(--bad);font-weight:600">${esc(tr("conexiones.faltaConfigurar"))} <span class="font-mono" style="font-weight:500">${ch.missing
               .map(esc)
               .join(", ")}</span></div>
             <div class="text-dim text-[11.5px]" style="line-height:1.5">${esc(ch.howTo)}</div>
           </div>`;

      const webhook =
        ch.webhookPath && base
          ? `<div style="display:flex;flex-direction:column;gap:6px">
               <div style="font-size:9.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--dim)">Webhook</div>
               <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                 <span class="font-mono text-dim text-[10.5px]" style="border:1px solid var(--line);padding:6px 10px;background:var(--bg);flex:1;min-width:0;overflow-wrap:anywhere">${esc(base + ch.webhookPath)}</span>
                 <button type="button" class="ghostbtn font-mono" style="font-size:10.5px;border:1px solid var(--line);color:var(--cream);padding:6px 10px;cursor:pointer;background:none;display:inline-flex;align-items:center;gap:5px;white-space:nowrap;flex:none"
                         onclick="navigator.clipboard.writeText('${esc(base + ch.webhookPath)}');this.innerHTML='${esc(tr("conexiones.botonCopiado"))}'">
                   <i data-lucide="copy" width="12" height="12"></i>${esc(tr("conexiones.botonCopiar"))}
                 </button>
               </div>
             </div>`
          : "";

      // El canal web no se conecta con un webhook: se conecta pegando este
      // <script> en el sitio. Es su equivalente, así que va en el mismo lugar.
      const embed =
        ch.id === "web" && base
          ? (() => {
              const tag = `<script src="${base}/widget.js"></script>`;
              return `<div style="display:flex;flex-direction:column;gap:6px">
               <div style="font-size:9.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--dim)">${tr("conexiones.pegarAntesDeBody")}</div>
               <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                 <span class="font-mono text-dim text-[10.5px]" style="border:1px solid var(--line);padding:6px 10px;background:var(--bg);flex:1;min-width:0;overflow-wrap:anywhere">${esc(tag)}</span>
                 <button type="button" class="ghostbtn font-mono" style="font-size:10.5px;border:1px solid var(--line);color:var(--cream);padding:6px 10px;cursor:pointer;background:none;display:inline-flex;align-items:center;gap:5px;white-space:nowrap;flex:none"
                         onclick="navigator.clipboard.writeText(this.parentNode.querySelector('span').textContent);this.innerHTML='${esc(tr("conexiones.botonCopiado"))}'">
                   <i data-lucide="copy" width="12" height="12"></i>${esc(tr("conexiones.botonCopiar"))}
                 </button>
               </div>
               <div class="text-dim text-[11px]" style="line-height:1.55">${esc(tr("conexiones.widgetAtributos"))}
                 <span class="font-mono" style="color:var(--cream)">data-tema</span> (suave · minimal · oscuro · vidrio),
                 <span class="font-mono" style="color:var(--cream)">data-color</span>,
                 <span class="font-mono" style="color:var(--cream)">data-posicion</span>.
                 ${esc(tr("conexiones.widgetIncrustado"))}</div>
             </div>`;
            })()
          : "";

      const security = ch.securityNote
        ? `<div class="text-[11px]" style="color:var(--warn,#e9ad4f);line-height:1.5">⚠ ${esc(ch.securityNote)}</div>`
        : "";

      const tag = v.tag
        ? `<span style="font-size:9px;letter-spacing:.08em;color:var(--dim);border:1px solid var(--line);padding:1px 6px;text-transform:uppercase;flex:none">${esc(v.tag)}</span>`
        : "";

      return `
        <div class="card" style="background:var(--panel);border:1px solid var(--line);border-top:2px solid ${ch.ok ? v.color : "var(--line)"};padding:20px;display:flex;flex-direction:column;gap:14px;${ch.ok ? `box-shadow:0 12px 28px -18px ${v.color}` : ""}">
          <div style="display:flex;align-items:flex-start;gap:13px">
            ${channelLogo(ch.id)}
            <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:6px">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
                <div class="font-display font-semibold text-cream" style="font-size:14.5px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;line-height:1.3">
                  <span>${esc(ch.name)}</span>
                  ${tag}
                </div>
                ${badge}
              </div>
              <p class="text-muted text-[12px]" style="margin:0;line-height:1.5">${esc(ch.desc)}</p>
            </div>
          </div>
          ${missing}
          ${security}
          ${webhook}
          ${embed}
        </div>`;
    })
    .join("");

  // Primer uso: nadie ha conectado un canal todavía. En vez de dejar puras
  // tarjetas grises, explicamos qué es esta tab y ofrecemos que Claude Code
  // guíe la conexión de punta a punta (sacar credenciales → secrets → probar).
  const emptyGuide =
    connected === 0
      ? `
      <div style="border:1px solid var(--line);background:var(--panel);padding:16px 18px;display:flex;flex-direction:column;gap:8px">
        <div class="text-cream" style="font-size:13px;font-weight:600">${esc(tr("conexiones.vacioTitulo"))}</div>
        <p class="text-muted text-[12.5px]" style="margin:0;max-width:640px;line-height:1.6">${tr("conexiones.vacioTexto")}</p>
        ${renderConfigPrompt(
          esc(tr("conexiones.promptConectarCanal")),
          esc(tr("conexiones.promptAyuda")),
        tr,
        )}
      </div>`
      : "";

  const body = `
    <div style="display:flex;flex-direction:column;gap:20px">
      <div style="display:flex;flex-direction:column;gap:4px">
        <h2 class="font-display font-semibold text-cream" style="font-size:16px;display:flex;align-items:baseline;gap:8px">
          ${esc(tr("conexiones.tituloCanales"))}
          <span style="font-size:13px;font-weight:700;color:${connected === channels.length ? "var(--ok)" : "var(--accent)"}">${connected} / ${channels.length}</span>
        </h2>
        <p class="text-muted text-[12.5px]" style="max-width:640px;line-height:1.6">${esc(tr("conexiones.introSecrets"))} <span class="font-mono" style="color:var(--cream)">wrangler secret put NOMBRE</span> ${esc(tr("conexiones.introSecretsFin"))}</p>
      </div>
      ${emptyGuide}
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(350px,1fr));gap:16px">
        ${cards}
      </div>
    </div>`;

  return layout({ title: esc(tr("nav.conexiones")), activeTab: "conexiones", body, env });
}

/** Resumen corto para el badge de salud del Resumen. */
export function connectionsSummary(env: Env): { connected: number; total: number } {
  const channels = channelStatuses(env);
  return { connected: channels.filter((ch) => ch.ok).length, total: channels.length };
}
