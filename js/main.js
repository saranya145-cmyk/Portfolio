/* Navigation, reveal effects, expertise explorer, filters, contact form and resume download. */
(function () {
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Navigation */
  var nav = $('#nav'), menu = $('#menu'), burger = $('#burger');
  function solid() { nav.classList.toggle('solid', window.scrollY > 40); }
  window.addEventListener('scroll', solid, { passive: true }); solid();
  function setMenu(open) {
    menu.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  burger.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });

  /* In-page links scroll without changing the address */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    var target = document.getElementById(a.getAttribute('href').slice(1));
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  });

  /* Active section and scroll reveal */
  var links = $$('.menu a');
  var spy = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      links.forEach(function (a) {
        if (a.getAttribute('href') === '#' + en.target.id) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.forEach(function (a) { var s = $(a.getAttribute('href')); if (s) spy.observe(s); });
  var seen = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); seen.unobserve(en.target); } });
  }, { threshold: 0.08 });
  $$('.reveal').forEach(function (el) { seen.observe(el); });

  /* Specialty chips and radial explorer read from the expertise cards */
  $$('[data-open]').forEach(function (b) {
    b.addEventListener('click', function () {
      var card = document.getElementById('x-' + b.dataset.open);
      card.classList.add('in');
      $('details', card).open = true;
      card.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
      card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash');
      $('summary', card).focus({ preventScroll: true });
    });
  });
  var cards = $$('.bento .card'), radial = $('#radial'), spokes = $('#spokes');
  cards.forEach(function (card, i) {
    var ang = -Math.PI / 2 + i * 2 * Math.PI / cards.length;
    var line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', 250); line.setAttribute('y1', 250);
    line.setAttribute('x2', 250 + 185 * Math.cos(ang)); line.setAttribute('y2', 250 + 185 * Math.sin(ang));
    spokes.appendChild(line);
    var node = document.createElement('button');
    node.type = 'button'; node.className = 'node'; node.setAttribute('aria-pressed', 'false');
    node.textContent = $('h3', card).textContent.replace(' rehabilitation', '').replace(' and language therapy', ' therapy').replace(' management', '');
    node.style.left = (50 + 37 * Math.cos(ang)) + '%';
    node.style.top = (50 + 37 * Math.sin(ang)) + '%';
    node.addEventListener('click', function () {
      $$('.node', radial).forEach(function (n) { n.setAttribute('aria-pressed', String(n === node)); });
      $$('line', spokes).forEach(function (l) { l.classList.toggle('on', l === line); });
      $('#ex-title').textContent = $('h3', card).textContent;
      $('#ex-list').innerHTML = $('details ul', card).innerHTML;
    });
    radial.appendChild(node);
  });

  /* Workshop filters */
  var events = $$('.event'), pick = { year: 'all', kind: 'all' };
  function filterRow(holder, key, values, allText) {
    ['all'].concat(values).forEach(function (v) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = v === 'all' ? allText : v === 'undated' ? 'Date not listed' : v;
      b.setAttribute('aria-pressed', String(v === 'all'));
      b.addEventListener('click', function () {
        pick[key] = v;
        $$('button', holder).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        var shown = 0;
        events.forEach(function (ev) {
          ev.hidden = (pick.year !== 'all' && ev.dataset.year !== pick.year) || (pick.kind !== 'all' && ev.dataset.kind !== pick.kind);
          ev.classList.add('in');
          if (!ev.hidden) shown++;
        });
        $('#no-events').hidden = shown > 0;
      });
      holder.appendChild(b);
    });
  }
  function unique(key) { return events.map(function (e) { return e.dataset[key]; }).filter(function (v, i, a) { return a.indexOf(v) === i; }); }
  filterRow($('#year-filter'), 'year', unique('year').sort(), 'All years');
  filterRow($('#kind-filter'), 'kind', unique('kind').sort(), 'All types');
  var none = document.createElement('p');
  none.id = 'no-events'; none.hidden = true;
  none.textContent = 'Nothing matches both filters. Choose "All years" or "All types".';
  $('#events').after(none);

  /* Document preview: shows assets/images/certificates/<id>.jpg when you add it */
  var dialog = $('#doc-dialog');
  $$('.doc-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      var title = $('h3', b.closest('.event')).textContent, body = $('#doc-body');
      $('#doc-title').textContent = title;
      body.textContent = 'No document image has been added for this event yet.';
      var img = new Image();
      img.alt = 'Document for ' + title;
      img.onload = function () { body.textContent = ''; body.appendChild(img); };
      img.src = 'assets/images/certificates/' + b.dataset.doc + '.jpg';
      dialog.showModal();
    });
  });
  $('#doc-close').addEventListener('click', function () { dialog.close(); });

  /* Profile photo: add assets/images/profile.jpg and it appears automatically */
  var photo = new Image();
  photo.onload = function () {
    $$('.portrait').forEach(function (el) {
      el.style.backgroundImage = 'url("' + photo.src + '")';
      el.classList.add('has-photo'); el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Portrait of Saranya S'); el.removeAttribute('aria-hidden');
    });
  };
  photo.src = 'assets/images/profile.jpg';

  /* Copy buttons */
  function copy(text, btn) {
    var old = btn.textContent;
    function done(msg) { btn.textContent = msg; setTimeout(function () { btn.textContent = old; }, 1600); }
    if (!navigator.clipboard) return done('Select and copy');
    navigator.clipboard.writeText(text).then(function () { done('Copied'); }, function () { done('Select and copy'); });
  }
  $$('[data-copy]').forEach(function (b) { b.addEventListener('click', function () { copy(b.dataset.copy, b); }); });

  /* Enquiry form (mailto, no server needed) */
  var form = $('#enquiry'), status = $('#f-status'), fcopy = $('#f-copy'), draft = '';
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = $$('[required]', form).filter(function (f) { return !f.value.trim() || !f.checkValidity(); });
    if (bad.length) {
      status.textContent = 'Please fill in ' + bad.map(function (f) { return $('label[for="' + f.id + '"]').textContent.toLowerCase(); }).join(', ') + '.';
      bad[0].focus(); return;
    }
    var subject = $('#f-sub').value.trim() || 'Professional enquiry';
    draft = $('#f-msg').value.trim() + '\n\n' + $('#f-name').value.trim() + '\n' + $('#f-email').value.trim();
    window.location.href = 'mailto:saranyasubramanian145@gmail.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(draft);
    status.textContent = 'If your email app did not open, copy the message and send it to saranyasubramanian145@gmail.com.';
    fcopy.hidden = false;
  });
  fcopy.addEventListener('click', function () { copy(draft, fcopy); });

  /* Resume download. The claude.ai preview needs its own save method; a normal website uses the link as is. */
  var saver = null;
  if (window.claude && window.claude.use) window.claude.use('downloads').then(function (d) { saver = d; });
  document.addEventListener('click', function (e) {
    var a = e.target.closest('.js-resume');
    if (!a || !saver) return;
    e.preventDefault();
    fetch(a.getAttribute('href')).then(function (r) { return r.blob(); })
      .then(function (blob) { return saver.save({ filename: 'Saranya_S_Resume.pdf', data: blob }); })
      .catch(function () {});
  });

  /* Keep typed text and game progress if the preview reloads with a new version */
  var hot = window.claude && window.claude.hot, ids = ['f-name', 'f-email', 'f-sub', 'f-msg'];
  function restore(d) {
    if (d && d.form) ids.forEach(function (id, i) { if (d.form[i]) document.getElementById(id).value = d.form[i]; });
    if (d && d.game && window.SoundQuest) window.SoundQuest.restore(d.game);
  }
  if (hot && hot.snapshot) hot.snapshot(function () {
    return { form: ids.map(function (id) { return document.getElementById(id).value; }), game: window.SoundQuest && window.SoundQuest.state() };
  });
  if (hot && hot.ready) hot.ready(restore); else restore(hot && hot.data);
})();
