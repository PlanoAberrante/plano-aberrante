import { EmailMessage } from "cloudflare:email";

const FROM = "web@planoaberrante.com";
const FROM_NAME = "Plano Aberrante · Web";

const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const encWord = (s) => `=?UTF-8?B?${b64(s)}?=`;
const wrap = (s) => s.replace(/.{1,76}/g, "$&\r\n");
const clean = (s, max) => String(s ?? "").replace(/\r/g, "").trim().slice(0, max);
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

    // Antispam: campo trampa relleno o envío demasiado rápido → fingimos éxito y no enviamos.
    if (clean(data.website, 200) || Number(data.elapsed) < 3000) return json({ ok: true });

    if (!name || !message || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email) || /[\n<>]/.test(name)) {
      return json({ ok: false, error: "invalid" }, 422);
    }
    if (!env.TO_EMAIL) return json({ ok: false, error: "not_configured" }, 500);

    const text =
      `Nuevo mensaje desde el formulario de planoaberrante.com\n\n` +
      `Nombre: ${name}\nEmail: ${email}\nIdioma de la web: ${lang}\nPágina: ${page}\n\n` +
      `${message}\n\n— Responde a este correo para contestar directamente a ${name}.`;

    const msgId = `<${crypto.randomUUID()}@planoaberrante.com>`;
    const raw =
      [
        `From: ${encWord(FROM_NAME)} <${FROM}>`,
        `To: <${env.TO_EMAIL}>`,
        `Reply-To: ${encWord(name)} <${email}>`,
        `Subject: ${encWord(`Web · Mensaje de ${name}`)}`,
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
