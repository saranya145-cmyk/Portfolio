/* Sound Quest: a small 3D game that walks through the career on this page.
   Roles come from the #timeline list and events from the #events list, so edit the HTML and the game follows. */
window.SoundQuest = (function () {
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var SHORT = { communikare: 'Communikare', bhaarath: 'Bhaarath Medical College', sree: "Sree's Rehabilitation", shakthi: 'Shakthi Centre',
    apollo: 'Apollo Hospital', deepam: 'Deepam Hospital', parvathi: 'Parvathi Hospital', prs: 'PRS Neuroscience', kanav: 'Kanav Rehab' };
  var ROOF = [0x164e4b, 0xd5b77a, 0x4f8c80];

  var root = $('#game'), canvas = $('#world'), intro = $('#g-intro'), card = $('#g-card'), toastEl = $('#g-toast'),
    stick = $('#stick'), knob = $('#stick i'), mini = $('#minimap').getContext('2d');
  var found = {}, got = {}, stations = [], notes = [], bars = [], rings = [], confetti = null;
  var renderer, scene, camera, player, legs, arrow, pingRing, sun, built = false, raf = 0, started = false;
  var keys = {}, joy = { x: 0, y: 0, id: null }, route = [], opener = null, last = 0, clock = 0;
  var shownCard = null, dismissed = null, cardTimer = 0, toastTimer = 0, pingT = -1, ringTimer = 0, finished = false;
  var soundOn = false, audio, coarse = window.matchMedia('(pointer:coarse)').matches;

  /* ---------- Path: a cochlea-like spiral, walked from the outside in ---------- */
  var R0 = 56, R1 = 13, TURNS = 2.1, SAMPLES = 600, path = [], lengths = [0];
  function spiral(t) { var a = t * TURNS * Math.PI * 2, r = R0 - (R0 - R1) * t; return { x: r * Math.cos(a), z: r * Math.sin(a), a: a, r: r }; }
  for (var s = 0; s <= SAMPLES; s++) {
    path.push(spiral(s / SAMPLES));
    if (s) lengths.push(lengths[s - 1] + Math.hypot(path[s].x - path[s - 1].x, path[s].z - path[s - 1].z));
  }
  function atLength(f) { /* index of the sample at fraction f of the path length */
    var want = f * lengths[SAMPLES];
    for (var i = 0; i <= SAMPLES; i++) if (lengths[i] >= want) return i;
    return SAMPLES;
  }

  /* ---------- Small helpers ---------- */
  function mat(color, extra) { var o = { color: color, flatShading: true }; for (var k in extra) o[k] = extra[k]; return new THREE.MeshLambertMaterial(o); }
  function mesh(geo, material, x, y, z, parent) {
    var m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = true; (parent || scene).add(m); return m;
  }
  function label(text, sub) {
    var c = document.createElement('canvas'); c.width = 640; c.height = 168;
    var g = c.getContext('2d');
    g.fillStyle = 'rgba(12,44,43,0.9)';
    g.beginPath(); g.moveTo(36, 0); g.arcTo(640, 0, 640, 168, 36); g.arcTo(640, 168, 0, 168, 36); g.arcTo(0, 168, 0, 0, 36); g.arcTo(0, 0, 640, 0, 36); g.fill();
    g.textAlign = 'center'; g.fillStyle = '#F6F3EB'; g.font = '46px Newsreader, Georgia, serif';
    g.fillText(text, 320, 72, 600);
    g.fillStyle = '#D5B77A'; g.font = '36px "Atkinson Hyperlegible", sans-serif'; g.fillText(sub, 320, 128, 600);
    var tex = new THREE.CanvasTexture(c); tex.anisotropy = 4;
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    sp.scale.set(8, 2.1, 1); sp.renderOrder = 5; return sp;
  }

  /* ---------- World ---------- */
  function build() {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, coarse ? 1.5 : 2));
    renderer.shadowMap.enabled = !coarse;
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d3533);
    scene.fog = new THREE.Fog(0x0d3533, 55, 150);
    camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);
    scene.add(new THREE.HemisphereLight(0xfdf9ee, 0x23504c, 0.78));
    sun = new THREE.DirectionalLight(0xffe9c2, 0.55);
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    var sc = sun.shadow.camera; sc.left = sc.bottom = -35; sc.right = sc.top = 35;
    scene.add(sun); scene.add(sun.target);

    var ground = mesh(new THREE.CylinderGeometry(70, 70, 2, 96), mat(0x79a899), 0, -1, 0);
    ground.receiveShadow = true; ground.castShadow = false;
    mesh(new THREE.CylinderGeometry(70, 12, 42, 40, 3, true), mat(0x164e4b), 0, -23, 0);

    for (var rr = 9; rr < 70; rr += 6.5) {
      var rip = new THREE.Mesh(new THREE.RingGeometry(rr, rr + 0.35, 128), new THREE.MeshBasicMaterial({ color: 0xb4d3c6 }));
      rip.rotation.x = -Math.PI / 2; rip.position.y = 0.015; scene.add(rip);
    }
    buildPath();
    buildStations();
    buildNotes();
    buildTower();
    buildScenery();
    buildPlayer();

    for (var i = 0; i < 8; i++) {
      var r = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 48), new THREE.MeshBasicMaterial({ color: 0xf6f3eb, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
      r.rotation.x = -Math.PI / 2; r.userData.life = 0; scene.add(r); rings.push(r);
    }
    pingRing = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 96), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    pingRing.rotation.x = -Math.PI / 2; scene.add(pingRing);
    built = true;
    refresh();
    size();
  }

  function buildPath() {
    var verts = [], idx = [], W = 2.8;
    path.forEach(function (p, i) {
      var cx = Math.cos(p.a), cz = Math.sin(p.a);
      verts.push(p.x + cx * W, 0.04, p.z + cz * W, p.x - cx * W, 0.04, p.z - cz * W);
      if (i < SAMPLES) { var n = i * 2; idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
    });
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setIndex(idx); g.computeVertexNormals();
    var road = new THREE.Mesh(g, mat(0xf1ead8, { side: THREE.DoubleSide })); road.receiveShadow = true; scene.add(road);
    var dash = new THREE.BoxGeometry(0.28, 0.06, 1.1), gold = mat(0xd5b77a);
    for (var f = 0.008; f < 1; f += 0.0085) {
      var k = atLength(f), a = path[k], b = path[Math.min(SAMPLES, k + 1)];
      var d = mesh(dash, gold, a.x, 0.09, a.z); d.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); d.castShadow = false;
    }
  }

  function buildStations() {
    var roles = $$('#timeline .role').sort(function (a, b) { return a.dataset.start.localeCompare(b.dataset.start); });
    roles.forEach(function (li, i) {
      var f = 0.05 + i * (0.86 / Math.max(1, roles.length - 1)), k = atLength(f), p = path[k];
      var x = p.x + Math.cos(p.a) * 6.5, z = p.z + Math.sin(p.a) * 6.5;
      var g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.atan2(p.x - x, p.z - z); scene.add(g);
      mesh(new THREE.BoxGeometry(5.4, 3.4, 4), mat(0xfbf8ef, { emissive: 0x3a3830 }), 0, 1.7, 0, g);
      var roof = mesh(new THREE.ConeGeometry(4.3, 2.2, 4), mat(ROOF[i % 3]), 0, 4.5, 0, g); roof.rotation.y = Math.PI / 4; roof.scale.z = 0.76;
      mesh(new THREE.BoxGeometry(1.1, 1.9, 0.2), mat(0x164e4b), 0, 0.95, 2.05, g);
      [-1.7, 1.7].forEach(function (wx) { mesh(new THREE.BoxGeometry(0.95, 0.95, 0.15), mat(0x9fd3c6, { emissive: 0x1f5a52 }), wx, 2.05, 2.03, g); });
      mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.6, 8), mat(0x24343b), 1.9, 5, -0.8, g);
      var lampMat = mat(0x77878a), lamp = mesh(new THREE.SphereGeometry(0.55, 14, 10), lampMat, 1.9, 6.5, -0.8, g);
      var halo = mesh(new THREE.TorusGeometry(1, 0.07, 8, 32), new THREE.MeshBasicMaterial({ color: 0xf6f3eb }), 1.9, 6.5, -0.8, g); halo.castShadow = false;
      var base = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.55, 48), new THREE.MeshBasicMaterial({ color: 0xf6f3eb, side: THREE.DoubleSide }));
      base.rotation.x = -Math.PI / 2; base.position.y = 0.06; g.add(base);
      var id = li.dataset.id;
      var sp = label(SHORT[id] || $('.role-org', li).textContent, li.dataset.start.slice(0, 4)); sp.position.set(0, 8.6, 0); g.add(sp);
      stations.push({ id: id, x: x, z: z, k: k, lamp: lamp, lampMat: lampMat, halo: halo, base: base,
        org: $('.role-org', li).textContent, dates: $('.role-dates', li).textContent, title: $('.role-title', li).textContent,
        place: $('.role-place', li).textContent, items: $$('ul li', li).map(function (x) { return x.textContent; }) });
    });
  }

  function buildNotes() {
    var list = $$('#events .event').sort(function (a, b) { return (a.dataset.year === 'undated' ? '2025' : a.dataset.year).localeCompare(b.dataset.year === 'undated' ? '2025' : b.dataset.year); });
    var gold = mat(0xf0c96f, { emissive: 0x7a5a14 });
    list.forEach(function (li, i) {
      var f = 0.095 + i * (0.86 / Math.max(1, list.length - 1)), k = atLength(Math.min(0.985, f)), p = path[k];
      var off = [1.4, -1.4, -6, 1.2, -1.2, -6, 1.4, -1.4, 0][i % 9];
      var g = new THREE.Group(); g.position.set(p.x + Math.cos(p.a) * off, 1.6, p.z + Math.sin(p.a) * off); scene.add(g);
      var head = mesh(new THREE.SphereGeometry(0.55, 16, 12), gold, -0.3, -0.5, 0, g); head.scale.set(1.2, 0.85, 1); head.rotation.z = 0.35;
      mesh(new THREE.BoxGeometry(0.16, 1.7, 0.16), gold, 0.28, 0.35, 0, g);
      var flag = mesh(new THREE.BoxGeometry(0.75, 0.24, 0.14), gold, 0.62, 1.0, 0, g); flag.rotation.z = -0.5;
      notes.push({ id: li.dataset.id, g: g, k: k, pop: 0, title: $('h3', li).textContent, host: $('.event-host', li).textContent,
        kind: li.dataset.kind, year: li.dataset.year === 'undated' ? 'Date not listed' : li.dataset.year });
    });
  }

  function buildTower() {
    mesh(new THREE.CylinderGeometry(4, 5, 1.2, 8), mat(0x164e4b), 0, 0.6, 0);
    mesh(new THREE.CylinderGeometry(0.5, 1.1, 9, 8), mat(0xfbf8ef), 0, 5.6, 0);
    for (var i = 0; i < 3; i++) {
      var t = mesh(new THREE.TorusGeometry(1.8 + i * 0.9, 0.14, 8, 40), mat(0xd5b77a, { emissive: 0x4a3810 }), 0, 8 + i * 1.3, 0);
      t.rotation.x = Math.PI / 2; rings.tower = rings.tower || []; rings.tower.push(t);
    }
    var sp = label('Communication', 'Say hello'); sp.position.set(0, 14, 0); scene.add(sp);
  }

  function buildScenery() {
    var geo = new THREE.BoxGeometry(0.6, 1, 0.6); geo.translate(0, 0.5, 0);
    var mats = [mat(0x164e4b), mat(0x4f8c80), mat(0xf6f3eb), mat(0xd5b77a)];
    var seed = 7;
    function rand() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var placed = 0, tries = 0;
    while (placed < 55 && tries++ < 900) {
      var a = rand() * Math.PI * 2, r = 6 + rand() * 62, x = Math.cos(a) * r, z = Math.sin(a) * r;
      var clear = r > 8 && path.every(function (p) { return Math.hypot(p.x - x, p.z - z) > 6; }) &&
        stations.every(function (s) { return Math.hypot(s.x - x, s.z - z) > 8; });
      if (!clear) continue;
      var m = mats[placed % 4];
      for (var i = 0; i < 4; i++) {
        var h = 0.6 + rand() * 2.2, bar = mesh(geo, m, x + i * 0.85, 0, z);
        bar.scale.y = h; bars.push({ m: bar, h: h, ph: rand() * 6 });
      }
      placed++;
    }
    var n = 500, pos = new Float32Array(n * 3);
    for (var j = 0; j < n; j++) { pos[j * 3] = (rand() - 0.5) * 220; pos[j * 3 + 1] = rand() * 40 - 12; pos[j * 3 + 2] = (rand() - 0.5) * 220; }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd5b77a, size: 0.45, transparent: true, opacity: 0.6 })));
  }

  function buildPlayer() {
    player = new THREE.Group(); scene.add(player);
    var body = new THREE.Group(); player.add(body); player.userData.body = body;
    var skin = mat(0xb9805c), hair = mat(0x231712), gold = mat(0xd5b77a, { emissive: 0x3a2c0c });
    legs = [-0.32, 0.32].map(function (x) { return mesh(new THREE.BoxGeometry(0.36, 0.85, 0.42), mat(0x164e4b), x, 0.45, 0, body); });
    mesh(new THREE.CylinderGeometry(0.55, 0.85, 1.5, 10), mat(0xffffff), 0, 1.55, 0, body);
    mesh(new THREE.BoxGeometry(0.16, 1.2, 0.1), mat(0x164e4b), 0, 1.7, 0.7, body).rotation.x = -0.19;
    mesh(new THREE.SphereGeometry(0.66, 18, 14), skin, 0, 2.9, 0, body);
    mesh(new THREE.SphereGeometry(0.71, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hair, 0, 2.96, -0.06, body).rotation.x = -0.35;
    mesh(new THREE.SphereGeometry(0.34, 12, 10), hair, 0, 2.95, -0.72, body);
    [-0.2, 0.2].forEach(function (x) { mesh(new THREE.SphereGeometry(0.07, 8, 6), hair, x, 2.93, 0.62, body); });
    mesh(new THREE.TorusGeometry(0.76, 0.08, 8, 24, Math.PI), gold, 0, 2.92, 0, body);
    [-0.74, 0.74].forEach(function (x) { mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.2, 14), gold, x, 2.86, 0, body).rotation.z = Math.PI / 2; });
    arrow = new THREE.Group(); player.add(arrow);
    var cone = mesh(new THREE.ConeGeometry(0.55, 1.5, 8), new THREE.MeshBasicMaterial({ color: 0xffd27a }), 0, 0, 2.4, arrow);
    cone.rotation.x = Math.PI / 2; arrow.position.y = 4.6; arrow.visible = false;
    var p = path[0]; player.position.set(p.x, 0, p.z);
  }

  /* ---------- Game state ---------- */
  function count(o) { return Object.keys(o).length; }
  function refresh() {
    $('#g-roles').textContent = count(found) + '/' + (stations.length || 9);
    $('#g-events').textContent = count(got) + '/' + (notes.length || 9);
    stations.forEach(function (s) {
      var on = !!found[s.id];
      s.lampMat.color.set(on ? 0xffd27a : 0x77878a); s.lampMat.emissive.set(on ? 0xb8821c : 0x000000);
      s.base.material.color.set(on ? 0xd5b77a : 0xf6f3eb); s.halo.material.color.set(on ? 0xffd27a : 0xf6f3eb);
    });
    notes.forEach(function (n) { if (got[n.id] && !n.pop) n.g.visible = false; if (!got[n.id]) { n.g.visible = true; n.g.scale.setScalar(1); } });
  }
  function toast(text) { toastEl.textContent = text; toastEl.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2600); }
  function chime(freqs) {
    if (!soundOn) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume();
      freqs.forEach(function (f, i) {
        var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.11;
        o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
        o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + 0.45);
      });
    } catch (e) {}
  }

  function el(tag, text, parent) { var n = document.createElement(tag); if (text) n.textContent = text; (parent || card).appendChild(n); return n; }
  function openCard(key, fill) {
    card.innerHTML = '';
    var close = el('button', 'Close'); close.type = 'button';
    close.addEventListener('click', function () { dismissed = key; hideCard(); });
    fill(); card.hidden = false; card.scrollTop = 0; shownCard = key;
  }
  function hideCard() { card.hidden = true; shownCard = null; cardTimer = 0; }
  function contactBlock() {
    var p = el('p'); var a = el('a', 'saranyasubramanian145@gmail.com', p); a.href = 'mailto:saranyasubramanian145@gmail.com';
    el('p', 'Phone: 9176139693');
    var r = el('a', 'Download resume', el('p')); r.href = 'assets/documents/Saranya_S_Resume.pdf'; r.download = 'Saranya_S_Resume.pdf'; r.className = 'js-resume';
  }
  function finish() {
    finished = true; route = [];
    openCard('done', function () {
      el('h3', 'Journey complete');
      el('p', 'You visited all ' + stations.length + ' roles and collected all ' + notes.length + ' events. Get in touch with Saranya:');
      contactBlock();
      var again = el('button', 'Play again'); again.type = 'button'; again.className = 'btn teal';
      again.addEventListener('click', function () { found = {}; got = {}; finished = false; dismissed = null; notes.forEach(function (n) { n.pop = 0; }); player.position.set(path[0].x, 0, path[0].z); hideCard(); refresh(); });
    });
    chime([523, 659, 784, 1047]);
    var n = 260, pos = new Float32Array(n * 3), vel = [];
    for (var i = 0; i < n; i++) {
      pos[i * 3] = player.position.x; pos[i * 3 + 1] = 3; pos[i * 3 + 2] = player.position.z;
      vel.push({ x: (Math.random() - 0.5) * 16, y: 6 + Math.random() * 12, z: (Math.random() - 0.5) * 16 });
    }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (confetti) scene.remove(confetti.m);
    confetti = { m: new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffd27a, size: 0.5 })), vel: vel, life: 3 };
    scene.add(confetti.m);
  }

  function nearestIndex() {
    var best = 0, d = 1e9;
    for (var i = 0; i <= SAMPLES; i += 3) { var q = Math.hypot(path[i].x - player.position.x, path[i].z - player.position.z); if (q < d) { d = q; best = i; } }
    return best;
  }
  function nextGoal() {
    var s = stations.filter(function (s) { return !found[s.id]; })[0];
    if (s) return { k: s.k, x: path[s.k].x, z: path[s.k].z, look: s };
    var n = notes.filter(function (n) { return !got[n.id]; })[0];
    if (n) return { k: n.k, x: n.g.position.x, z: n.g.position.z, look: { x: n.g.position.x, z: n.g.position.z } };
    return { k: SAMPLES, x: 0, z: 8, look: { x: 0, z: 0 } };
  }
  function walkNext() {
    var goal = nextGoal(), from = nearestIndex(), step = goal.k > from ? 6 : -6;
    route = [];
    for (var i = from; step > 0 ? i < goal.k : i > goal.k; i += step) route.push({ x: path[i].x, z: path[i].z });
    route.push({ x: goal.x, z: goal.z });
    dismissed = null;
  }
  function ping() {
    var goal = null, best = 1e9;
    stations.filter(function (s) { return !found[s.id]; }).concat(notes.filter(function (n) { return !got[n.id]; }).map(function (n) { return n.g.position; }))
      .forEach(function (o) { var d = Math.hypot(o.x - player.position.x, o.z - player.position.z); if (d < best) { best = d; goal = o; } });
    pingT = 0;
    if (goal) { arrow.userData.goal = goal; arrow.userData.t = 3.5; arrow.visible = true; toast('Echo: ' + Math.round(best) + ' steps, follow the arrow'); }
    else toast('Everything found. Visit the tower.');
    chime([880, 660]);
  }

  /* ---------- Frame ---------- */
  function step(dt) {
    var vx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + joy.x, vz = (keys.down ? 1 : 0) - (keys.up ? 1 : 0) + joy.y;
    if (vx || vz) route = [];
    else if (route.length) {
      var w = route[0], dx = w.x - player.position.x, dz = w.z - player.position.z, d = Math.hypot(dx, dz);
      if (d < 1) route.shift(); else { vx = dx / d; vz = dz / d; }
    }
    var len = Math.hypot(vx, vz), moving = len > 0.08;
    if (moving) {
      if (len > 1) { vx /= len; vz /= len; }
      var speed = route.length ? 20 : 15;
      player.position.x += vx * speed * dt; player.position.z += vz * speed * dt;
      var want = Math.atan2(vx, vz), b = player.userData.body, diff = Math.atan2(Math.sin(want - b.rotation.y), Math.cos(want - b.rotation.y));
      b.rotation.y += diff * Math.min(1, dt * 12);
      stations.forEach(function (s) {
        var ex = player.position.x - s.x, ez = player.position.z - s.z, q = Math.hypot(ex, ez);
        if (q < 4.3 && q > 0) { player.position.x = s.x + ex / q * 4.3; player.position.z = s.z + ez / q * 4.3; }
      });
      var cq = Math.hypot(player.position.x, player.position.z);
      if (cq > 68) { player.position.multiplyScalar(68 / cq); }
      if (cq < 5.6 && cq > 0) { player.position.multiplyScalar(5.6 / cq); }
      ringTimer -= dt;
      if (ringTimer <= 0) {
        ringTimer = 0.28;
        var free = rings.filter(function (r) { return r.userData.life <= 0; })[0];
        if (free) { free.userData.life = 1; free.position.set(player.position.x, 0.12, player.position.z); }
      }
    }
    legs.forEach(function (l, i) { l.rotation.x = moving ? Math.sin(clock * 12 + i * Math.PI) * 0.6 : 0; });
    player.userData.body.position.y = moving ? Math.abs(Math.sin(clock * 12)) * 0.15 : Math.sin(clock * 2) * 0.04;

    rings.forEach(function (r) { if (r.userData.life > 0) { r.userData.life -= dt * 1.4; var sc = 1 + (1 - r.userData.life) * 3; r.scale.set(sc, sc, sc); r.material.opacity = Math.max(0, r.userData.life) * 0.6; } });
    if (pingT >= 0) { pingT += dt; pingRing.position.set(player.position.x, 0.2, player.position.z); var ps = 1 + pingT * 34; pingRing.scale.set(ps, ps, ps); pingRing.material.opacity = Math.max(0, 1 - pingT / 1.3); if (pingT > 1.3) pingT = -1; }
    if (arrow.visible) {
      var g = arrow.userData.goal; arrow.rotation.y = Math.atan2(g.x - player.position.x, g.z - player.position.z);
      arrow.userData.t -= dt; if (arrow.userData.t <= 0) arrow.visible = false;
    }

    /* discoveries */
    var near = null;
    stations.forEach(function (s, i) {
      var q = Math.hypot(player.position.x - s.x, player.position.z - s.z);
      if (q < 8.6) near = s;
      if (q < 8.6 && !found[s.id]) { found[s.id] = 1; refresh(); toast('Role unlocked: ' + (SHORT[s.id] || s.org)); chime([523, 784]); }
      s.lamp.scale.setScalar(found[s.id] ? 1 : 1 + Math.sin(clock * 4 + i) * 0.18);
      s.halo.rotation.y = clock * 1.6;
      var h = found[s.id] ? 1 : 1 + (clock * 0.8 + i * 0.2) % 1; s.halo.scale.setScalar(found[s.id] ? 1 : h * 0.8);
    });
    notes.forEach(function (n, i) {
      if (n.pop > 0) { n.pop -= dt * 2.2; n.g.position.y += dt * 8; n.g.scale.setScalar(Math.max(0.01, n.pop)); if (n.pop <= 0) { n.pop = 0; n.g.visible = false; n.g.position.y = 1.6; } return; }
      if (got[n.id]) return;
      n.g.rotation.y = clock * 2 + i; n.g.position.y = 1.6 + Math.sin(clock * 3 + i) * 0.3;
      if (Math.hypot(player.position.x - n.g.position.x, player.position.z - n.g.position.z) < 2.3) {
        got[n.id] = 1; n.pop = 1; refresh(); chime([988, 1319]); toast(n.kind + ' collected');
        if (!near) { openCard(n.id, function () { el('h3', n.title); el('p', n.host); el('p', n.kind + ', ' + n.year); }); cardTimer = 5; }
      }
    });
    bars.forEach(function (b) { b.m.scale.y = b.h * (1 + 0.4 * Math.sin(clock * 3 + b.ph)); });
    (rings.tower || []).forEach(function (t, i) { var sc = 1 + Math.sin(clock * 2.4 - i * 0.9) * 0.1; t.scale.set(sc, sc, sc); });

    if (!finished && stations.length && count(found) >= stations.length && count(got) >= notes.length) finish();
    else if (near) {
      if (shownCard !== near.id && dismissed !== near.id && shownCard !== 'done') openCard(near.id, function () {
        el('p', near.dates); el('h3', near.org); el('p', near.title + ', ' + near.place);
        if (near.items.length) { var ul = el('ul'); near.items.forEach(function (t) { el('li', t, ul); }); }
      });
      cardTimer = 0;
    } else if (Math.hypot(player.position.x, player.position.z) < 9) {
      if (shownCard !== 'tower' && dismissed !== 'tower' && shownCard !== 'done') openCard('tower', function () { el('h3', 'Say hello'); el('p', 'You have reached the centre. To talk with Saranya:'); contactBlock(); });
    } else {
      dismissed = null;
      if (cardTimer > 0) { cardTimer -= dt; if (cardTimer <= 0) hideCard(); }
      else if (shownCard && shownCard !== 'done') hideCard();
    }

    if (confetti) {
      var a = confetti.m.geometry.attributes.position;
      confetti.vel.forEach(function (v, i) { v.y -= 14 * dt; a.setXYZ(i, a.getX(i) + v.x * dt, a.getY(i) + v.y * dt, a.getZ(i) + v.z * dt); });
      a.needsUpdate = true; confetti.life -= dt; if (confetti.life <= 0) { scene.remove(confetti.m); confetti = null; }
    }

    var tall = camera.aspect < 0.8, cy = tall ? 35 : 23, cz = tall ? 32 : 26, p = player.position;
    var k = 1 - Math.pow(0.002, dt);
    camera.position.x += (p.x - camera.position.x) * k; camera.position.y += (cy - camera.position.y) * k; camera.position.z += (p.z + cz - camera.position.z) * k;
    camera.lookAt(camera.position.x, 1, camera.position.z - cz - 2);
    sun.position.set(p.x + 18, 40, p.z + 14); sun.target.position.copy(p);
  }

  function drawMap() {
    var S = 150 / 72;
    function X(v) { return 150 + v * S; }
    mini.clearRect(0, 0, 300, 300);
    mini.strokeStyle = 'rgba(246,243,235,.45)'; mini.lineWidth = 6; mini.beginPath();
    path.forEach(function (p, i) { if (i) mini.lineTo(X(p.x), X(p.z)); else mini.moveTo(X(p.x), X(p.z)); });
    mini.stroke();
    stations.forEach(function (s) { mini.fillStyle = found[s.id] ? '#D5B77A' : '#8a9a9c'; mini.fillRect(X(s.x) - 7, X(s.z) - 7, 14, 14); });
    mini.fillStyle = '#ffd27a'; notes.forEach(function (n) { if (got[n.id]) return; mini.beginPath(); mini.arc(X(n.g.position.x), X(n.g.position.z), 4, 0, 7); mini.fill(); });
    mini.fillStyle = '#fff'; mini.strokeStyle = '#164E4B'; mini.lineWidth = 4; mini.beginPath(); mini.arc(X(player.position.x), X(player.position.z), 9, 0, 7); mini.fill(); mini.stroke();
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; clock += dt;
    if (started) step(dt);
    renderer.render(scene, camera);
    drawMap();
  }
  function size() {
    if (!renderer || root.hidden) return;
    renderer.setSize(root.clientWidth, root.clientHeight, false);
    camera.aspect = root.clientWidth / root.clientHeight; camera.updateProjectionMatrix();
  }

  /* ---------- Open, close, input ---------- */
  function outside() { return $$('body > header, body > main, body > footer, body > .skip'); }
  function open(from) {
    opener = from || document.activeElement;
    root.hidden = false; document.body.classList.add('playing');
    outside().forEach(function (n) { n.inert = true; });
    started = false; intro.hidden = false; hideCard();
    try {
      if (!built) {
        build();
        var p = path[0]; camera.position.set(p.x, 21, p.z + 23); camera.lookAt(p.x, 1, p.z - 2);
      }
    } catch (e) {
      if (window.console) console.error(e);
      $('.keys', intro).textContent = 'This browser cannot draw 3D graphics. Everything in the game is also on the portfolio page.';
      $('#g-start').hidden = true; return;
    }
    size();
    $('#g-start').textContent = count(found) || count(got) ? 'Continue' : 'Start';
    $('#g-start').focus();
    last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  function close() {
    root.hidden = true; document.body.classList.remove('playing'); cancelAnimationFrame(raf);
    outside().forEach(function (n) { n.inert = false; });
    keys = {}; joy.x = joy.y = 0; route = [];
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  }

  $$('.js-play').forEach(function (b) { b.addEventListener('click', function () { open(b); }); });
  $('#g-start').addEventListener('click', function () { intro.hidden = true; started = true; this.blur(); });
  $('#g-exit').addEventListener('click', close);
  $('#g-next').addEventListener('click', function (e) { intro.hidden = true; started = true; walkNext(); if (e.detail) this.blur(); });
  $('#g-ping').addEventListener('click', function (e) { if (started) ping(); if (e.detail) this.blur(); });
  $('#g-sound').addEventListener('click', function (e) {
    soundOn = !soundOn; this.textContent = soundOn ? 'Sound on' : 'Sound off'; this.setAttribute('aria-pressed', String(soundOn));
    chime([784]); if (e.detail) this.blur();
  });

  var MAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  document.addEventListener('keydown', function (e) {
    if (root.hidden) return;
    if (e.key === 'Escape') return close();
    if (MAP[e.code]) { e.preventDefault(); if (started) keys[MAP[e.code]] = true; }
    else if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (started && !e.repeat) ping(); }
  });
  document.addEventListener('keyup', function (e) { if (MAP[e.code]) keys[MAP[e.code]] = false; });
  window.addEventListener('blur', function () { keys = {}; });
  window.addEventListener('resize', size);

  var ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  canvas.addEventListener('pointerdown', function (e) {
    if (!started) return;
    ndc.set(e.clientX / root.clientWidth * 2 - 1, -(e.clientY / root.clientHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (ray.ray.intersectPlane(floor, hit)) route = [{ x: hit.x, z: hit.z }];
  });

  function moveStick(e) {
    var r = stick.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2), d = Math.hypot(x, y);
    if (d > 1) { x /= d; y /= d; }
    joy.x = x; joy.y = y; knob.style.transform = 'translate(' + x * 34 + 'px,' + y * 34 + 'px)';
  }
  stick.addEventListener('pointerdown', function (e) { joy.id = e.pointerId; stick.setPointerCapture(e.pointerId); intro.hidden = true; started = true; moveStick(e); });
  stick.addEventListener('pointermove', function (e) { if (e.pointerId === joy.id) moveStick(e); });
  ['pointerup', 'pointercancel'].forEach(function (n) { stick.addEventListener(n, function () { joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; }); });

  if (location.hash === '#play') open();
  window.addEventListener('hashchange', function () { if (location.hash === '#play') open(); });

  return {
    open: open, close: close,
    state: function () { return { found: Object.keys(found), got: Object.keys(got) }; },
    restore: function (d) { (d.found || []).forEach(function (i) { found[i] = 1; }); (d.got || []).forEach(function (i) { got[i] = 1; }); if (built) refresh(); }
  };
})();
