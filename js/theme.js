/* Light/dark theme. Runs in <head> so there is no flash of the wrong theme. */
(function () {
  var root = document.documentElement, saved = null;
  root.classList.add('js');
  try { saved = localStorage.getItem('ss-theme'); } catch (e) {}
  var dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  root.setAttribute('data-theme', dark ? 'dark' : 'light');

  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.getElementById('theme');
    function label() {
      btn.setAttribute('aria-label', root.getAttribute('data-theme') === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    }
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('ss-theme', next); } catch (e) {}
      label();
    });
    label();
  });
})();
