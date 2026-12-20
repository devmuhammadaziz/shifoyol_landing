/* Runs in <head>, before first paint (external file on purpose: the inline theme script is pinned by a CSP hash in netlify.toml).
   For ?lang=ru / ?lang=en (or a saved choice): set <html lang> now and start fetching the locale file early,
   so the page does not flash Uzbek. main.js picks up window.__i18nPre. A 2.5 s failsafe always un-hides the hero. */
(function () {
    try {
        var q = new URLSearchParams(location.search).get('lang');
        var lg = (q === 'uz' || q === 'ru' || q === 'en') ? q : (localStorage.getItem('language') || 'uz');
        if (lg === 'ru' || lg === 'en') {
            var root = document.documentElement;
            root.lang = lg;
            root.classList.add('i18n-pending');
            setTimeout(function () { root.classList.remove('i18n-pending'); }, 2500);
            window.__i18nPre = fetch('locales/' + lg + '/translation.json?v=78')
                .then(function (r) { return r.ok ? r.json() : null; })
                .catch(function () { return null; });
        }
    } catch (e) {}
})();
