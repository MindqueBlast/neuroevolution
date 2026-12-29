// A pair of lobes, a grooved cerebellum and a tapering stem, in model space.
const { sin, cos, exp, sqrt, PI, abs } = Math;
const tau = 2 * PI;
function cortex(x, t, side) {
  const r = sqrt(Math.max(0, 1 - x * x));
  const h = r * sin(t),
    z = r * cos(t);
  const a = 4 * x + sin(h * 4 + z * 2) + 0.45 * sin(z * 6 - h * 3);
  const b = 4 * h + sin(3 * z - 3 * x) + 0.35 * sin(5 * x + 3 * z);
  const sulcus = sin(2.7 * a + b) + 0.72 * cos(3 * b - a) + 0.38 * sin(4 * z + a + b);
  const groove = exp(-5 * sulcus * sulcus);
  const fissure =
    exp(-100 * (h + 0.23 - 0.16 * x + 0.08 * sin(x * 5)) ** 2) * Math.max(0, 1 - 5 * (x - 0.04) ** 2);
  const radius = 1 - 0.127 * groove - 0.09 * fissure + 0.019 * cos(4 * a + 2 * b);
  const lower = Math.max(0, -h);
  return [
    x * 1.06 * radius + 0.04 * h,
    -0.055 +
      0.68 * h * radius +
      0.074 * x +
      0.42 * lower * exp(-11 * (x - 0.46) ** 2) +
      0.15 * lower * exp(-38 * (x + 0.39) ** 2),
    side * (0.026 + 0.67 * (0.49 * r + z * 0.51) * radius),
    1 - 0.97 * groove - 0.92 * fissure,
  ];
}

function anatomy() {
  let seed = 41093;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const points = [],
    edges = [];
  function add(p, light = 1) {
    const [x, y, z, v] = p;
    points.push({ x, y, z, v: v * light, r: rand(), sx: 0, sy: 0 });
    return points.length - 1;
  }
  for (const side of [-1, 1]) {
    // Sample curved bands across the surface. Adjacent samples share short axons.
    for (let i = 0; i < 132; i++) {
      const t = (i * tau) / 132;
      let last;
      for (let j = 0; j < 124; j++) {
        const u = ((j + rand()) / 124) * PI;
        const p = cortex(cos(u), t + 0.22 * sin(5 * u + 2 * t) + rand() * 0.038, side);
        const index = add(p, Math.min(1, 1.65 * sin(u) + 0.08));
        if (last !== undefined && rand() < 0.86 && sin(u) > 0.13) edges.push([last, index]);
        last = index;
        if (rand() < 0.12)
          add(
            p.map((v, k) => (k === 3 ? v : v * (0.5 + 0.47 * rand()))),
            0.4,
          );
      }
    }
    for (let i = 0; i < 2800; i++) {
      const a = rand() * tau,
        y = 2 * rand() - 1,
        r = sqrt(1 - y * y);
      const ripple = 0.97 + 0.03 * sin(52 * y + cos(5 * a));
      add([
        0.51 + 0.31 * r * cos(a) * ripple,
        -0.46 + 0.215 * y + 0.09 * r * cos(a),
        side * (0.13 + 0.29 * r * sin(a) * ripple),
        0.54 + 0.3 * cos(52 * y + cos(5 * a)),
      ]);
    }
  }
  for (let i = 0; i < 1400; i++) {
    const t = rand(),
      a = tau * rand(),
      r = 0.065 + 0.06 * (1 - t) ** 2;
    add([0.09 + 0.19 * t + r * sin(a), -0.34 - 0.58 * t, r * cos(a), 1 - t * 0.46]);
  }
  // A sparse set of longer connections carries traveling signals.
  for (let i = 0; i < points.length - 200; i += 7) {
    const p = points[i],
      j = i + Math.floor(rand() * 190) + 1,
      q = points[j];
    if (Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 0.2) edges.push([i, j]);
  }
  return { points, edges, rand };
}

export function mountBrain() {
  const canvas = document.getElementById('cortex');
  const ctx = canvas.getContext('2d');
  const button = document.getElementById('motion');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const { points, edges, rand } = anatomy();
  const dust = Array.from({ length: 850 }, () => [rand(), rand(), rand()]);
  const colors = ['#7fffee', '#3dfce4', '#17dbdb', '#18c5fc', '#288aff', '#6767ff', '#9965ff', '#ba91ff'];
  const glows = colors.map((color) => {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 64;
    const c = sprite.getContext('2d');
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [r, v] of [
      [0, '#ffffff'],
      [0.065, '#edffff'],
      [0.15, color],
      [0.32, color + '77'],
      [1, color + '00'],
    ])
      g.addColorStop(r, v);
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    return sprite;
  });
  let yaw = -0.35,
    pitch = 0.14,
    drag = null,
    time = 0,
    frame = 0,
    prev = 0,
    visible = false,
    paused = reduce.matches;
  function draw() {
    const w = canvas.width,
      h = canvas.height,
      scale = Math.min(w * 0.391, h * 0.475);
    const a = yaw + 0.23 * sin(time * 0.41),
      b = pitch + 0.07 * sin(time * 0.66);
    const ca = cos(a),
      sa = sin(a),
      cb = cos(b),
      sb = sin(b);
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y, size] of dust) {
      ctx.globalAlpha = 0.12 + size * 0.5;
      const r = ((0.4 + size ** 5 * 1.9) * w) / 950;
      ctx.fillStyle = '#92bdff';
      ctx.fillRect(x * w, y * h + sin(x * 60 + time * 0.46) * 8, r, r);
    }
    for (const p of points) {
      const x = p.x * ca + p.z * sa,
        z = p.z * ca - p.x * sa;
      const y = p.y * cb - z * sb,
        depth = p.y * sb + z * cb;
      const perspective = scale / (1 - depth * 0.12);
      p.sx = w * 0.49 + (x - 0.12 * y) * perspective;
      p.sy = h * 0.465 - (y + 0.125 * x) * perspective;
      p.light = Math.max(0.04, (depth + 0.75) * 0.76 * p.v);
      p.color = Math.min(7, Math.max(0, Math.floor(3.6 + 3.3 * x - 2.4 * y + 1.2 * z)));
    }
    ctx.lineWidth = Math.max(0.65, scale * 0.002);
    for (let k = 0; k < 8; k++) {
      ctx.strokeStyle = colors[k];
      ctx.beginPath();
      ctx.globalAlpha = 0.2;
      for (let i = 0; i < edges.length; i++) {
        const [a, b] = edges[i],
          p = points[a],
          q = points[b];
        if (p.color !== k || p.light < 0.34) continue;
        ctx.moveTo(p.sx, p.sy);
        ctx.lineTo(q.sx, q.sy);
      }
      ctx.stroke();
    }
    const unit = scale / 370;
    for (const p of points) {
      const wave = Math.max(0, cos(5 * p.x + 6 * p.y + 2 * p.z - time * 1.8)) ** 18;
      const strength = Math.min(1, p.light * (0.28 + 0.8 * p.r + 0.7 * wave));
      ctx.globalAlpha = strength;
      const size = (0.6 + p.r * 1.45) * unit;
      ctx.fillStyle = colors[p.color];
      ctx.fillRect(p.sx, p.sy, size, size);
      if (p.r > 0.971 && abs(p.x) < 1.004) {
        const radius = (7 + (p.r - 0.97) * 270 + wave * 10) * unit;
        ctx.drawImage(glows[p.color], p.sx - radius, p.sy - radius, 2 * radius, 2 * radius);
      }
    }
    ctx.globalAlpha = 1;
  }
  function loop(now) {
    frame = 0;
    if (!visible || document.hidden) return;
    if (!paused && !drag) {
      if (now - prev < 32) {
        request();
        return;
      }
      time += Math.min(0.07, (now - prev) / 1000);
      prev = now;
    }
    draw();
    if (!paused && !drag) request();
  }
  function request() {
    if (!frame) frame = requestAnimationFrame(loop);
  }
  function motion(value) {
    paused = value;
    button.setAttribute('aria-label', paused ? 'Play brain animation' : 'Pause brain animation');
    button.innerHTML = paused
      ? '<svg viewBox="0 0 20 20"><path d="M6 4L16 10L6 16Z"/></svg>'
      : '<svg viewBox="0 0 20 20"><path d="M5 4h3v12H5zm7 0h3v12h-3z"/></svg>';
    request();
  }
  button.onclick = () => motion(!paused);
  reduce.onchange = () => motion(reduce.matches);
  motion(paused);
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, yaw, pitch];
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    yaw = drag[2] + (e.clientX - drag[0]) * 0.009;
    pitch = Math.max(-1.4, Math.min(1.4, drag[3] + (e.clientY - drag[1]) * 0.008));
    request();
  };
  canvas.onlostpointercapture = () => {
    drag = null;
    request();
  };
  canvas.onkeydown = (e) => {
    if (!e.key.startsWith('Arrow')) return;
    e.preventDefault();
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') yaw += e.key === 'ArrowLeft' ? -0.14 : 0.14;
    else pitch += e.key === 'ArrowDown' ? 0.14 : -0.14;
    request();
  };
  new ResizeObserver(() => {
    if (!canvas.clientWidth) return;
    const d = Math.min(2, devicePixelRatio);
    canvas.width = canvas.clientWidth * d;
    canvas.height = canvas.clientHeight * d;
    request();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    request();
  }).observe(canvas);
  document.addEventListener('visibilitychange', request);
}
