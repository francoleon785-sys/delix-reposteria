(function () {
  "use strict";

  /* ============================================================
     Pastel 3D de Delix (Three.js r128, solo primitivas).
     - Un único pastel que "se pega" al hueco [data-stage] más visible
       de la página (hero, qué hacemos, diseñador, cómo pedir).
     - Se puede arrastrar para girarlo.
     - window.__CAKE__.set({tiers, color, deco}) lo reconfigura.
     ============================================================ */

  var root = document.documentElement;
  var T = window.THREE;
  var B = window.__BRAND__ || {};
  var canvas = document.getElementById("scene");

  function fail() { root.classList.add("no-webgl"); }
  if (!T || !canvas) { fail(); return; }

  function hasWebGL() {
    try {
      var c = document.createElement("canvas");
      return !!(window.WebGLRenderingContext && (c.getContext("webgl") || c.getContext("experimental-webgl")));
    } catch (e) { return false; }
  }
  if (!hasWebGL()) { fail(); return; }

  try { start(); } catch (e) { console.warn("[cake]", e); fail(); }

  function start() {
    /* ---------- utilidades ---------- */
    var seed = 424242;
    function rand() {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function lerp(a, b, t) { return a + (b - a) * t; }

    /* ---------- renderer (transparente: se ve el fondo de la página) ---------- */
    var renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // antes de setSize
    renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); fail(); }, false);

    var scene = new T.Scene();
    var camera = new T.PerspectiveCamera(32, 1, 0.1, 60);
    camera.position.set(0, 3.4, 11);
    camera.lookAt(0, 1.2, 0);
    camera.updateMatrixWorld();

    scene.add(new T.HemisphereLight(0xfff4ee, 0xe9c4bc, 0.65));
    var key = new T.DirectionalLight(0xffffff, 1.05); key.position.set(-4, 7, 6); scene.add(key);
    var rim = new T.DirectionalLight(0xffc6d6, 0.6); rim.position.set(5, 3, -5); scene.add(rim);
    var fill = new T.DirectionalLight(0xffffff, 0.22); fill.position.set(5, 2, 6); scene.add(fill);

    /* ---------- paleta ---------- */
    var COLORS = {
      rosa:      { frost: "#f08aa8", drip: "#7a4a37" },
      vainilla:  { frost: "#f9deaa", drip: "#c2305f" },
      chocolate: { frost: "#6a3b2a", drip: "#f6a3bb" },
      menta:     { frost: "#9fd9bb", drip: "#f6a3bb" },
      lila:      { frost: "#c4a8ec", drip: "#7a4a37" }
    };
    var frostMat = new T.MeshStandardMaterial({ color: COLORS.rosa.frost, roughness: 0.55, metalness: 0 });
    var dripMat = new T.MeshStandardMaterial({ color: COLORS.rosa.drip, roughness: 0.3, metalness: 0 });
    var goldMat = new T.MeshStandardMaterial({ color: 0xe0b765, roughness: 0.3, metalness: 0.45 });
    var porcelain = new T.MeshStandardMaterial({ color: 0xfffaf6, roughness: 0.25, metalness: 0 });
    var frostTarget = new T.Color(COLORS.rosa.frost), dripTarget = new T.Color(COLORS.rosa.drip);

    /* ---------- pastel ---------- */
    var cake = new T.Group();
    scene.add(cake);

    // sombra suave bajo el pastel
    var blobCanvas = document.createElement("canvas");
    blobCanvas.width = blobCanvas.height = 128;
    var bg = blobCanvas.getContext("2d");
    var gr = bg.createRadialGradient(64, 64, 6, 64, 64, 64);
    gr.addColorStop(0, "rgba(120,60,70,0.38)"); gr.addColorStop(1, "rgba(120,60,70,0)");
    bg.fillStyle = gr; bg.fillRect(0, 0, 128, 128);
    var blob = new T.Mesh(new T.PlaneGeometry(5.2, 5.2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(blobCanvas), transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = -0.02;
    cake.add(blob);

    // base / pie de pastel
    var foot = new T.Mesh(new T.CylinderGeometry(0.85, 0.95, 0.07, 40), goldMat); foot.position.y = 0.035; cake.add(foot);
    var stem = new T.Mesh(new T.CylinderGeometry(0.13, 0.2, 0.55, 20), goldMat); stem.position.y = 0.34; cake.add(stem);
    var plate = new T.Mesh(new T.CylinderGeometry(1.75, 1.7, 0.09, 56), porcelain); plate.position.y = 0.645; cake.add(plate);
    var BASE_Y = 0.69;

    var R = [1.25, 0.92, 0.62];
    var HH = [0.62, 0.58, 0.54];
    var tiers = [];

    function makeTier(i) {
      var r = R[i], h = HH[i];
      var g = new T.Group();
      var body = new T.Mesh(new T.CylinderGeometry(r, r, h, 56, 1), frostMat); body.position.y = h / 2; g.add(body);
      var topEdge = new T.Mesh(new T.TorusGeometry(r, 0.05, 10, 56), frostMat); topEdge.rotation.x = Math.PI / 2; topEdge.position.y = h; g.add(topEdge);
      var botEdge = new T.Mesh(new T.TorusGeometry(r, 0.05, 10, 56), frostMat); botEdge.rotation.x = Math.PI / 2; botEdge.position.y = 0.02; g.add(botEdge);

      // cobertura que gotea
      var cap = new T.Mesh(new T.CylinderGeometry(r * 1.012, r * 1.012, 0.07, 56), dripMat); cap.position.y = h - 0.02; g.add(cap);
      var n = 14, k, a, len, d, ball;
      for (k = 0; k < n; k++) {
        a = (k / n) * Math.PI * 2 + (rand() - 0.5) * 0.2;
        len = 0.12 + rand() * 0.3;
        d = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, len, 10), dripMat);
        d.position.set(Math.cos(a) * r * 1.012, h - 0.04 - len / 2, Math.sin(a) * r * 1.012);
        g.add(d);
        ball = new T.Mesh(new T.SphereGeometry(0.055, 10, 8), dripMat);
        ball.position.set(d.position.x, h - 0.04 - len, d.position.z);
        g.add(ball);
      }

      // perlas doradas en la base
      var count = Math.floor((2 * Math.PI * r) / 0.17);
      var pearls = new T.InstancedMesh(new T.SphereGeometry(0.042, 10, 8), goldMat, count);
      var m = new T.Object3D(), p;
      for (p = 0; p < count; p++) {
        a = (p / count) * Math.PI * 2;
        m.position.set(Math.cos(a) * (r + 0.035), 0.08, Math.sin(a) * (r + 0.035));
        m.updateMatrix();
        pearls.setMatrixAt(p, m.matrix);
      }
      pearls.instanceMatrix.needsUpdate = true;
      g.add(pearls);

      var by = BASE_Y; for (k = 0; k < i; k++) by += HH[k];
      g.position.y = by;
      g.scale.y = 0.001;
      g.visible = false;
      g.userData = { k: 0, v: 0, target: 0, delay: 0 };
      cake.add(g);
      return g;
    }
    for (var ti = 0; ti < 3; ti++) tiers.push(makeTier(ti));

    function topY(n) { var y = BASE_Y, i; for (i = 0; i < n; i++) y += HH[i]; return y; }

    /* ---------- decoración ---------- */
    var topping = null, toppingScale = { k: 0, v: 0, target: 1 }, flames = [], candleLight = null;

    function mat(color, rough) { return new T.MeshStandardMaterial({ color: color, roughness: rough == null ? 0.45 : rough, metalness: 0 }); }

    function buildStrawberries(r) {
      var g = new T.Group(), n = Math.round(4 + r * 4), i, a, rr, s, leaf, rad;
      var red = mat(0xd62839, 0.32), green = mat(0x4f9a3a, 0.6);
      for (i = 0; i < n + 1; i++) {
        s = new T.Mesh(new T.SphereGeometry(0.17, 18, 14), red);
        s.scale.set(1, 1.18, 1);
        rad = i === n ? 0 : r * 0.68;
        a = (i / n) * Math.PI * 2;
        s.position.set(Math.cos(a) * rad, 0.17, Math.sin(a) * rad);
        s.rotation.z = (rand() - 0.5) * 0.4; s.rotation.x = (rand() - 0.5) * 0.4;
        g.add(s);
        leaf = new T.Mesh(new T.ConeGeometry(0.1, 0.08, 6), green);
        leaf.position.set(s.position.x, 0.37, s.position.z);
        g.add(leaf);
      }
      return g;
    }

    function buildFlowers(r) {
      var g = new T.Group(), n = 6, i, a, f, j, pet, ctr, rad;
      var petals = [mat(0xf6a3bb, 0.5), mat(0xfff4f4, 0.5)], gold = mat(0xe8b94d, 0.4), leafM = mat(0x6bb36a, 0.6);
      for (i = 0; i <= n; i++) {
        f = new T.Group();
        for (j = 0; j < 6; j++) {
          pet = new T.Mesh(new T.SphereGeometry(0.11, 12, 10), petals[(i + j) % 2 === 0 ? 0 : 1]);
          pet.scale.set(1, 0.38, 1.35);
          pet.position.set(Math.cos(j * 1.047) * 0.11, 0.04, Math.sin(j * 1.047) * 0.11);
          pet.rotation.y = -j * 1.047;
          f.add(pet);
        }
        ctr = new T.Mesh(new T.SphereGeometry(0.065, 10, 8), gold); ctr.position.y = 0.075; f.add(ctr);
        rad = i === n ? 0 : r * 0.62;
        a = (i / n) * Math.PI * 2;
        f.position.set(Math.cos(a) * rad, 0.06, Math.sin(a) * rad);
        f.rotation.y = rand() * 6;
        g.add(f);
        if (i < n) {
          var lf = new T.Mesh(new T.SphereGeometry(0.1, 10, 8), leafM);
          lf.scale.set(1.4, 0.25, 0.7);
          lf.position.set(Math.cos(a + 0.35) * rad * 1.12, 0.05, Math.sin(a + 0.35) * rad * 1.12);
          lf.rotation.y = -a;
          g.add(lf);
        }
      }
      return g;
    }

    function buildCandles(r) {
      var g = new T.Group(), n = 5, i, a, c, fl, rad;
      var stripeA = mat(0xfff4f4, 0.5), stripeB = mat(0xf6a3bb, 0.5);
      var flameMat = new T.MeshBasicMaterial({ color: 0xffc34d });
      for (i = 0; i < n; i++) {
        a = (i / n) * Math.PI * 2;
        rad = r * 0.52;
        c = new T.Mesh(new T.CylinderGeometry(0.036, 0.036, 0.4, 10), i % 2 ? stripeA : stripeB);
        c.position.set(Math.cos(a) * rad, 0.2, Math.sin(a) * rad);
        g.add(c);
        fl = new T.Mesh(new T.ConeGeometry(0.05, 0.15, 8), flameMat);
        fl.position.set(c.position.x, 0.48, c.position.z);
        fl.userData.ph = rand() * 6;
        g.add(fl);
        flames.push(fl);
      }
      return g;
    }

    function buildMacarons(r) {
      var g = new T.Group(), n = 7, i, a, mc, top, bot, cream, rad;
      var cols = [0xf6a3bb, 0xbfe3d0, 0xd9c8f0, 0xffe08a, 0xffc2a3];
      var creamM = mat(0xfff6ea, 0.5);
      for (i = 0; i < n; i++) {
        mc = new T.Group();
        var shell = mat(cols[i % cols.length], 0.55);
        top = new T.Mesh(new T.SphereGeometry(0.19, 18, 12), shell); top.scale.set(1, 0.42, 1); top.position.y = 0.08; mc.add(top);
        bot = new T.Mesh(new T.SphereGeometry(0.19, 18, 12), shell); bot.scale.set(1, 0.42, 1); bot.position.y = -0.08; mc.add(bot);
        cream = new T.Mesh(new T.CylinderGeometry(0.165, 0.165, 0.07, 18), creamM); mc.add(cream);
        a = (i / n) * Math.PI * 2;
        rad = r * 0.72;
        mc.position.set(Math.cos(a) * rad, 0.14, Math.sin(a) * rad);
        mc.rotation.z = (rand() - 0.5) * 0.35; mc.rotation.x = (rand() - 0.5) * 0.35;
        g.add(mc);
      }
      return g;
    }

    function setTopping() {
      var n = state.tiers, r = R[n - 1] * 0.95;
      flames.length = 0;
      if (topping) { cake.remove(topping); topping = null; }
      if (candleLight) { cake.remove(candleLight); candleLight = null; }
      var g;
      if (state.deco === "flores") g = buildFlowers(r);
      else if (state.deco === "velas") g = buildCandles(r);
      else if (state.deco === "macarons") g = buildMacarons(r);
      else g = buildStrawberries(r);
      g.position.y = topY(n);
      cake.add(g);
      topping = g;
      if (state.deco === "velas") {
        candleLight = new T.PointLight(0xffb15c, 1.1, 5);
        candleLight.position.set(0, topY(n) + 0.7, 0);
        cake.add(candleLight);
      }
      toppingScale.k = 0; toppingScale.v = 0;
      g.scale.setScalar(0.001);
    }

    /* ---------- estado y API pública ---------- */
    var state = { tiers: (B.cake && B.cake.tiers) || 2, color: (B.cake && B.cake.color) || "rosa", deco: (B.cake && B.cake.deco) || "fresas" };
    var introT = 0;

    function applyTiers(first) {
      var i;
      for (i = 0; i < 3; i++) {
        tiers[i].userData.target = i < state.tiers ? 1 : 0;
        if (first) tiers[i].userData.delay = 0.2 + i * 0.28; else tiers[i].userData.delay = 0;
      }
    }
    function applyColor() {
      var c = COLORS[state.color] || COLORS.rosa;
      frostTarget.set(c.frost); dripTarget.set(c.drip);
    }
    applyTiers(true); applyColor();
    // al arrancar el color no hace falta animarlo
    frostMat.color.copy(frostTarget); dripMat.color.copy(dripTarget);
    var toppingTimer = null;
    function scheduleTopping(delay) {
      clearTimeout(toppingTimer);
      toppingTimer = setTimeout(setTopping, delay);
    }
    scheduleTopping(900);

    window.__CAKE__ = {
      state: state,
      set: function (p) {
        var rebuild = false;
        if (p.tiers && p.tiers !== state.tiers) { state.tiers = clamp(p.tiers | 0, 1, 3); applyTiers(false); rebuild = true; }
        if (p.color && p.color !== state.color && COLORS[p.color]) { state.color = p.color; applyColor(); }
        if (p.deco && p.deco !== state.deco) { state.deco = p.deco; rebuild = true; }
        if (rebuild) scheduleTopping(p.tiers ? 160 : 0);
      }
    };

    /* ---------- anclaje al hueco de la página ---------- */
    var stages = [].slice.call(document.querySelectorAll("[data-stage]"));
    var W = 1, H = 1;
    var cur = { x: 0, y: 0, s: 0 };
    var tgt = { x: 0, y: 0, s: 0 };
    var REF_H = 3.0;
    var tmp = new T.Vector3();

    function resize() {
      W = window.innerWidth; H = window.innerHeight;
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }
    resize();
    window.addEventListener("resize", resize, { passive: true });

    function worldAt(px, py, out) { // punto del plano z=0 bajo el píxel (px,py)
      tmp.set((px / W) * 2 - 1, -((py / H) * 2 - 1), 0.5).unproject(camera);
      tmp.sub(camera.position).normalize();
      var t = -camera.position.z / tmp.z;
      return out.copy(camera.position).addScaledVector(tmp, t);
    }
    var wA = new T.Vector3(), wB = new T.Vector3();

    function pickStage() {
      var best = null, bestScore = 0, i, r, ix, iy, area, frac;
      for (i = 0; i < stages.length; i++) {
        r = stages[i].getBoundingClientRect();
        if (r.width < 60 || r.height < 60) continue;
        ix = Math.max(0, Math.min(r.right, W) - Math.max(r.left, 0));
        iy = Math.max(0, Math.min(r.bottom, H) - Math.max(r.top, 0));
        area = ix * iy; frac = area / (r.width * r.height);
        if (frac > 0.45 && area > bestScore) { best = r; bestScore = area; }
      }
      return best;
    }

    function updateTarget() {
      var r = pickStage();
      if (!r) { tgt.s = 0; return; }
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      worldAt(cx, cy, wA);
      worldAt(cx, cy + 100, wB);
      var worldPerPx = Math.abs(wA.y - wB.y) / 100;
      // cabe por alto y por ancho (el plato mide unas 3.5 unidades de ancho por ~3 de alto)
      var px = Math.min(r.height * 0.86, r.width * 0.8 * (REF_H / 3.5));
      tgt.x = wA.x; tgt.y = wA.y;
      tgt.s = clamp((px * worldPerPx) / REF_H, 0.05, 3);
    }

    /* ---------- arrastrar para girar ---------- */
    var rotY = 0.5, rotVel = 0, dragging = false, lastX = 0;
    stages.forEach(function (el) {
      el.addEventListener("pointerdown", function (e) {
        dragging = true; lastX = e.clientX; rotVel = 0;
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
        el.classList.add("is-dragging");
      });
      el.addEventListener("pointermove", function (e) {
        if (!dragging) return;
        var dx = e.clientX - lastX; lastX = e.clientX;
        rotY += dx * 0.012; rotVel = dx * 0.012;
      });
      function end() { dragging = false; el.classList.remove("is-dragging"); }
      el.addEventListener("pointerup", end);
      el.addEventListener("pointercancel", end);
    });

    /* ---------- bucle ---------- */
    var last = performance.now(), time = 0, Hcur = 2.3, shown = false;

    function springTo(o, target, dt, kS, kD) {
      o.v += ((target - o.k) * kS - o.v * kD) * dt;
      o.k += o.v * dt;
      if (o.k < 0) { o.k = 0; o.v = 0; }
    }

    function frame(now) {
      requestAnimationFrame(frame);
      if (document.hidden) { last = now; return; }
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now; time += dt; introT += dt;

      updateTarget();
      var f = 1 - Math.exp(-dt * 7);
      cur.x += (tgt.x - cur.x) * f; cur.y += (tgt.y - cur.y) * f; cur.s += (tgt.s - cur.s) * f;

      // pisos
      var i, t, e;
      for (i = 0; i < 3; i++) {
        t = tiers[i]; e = t.userData;
        if (introT > e.delay) springTo(e, e.target, dt, 150, 11);
        t.scale.y = Math.max(0.001, e.k);
        t.visible = e.k > 0.012 || e.target > 0;
        if (e.k > 0.012) t.scale.x = t.scale.z = 1 + (e.k - 1) * 0.0; // el ancho no se anima
      }

      // alto visible y centrado vertical
      var Hn = topY(state.tiers) + 0.45;
      Hcur += (Hn - Hcur) * (1 - Math.exp(-dt * 6));

      // colores
      var fc = 1 - Math.exp(-dt * 9);
      frostMat.color.lerp(frostTarget, fc);
      dripMat.color.lerp(dripTarget, fc);

      // decoración
      if (topping) {
        springTo(toppingScale, 1, dt, 170, 12);
        topping.scale.setScalar(Math.max(0.001, toppingScale.k));
        for (i = 0; i < flames.length; i++) {
          flames[i].scale.set(1, 1 + Math.sin(time * 14 + flames[i].userData.ph) * 0.18, 1);
        }
        if (candleLight) candleLight.intensity = 1.0 + Math.sin(time * 11) * 0.12;
      }

      // posición, escala y giro del pastel
      var s = cur.s;
      cake.visible = s > 0.06;
      cake.scale.setScalar(Math.max(0.001, s));
      cake.position.set(cur.x, cur.y - (Hcur * s) / 2 + Math.sin(time * 1.3) * 0.03 * s, 0);
      if (!dragging) { rotY += (0.35 * dt) + rotVel; rotVel *= 0.93; }
      cake.rotation.y = rotY;

      renderer.render(scene, camera);
      if (!shown) { shown = true; root.classList.add("scene-ready"); }
    }
    requestAnimationFrame(frame);

    window.__SCENE__ = { renderer: renderer, scene: scene, camera: camera, cake: cake };
  }
})();
