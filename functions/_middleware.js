// Fuerza HTTPS y redirige plano-aberrante.pages.dev y www.planoaberrante.com al dominio principal (301 permanente)
const CANONICAL = 'planoaberrante.com';
const OLD_HOSTS = ['plano-aberrante.pages.dev', 'www.planoaberrante.com'];

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const proto = context.request.headers.get('x-forwarded-proto');
  const insecure = url.protocol === 'http:' || proto === 'http';
  if (OLD_HOSTS.includes(url.hostname) || (insecure && url.hostname === CANONICAL)) {
    url.hostname = CANONICAL;
    url.protocol = 'https:';
    url.port = '';
    return Response.redirect(url.toString(), 301);
  }
  return context.next();
}
