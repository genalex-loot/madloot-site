/**
 * Runs first in <head> on marketing pages (not /app/).
 *
 * 1. Password-reset and email-confirmation links from the mobile app currently
 *    open https://getmadloot.com (the marketing homepage), not /app/.
 *    This forwards those links to the web app, which completes the session.
 *
 * 2. Logged-in members who open the homepage (/) go straight to /app/, using a
 *    synchronous localStorage session check so the marketing page does not flash.
 *    Logged-out visitors keep the homepage. /privacy, /terms, /support and
 *    /submit are never redirected. Escape hatch: /?home=1 (links from /app use it).
 */
(function () {
  try {
    var path = location.pathname || '/';
    if (path === '/app' || path.indexOf('/app/') === 0) return;

    var search = location.search || '';
    var hash = location.hash || '';
    var query = new URLSearchParams(search.charAt(0) === '?' ? search.slice(1) : search);
    var hashParams = new URLSearchParams(hash.charAt(0) === '#' ? hash.slice(1) : hash);

    function flag(params) {
      var type = params.get('type');
      return (
        params.has('code') ||
        params.has('access_token') ||
        params.has('refresh_token') ||
        params.has('token_hash') ||
        type === 'recovery' ||
        type === 'signup' ||
        type === 'magiclink' ||
        type === 'invite' ||
        type === 'email_change'
      );
    }

    if (flag(query) || flag(hashParams)) {
      location.replace('/app/' + search + hash);
      return;
    }

    var isHome = path === '/' || path === '/index.html' || path === '/index.htm';
    if (!isHome) return;

    var stay = (query.get('home') || '').toLowerCase();
    if (stay === '1' || stay === 'true' || stay === 'yes') return;

    if (hasStoredSession()) {
      location.replace('/app/');
    }
  } catch (e) {
    // If this ever fails, leave the visitor on the current page.
  }

  function hasStoredSession() {
    try {
      var prefix = 'sb-';
      var suffix = '-auth-token';
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (!key || key.indexOf(prefix) !== 0 || key.indexOf(suffix) === -1) continue;
        var raw = localStorage.getItem(key);
        if (!raw) continue;
        var parsed = JSON.parse(raw);
        var session = parsed && (parsed.currentSession || parsed);
        if (session && (session.access_token || session.refresh_token)) return true;
      }
    } catch (e) {
      return false;
    }
    return false;
  }
})();
