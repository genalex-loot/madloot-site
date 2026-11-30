/**
 * Password-reset and email-confirmation links from the mobile app currently
 * open https://getmadloot.com (the marketing homepage), not /app/.
 * This forwards those links to the web app, which already completes the session
 * and shows the "choose a new password" form.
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

    if (!flag(query) && !flag(hashParams)) return;
    location.replace('/app/' + search + hash);
  } catch (e) {
    // If this ever fails, leave the visitor on the current page.
  }
})();
