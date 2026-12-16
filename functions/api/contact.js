// Recibe el formulario de contacto y lo pasa al Worker "plano-aberrante-contacto"
// (service binding CONTACT, configurado en el panel de Cloudflare Pages).
const ORIGIN = "https://planoaberrante.com";

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin");
  if (origin !== ORIGIN) return new Response("Forbidden", { status: 403 });
  if (!(request.headers.get("content-type") || "").includes("application/json"))
    return Response.json({ ok: false, error: "bad_request" }, { status: 415 });
  if (!env.CONTACT) return Response.json({ ok: false, error: "not_configured" }, { status: 500 });
  const body = await request.text();
  if (body.length > 20000) return Response.json({ ok: false, error: "too_large" }, { status: 413 });
  return env.CONTACT.fetch("https://contacto.internal/", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-client-ip": request.headers.get("cf-connecting-ip") || "",
    },
    body,
  });
}

export function onRequest() {
  return new Response("Method Not Allowed", { status: 405, headers: { allow: "POST" } });
}
