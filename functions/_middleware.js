// Canonicalize www to the apex. Other hosts fall through to static assets
// and any additional Pages Functions (for example /app/).
export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.hostname === 'www.getmadloot.com') {
    return Response.redirect('https://getmadloot.com' + url.pathname + url.search, 301);
  }
  return context.next();
}
