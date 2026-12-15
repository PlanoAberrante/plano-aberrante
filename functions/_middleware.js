// Redirige plano-aberrante.pages.dev y www.planoaberrante.com al dominio principal (301 permanente)
const CANONICAL = 'planoaberrante.com';
const OLD_HOSTS = ['plano-aberrante.pages.dev', 'www.planoaberrante.com'];

export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (OLD_HOSTS.includes(url.hostname)) {
    url.hostname = CANONICAL;
    url.protocol = 'https:';
    url.port = '';
    return Response.redirect(url.toString(), 301);
  }
  return context.next();
}
