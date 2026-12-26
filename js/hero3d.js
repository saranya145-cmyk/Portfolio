/* 3D cochlea. Each dot sits at a distance "u" from the base (0) to the apex (1).
   The pitch slider picks the responding place with the Greenwood function for the human cochlea:
   F = 165.4 * (10^(2.1x) - 0.88), where x is the fraction of the length measured from the apex. */
(function () {
  var canvas = document.getElementById('cochlea'), slider = document.getElementById('freq'), out = document.getElementById('freq-out');
  var LOW = 125, HIGH = 8000, freq = 1000, place = 0.5;

  function apply() {
    freq = LOW * Math.pow(HIGH / LOW, slider.value / 1000);
    var x = Math.log10(freq / 165.4 + 0.88) / 2.1;
    place = 1 - x;
    var shown = freq < 1000 ? Math.round(freq / 5) * 5 : Math.round(freq / 50) * 50;
    var where = x < 0.34 ? 'toward the apex' : x < 0.66 ? 'middle turn' : 'toward the base';
    out.textContent = shown.toLocaleString('en-IN') + ' Hz, ' + where;
    slider.setAttribute('aria-valuetext', out.textContent);
  }
  slider.value = Math.round(1000 * Math.log(1000 / LOW) / Math.log(HIGH / LOW));
  slider.addEventListener('input', apply); apply();

  /* Soft tone, only when pressed */
  var audio;
  document.getElementById('tone').addEventListener('click', function () {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
      var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + 1);
    } catch (e) {}
  });

  var renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true }); }
  catch (e) { canvas.parentNode.classList.add('no-webgl'); document.querySelectorAll('.end-label').forEach(function (l) { l.hidden = true; }); return; }
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  var scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100), group = new THREE.Group();
  scene.add(group);

  function centre(u) {
    var a = u * 2.6 * Math.PI * 2 + 0.4, r = 3.5 * Math.exp(-1.3 * u);
    return new THREE.Vector3(r * Math.cos(a), -1.1 + 2.5 * u, r * Math.sin(a));
  }
  var N = window.innerWidth < 700 ? 7000 : 15000;
  var pos = new Float32Array(N * 3), us = new Float32Array(N), rnd = new Float32Array(N);
  for (var i = 0; i < N; i++) {
    var u = Math.pow(Math.random(), 1.45), c = centre(u), a = u * 2.6 * Math.PI * 2 + 0.4;
    var tube = 0.46 * (1 - u) + 0.14, th = Math.random() * Math.PI * 2;
    var k = Math.random() < 0.8 ? 1 : Math.random();
    var radial = Math.cos(th) * tube * k;
    pos[i * 3] = c.x + Math.cos(a) * radial;
    pos[i * 3 + 1] = c.y + Math.sin(th) * tube * k;
    pos[i * 3 + 2] = c.z + Math.sin(a) * radial;
    us[i] = u; rnd[i] = Math.random();
  }
  var geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('u', new THREE.BufferAttribute(us, 1));
  geo.setAttribute('rnd', new THREE.BufferAttribute(rnd, 1));
  var uni = { time: { value: 0 }, place: { value: place }, px: { value: 1 } };
  group.add(new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: [
      'attribute float u; attribute float rnd; uniform float time; uniform float place; uniform float px; varying float vGlow; varying float vU;',
      'void main(){',
      '  float d = u - place; float w = d < 0.0 ? 0.15 : 0.04; float env = exp(-d*d/(w*w));',
      '  vec3 p = position; p.y += env * sin(u*75.0 - time*7.0) * 0.34;',
      '  p.y += sin(u*30.0 - time*2.0) * 0.025;',
      '  vGlow = env; vU = u;',
      '  vec4 mv = modelViewMatrix * vec4(p,1.0); gl_Position = projectionMatrix * mv;',
      '  gl_PointSize = (1.6 + rnd*1.9 + env*2.4) * px * (11.0 / -mv.z);',
      '}'].join('\n'),
    fragmentShader: [
      'varying float vGlow; varying float vU;',
      'void main(){',
      '  float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard;',
      '  vec3 sage = vec3(0.49,0.69,0.64), ivory = vec3(0.90,0.95,0.90), gold = vec3(1.0,0.78,0.40);',
      '  vec3 col = mix(mix(sage, ivory, vU*0.6), gold, clamp(vGlow*1.3,0.0,1.0));',
      '  gl_FragColor = vec4(col, (0.56 + vGlow*0.34) * smoothstep(0.5,0.15,r));',
      '}'].join('\n')
  })));
  var ribP = [], ribU = [], RIBS = 110, SEG = 22;
  for (var rb = 0; rb <= RIBS; rb++) {
    var ru = rb / RIBS, rc = centre(ru), ra = ru * 2.6 * Math.PI * 2 + 0.4, rt = 0.46 * (1 - ru) + 0.14;
    for (var sg = 0; sg < SEG; sg++) for (var end = 0; end < 2; end++) {
      var q = (sg + end) / SEG * Math.PI * 2;
      ribP.push(rc.x + Math.cos(ra) * Math.cos(q) * rt, rc.y + Math.sin(q) * rt, rc.z + Math.sin(ra) * Math.cos(q) * rt); ribU.push(ru);
    }
  }
  var ribs = new THREE.BufferGeometry();
  ribs.setAttribute('position', new THREE.Float32BufferAttribute(ribP, 3));
  ribs.setAttribute('u', new THREE.Float32BufferAttribute(ribU, 1));
  group.add(new THREE.LineSegments(ribs, new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float u; uniform float time; uniform float place; varying float g; void main(){ float d = u - place; float w = d < 0.0 ? 0.15 : 0.04; g = exp(-d*d/(w*w)); vec3 p = position; p.y += g*sin(u*75.0 - time*7.0)*0.34 + sin(u*30.0 - time*2.0)*0.025; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }',
    fragmentShader: 'varying float g; void main(){ gl_FragColor = vec4(mix(vec3(0.49,0.69,0.64), vec3(1.0,0.78,0.40), g), 0.22 + g*0.4); }'
  })));
  var path = [];
  for (var j = 0; j <= 400; j++) path.push(centre(j / 400));
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(path),
    new THREE.LineBasicMaterial({ color: 0xd5b77a, transparent: true, opacity: 0.45 })));

  var baseEl = document.getElementById('lbl-base'), apexEl = document.getElementById('lbl-apex'), W = 1, H = 1;
  function size() {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    var dist = 11.4 / Math.min(1, camera.aspect * 0.98);
    camera.position.set(0, dist * 0.68, dist * 0.73);
    camera.lookAt(0, -0.1, 0);
    camera.updateProjectionMatrix();
    uni.px.value = renderer.getPixelRatio() * Math.max(0.75, Math.min(1.25, H / 540));
  }
  window.addEventListener('resize', size); size();

  var drag = null, spin = 0, tiltY = 0;
  canvas.addEventListener('pointerdown', function (e) { drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', function (e) {
    if (drag !== null) { spin += (e.clientX - drag) * 0.01; drag = e.clientX; }
    tiltY = (e.offsetY / H - 0.5) * 0.25;
  });
  ['pointerup', 'pointercancel'].forEach(function (n) { canvas.addEventListener(n, function () { drag = null; }); });

  function label(el, v) {
    var p = v.clone().applyMatrix4(group.matrixWorld).project(camera);
    var x = Math.max(0, Math.min(W - el.offsetWidth, (p.x + 1) / 2 * W - el.offsetWidth / 2));
    el.style.transform = 'translate(' + x + 'px,' + ((1 - p.y) / 2 * H - 24) + 'px)';
  }
  var visible = true;
  new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(canvas);
  var last = performance.now(), t = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!visible || document.body.classList.contains('playing')) return;
    if (!reduced) t += dt;
    uni.time.value = t;
    uni.place.value += (place - uni.place.value) * 0.12;
    group.rotation.y = spin + Math.sin(t * 0.22) * 0.35;
    group.rotation.x += (tiltY - group.rotation.x) * 0.05;
    group.updateMatrixWorld();
    renderer.render(scene, camera);
    label(baseEl, centre(0)); label(apexEl, centre(1));
  }
  requestAnimationFrame(frame);
})();
