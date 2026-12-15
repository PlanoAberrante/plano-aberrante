// Recibe el formulario de contacto y lo pasa al Worker "plano-aberrante-contacto"
// (service binding CONTACT, configurado en el panel de Cloudflare Pages).
const ORIGIN = "https://planoaberrante.com";

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin");
  if (origin && origin !== ORIGIN) return new Response("Forbidden", { status: 403 });
  if (!env.CONTACT) return Response.json({ ok: false, error: "not_configured" }, { status: 500 });
  const body = await request.text();
  if (body.length > 20000) return Response.json({ ok: false, error: "too_large" }, { status: 413 });
  return env.CONTACT.fetch("https://contacto.internal/", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

export function onRequest() {
  return new Response("Method Not Allowed", { status: 405, headers: { allow: "POST" } });
}
