/* Career timeline: role filter and scroll progress line. */
(function () {
  var list = document.getElementById('timeline');
  var buttons = document.querySelectorAll('[data-role]');
  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      buttons.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      var want = b.dataset.role;
      list.querySelectorAll('.role').forEach(function (li) {
        li.hidden = want !== 'all' && li.dataset.cat.split(' ').indexOf(want) < 0;
        li.classList.add('in');
      });
      update();
    });
  });
  function update() {
    var r = list.getBoundingClientRect();
    var p = (window.innerHeight * 0.65 - r.top) / r.height;
    list.style.setProperty('--progress', Math.max(0, Math.min(1, p)).toFixed(3));
  }
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  list.addEventListener('toggle', update, true);
  update();
})();
