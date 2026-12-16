import { EmailMessage } from "cloudflare:email";

const FROM = "web@planoaberrante.com";
const FROM_NAME = "Plano Aberrante · Web";

const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const encWord = (s) => `=?UTF-8?B?${b64(s)}?=`;
const wrap = (s) => s.replace(/.{1,76}/g, "$&\r\n");
const clean = (s, max) => String(s ?? "").replace(/\r/g, "").trim().slice(0, max);
const BUDGETS = {
  lt500: "Menos de 500 €",
  "500-1500": "500 – 1.500 €",
  "1500-3000": "1.500 – 3.000 €",
  "3000-6000": "3.000 – 6.000 €",
  gt6000: "Más de 6.000 €",
  unknown: "Aún no lo sabe",
};

// Prueba de trabajo que hace el navegador: SHA-256(ts:email:nonce) debe empezar por "000".
async function powOk(ts, email, nonce) {
  ts = Number(ts);
  const now = Date.now();
  if (!Number.isFinite(ts) || ts > now + 5 * 60e3 || ts < now - 6 * 3600e3) return false;
  if (!Number.isInteger(Number(nonce)) || Number(nonce) < 0) return false;
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${ts}:${email.toLowerCase()}:${Number(nonce)}`));
  const h = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return h.startsWith("000");
}

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8" } });

export default {
  async fetch(request, env) {
    if (request.method !== "POST") return json({ ok: false, error: "method" }, 405);

    let data;
    try {
      data = await request.json();
    } catch {
      return json({ ok: false, error: "bad_request" }, 400);
    }

    const name = clean(data.name, 120);
    const email = clean(data.email, 200);
    const message = clean(data.message, 5000);
    const lang = clean(data.lang, 5) || "es";
    const page = clean(data.page, 300);
    const budget = BUDGETS[clean(data.budget, 20)] || "";

    // Antispam 1: límite de envíos por IP (3 por minuto).
    const ip = request.headers.get("x-client-ip") || "unknown";
    if (env.RL) {
      try {
        const { success } = await env.RL.limit({ key: ip });
        if (!success) return json({ ok: false, error: "rate" }, 429);
      } catch (e) {
        console.error("ratelimit", e && e.message);
      }
    }

    // Antispam 2: campo trampa relleno, envío demasiado rápido o demasiados enlaces → fingimos éxito y no enviamos.
    const links = (message.match(/https?:\/\/|www\./gi) || []).length;
    if (clean(data.website, 200) || Number(data.elapsed) < 3000 || links > 3 || /https?:|www\./i.test(name))
      return json({ ok: true });

    // Antispam 3: el navegador tiene que haber resuelto la prueba de trabajo.
    if (!(await powOk(data.ts, email, data.nonce))) return json({ ok: true });

    if (!name || !message || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email) || /[\n<>]/.test(name)) {
      return json({ ok: false, error: "invalid" }, 422);
    }
    if (!env.TO_EMAIL) return json({ ok: false, error: "not_configured" }, 500);

    const text =
      `Nuevo mensaje desde el formulario de planoaberrante.com\n\n` +
      `Nombre: ${name}\nEmail: ${email}\nPresupuesto: ${budget || "No indicado"}\nIdioma de la web: ${lang}\nPágina: ${page}\n\n` +
      `${message}\n\n— Responde a este correo para contestar directamente a ${name}.`;

    const msgId = `<${crypto.randomUUID()}@planoaberrante.com>`;
    const raw =
      [
        `From: ${encWord(FROM_NAME)} <${FROM}>`,
        `To: <${env.TO_EMAIL}>`,
        `Reply-To: ${encWord(name)} <${email}>`,
        `Subject: ${encWord(`Web · Mensaje de ${name}${budget ? ` · ${budget}` : ""}`)}`,
        `Date: ${new Date().toUTCString()}`,
        `Message-ID: ${msgId}`,
        `MIME-Version: 1.0`,
        `Content-Type: text/plain; charset=UTF-8`,
        `Content-Transfer-Encoding: base64`,
        ``,
        wrap(b64(text)),
      ].join("\r\n");

    try {
      await env.MAILER.send(new EmailMessage(FROM, env.TO_EMAIL, raw));
      return json({ ok: true });
    } catch (e) {
      console.error("send failed", e && e.message);
      return json({ ok: false, error: "send_failed" }, 502);
    }
  },
};
