const $ = (id) => document.getElementById(id);
const mint = '#47efcb',
  purple = '#ab90ff';

function network(brain) {
  const c = $('network').getContext('2d');
  c.clearRect(0, 0, 640, 264);
  const layers = [brain.inputActivations, brain.hiddenActivations, brain.outputActivations];
  const y = (layer, i) => 132 + (i - (layers[layer].length - 1) / 2) * [29, 31, 100][layer];
  const x = [70, 320, 570];
  layers.forEach((nodes, k) => {
    if (!k) return;
    nodes.forEach((_, i) =>
      layers[k - 1].forEach((_, j) => {
        const weight = k === 1 ? brain.getWeightIH(i, j) : brain.getWeightHO(i, j);
        c.strokeStyle = weight > 0 ? mint : purple;
        c.globalAlpha = 0.09 + Math.min(0.65, Math.abs(weight) * 0.56);
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(x[k - 1], y(k - 1, j));
        c.lineTo(x[k], y(k, i));
        c.stroke();
      }),
    );
  });
  c.globalAlpha = 1;
  layers.forEach((nodes, k) =>
    nodes.forEach((v, i) => {
      c.beginPath();
      c.arc(x[k], y(k, i), k === 2 ? 12 : 8, 0, Math.PI * 2);
      c.strokeStyle = [mint, purple, '#ffac70'][k];
      c.fillStyle = '#121e30';
      c.fill();
      c.lineWidth = 3;
      c.stroke();
      c.globalAlpha = 0.25 + Math.min(0.75, Math.abs(v));
      c.fillStyle = c.strokeStyle;
      c.fill();
      c.globalAlpha = 1;
    }),
  );
}

function plot(rows) {
  const c = $('plot').getContext('2d');
  c.clearRect(0, 0, 640, 216);
  const max = Math.ceil(Math.max(1, ...rows.map((row) => row.best)) / 100) * 100;
  c.font = '20px monospace';
  c.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
    const y = 18 + i * 44;
    c.fillStyle = '#8b9db4';
    c.fillText(Math.round((max * (4 - i)) / 4), 76, y + 7);
    c.fillStyle = '#28364a';
    c.fillRect(90, y, 540, 1.5);
  }
  if (!rows.length) {
    c.fillText('Waiting for generation 1', 520, 112);
    return;
  }
  for (const [key, color] of [
    ['best', mint],
    ['mean', purple],
  ]) {
    c.beginPath();
    let x, y;
    rows.forEach((row, i) => {
      x = 90 + (530 * i) / Math.max(rows.length - 1, 1);
      y = 194 - (176 * row[key]) / max;
      c.lineTo(x, y);
    });
    c.lineWidth = 4;
    c.strokeStyle = color;
    c.stroke();
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, 6, 0, Math.PI * 2);
    c.fill();
  }
}

export function createLab({
  simulation: sim,
  animationManager: clock,
  SettingsManager: config,
  canvas,
  ctx,
  brainManager,
  BrainMetadata,
  showSaveDialog,
}) {
  const history = [],
    samples = [];
  let tick = 0;
  let paths = new WeakMap();
  const summary = () => {
    const scores = sim.fishes.map((f) => f.score);
    return {
      generation: sim.generation,
      best: Math.max(...scores),
      mean: +(scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2),
      size: scores.length,
      senses: sim.currentLevel,
      mutation: config.get('MUTATION_RATE'),
    };
  };
  function chart() {
    const live = $('series').selectedIndex === 0;
    plot(live ? samples : history.slice(-100));
    $('axis').textContent = live ? 'Gen ' + sim.generation + ' · ticks' : 'Generation';
  }
  sim.onGenerationEnd = () => {
    const row = summary();
    history.push(row);
    const winner = sim.fishes.find((f) => f.score === row.best);
    if (brainManager.autoSaveRecordBreakers && row.best > sim.bestHistoricalScore) {
      brainManager.saveBrain(
        winner.brain,
        BrainMetadata.create({
          name: 'Record • Gen ' + row.generation,
          generation: row.generation,
          fitnessScore: row.best,
          populationSize: row.size,
          mutationRate: row.mutation,
          sensesLevel: row.senses,
        }),
      );
    }
    paths = new WeakMap();
    sim.selectFish(null);
    samples.length = 0;
    tick = 0;
    $('series').selectedIndex = 1;
    chart();
  };
  sim.onRestart = () => {
    history.length = samples.length = tick = 0;
    paths = new WeakMap();
    $('series').selectedIndex = 0;
    chart();
    if (clock.isPaused) $('btn-pause').click();
  };
  $('series').onchange = chart;
  $('csv').onclick = () => {
    const rows = [...history.map((row) => ({ ...row, complete: 1 })), { ...summary(), complete: 0 }];
    const csv = [Object.keys(rows[0]).join(','), ...rows.map((row) => Object.values(row).join(','))].join(
      '\n',
    );
    const a = document.createElement('a');
    a.download = 'neuroevolution.csv';
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('expand').onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  $('save').onclick = () => showSaveDialog('current');
  $('setting-brain-viz').onchange = (e) => ($('mind').hidden = !e.target.checked);
  document
    .querySelectorAll('[data-speed]')
    .forEach((b) => (b.onclick = () => clock.setSpeed(+b.dataset.speed)));
  function sync() {
    $('live').textContent = clock.isPaused ? 'Paused' : 'Live';
    $('live').classList.toggle('paused', clock.isPaused);
    document
      .querySelectorAll('[data-speed]')
      .forEach((b) => b.classList.toggle('chosen', +b.dataset.speed === clock.speed));
    $('sense').textContent = ['', 'Blind', 'Distance', 'Sight', 'Velocity', 'Wall aware'][sim.currentLevel];
    $('setting-senses').value = sim.currentLevel;
    $('btn-plus').disabled = sim.currentLevel === 5;
    $('btn-minus').disabled = sim.currentLevel === 1;
  }
  document.addEventListener('click', sync);
  $('setting-senses').addEventListener('input', sync);
  document.addEventListener('keydown', sync);
  for (const input of document.querySelectorAll('input[type=range]')) {
    const output = document.createElement('output');
    input.after(output);
    input.oninput = () => (output.textContent = input.value + (input.id === 'setting-mutation' ? '%' : ''));
    input.oninput();
  }
  sync();
  function paint() {
    for (const fish of [...sim.fishes, sim.shark]) {
      if (fish.isDead) continue;
      const path = paths.get(fish) || [];
      path.push([fish.pos.x, fish.pos.y]);
      if (path.length > 32) path.shift();
      paths.set(fish, path);
      if (!$('trails').checked || path.length < 2) continue;
      const best = fish === sim.currentBestFish;
      const shark = fish === sim.shark;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = shark ? '#ff775f' : best ? '#c5ff60' : '#41cfff';
      // Draw the trail in three strokes to keep the cost per frame low.
      for (let band = 0; band < 3; band++) {
        const start = Math.floor((band * (path.length - 1)) / 3);
        const end = Math.floor(((band + 1) * (path.length - 1)) / 3);
        ctx.globalAlpha = [0.05, 0.15, 0.35][band] * (best || shark ? 1.6 : 1);
        ctx.lineWidth = ((shark ? 6 : 2.7) * (band + 1)) / 3;
        ctx.beginPath();
        ctx.moveTo(...path[start]);
        for (let i = start + 1; i <= end; i++) ctx.lineTo(...path[i]);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  function refresh(force = false) {
    tick++;
    if (!force && tick % 6 !== 1) return;
    const row = summary();
    if (!force) samples.push(row);
    if (samples.length > 180) samples.shift();
    const generation = $('gen');
    if (
      generation.textContent &&
      Number(generation.textContent) !== row.generation &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      generation.animate(
        [
          { opacity: 0.4, transform: 'translateY(5px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 230, easing: 'cubic-bezier(.2,.75,.2,1)' },
      );
    }
    $('gen').textContent = row.generation;
    $('alive').innerHTML = sim.fishes.filter((f) => !f.isDead).length + '<small> / ' + row.size + '</small>';
    $('record').textContent = Math.max(row.best, sim.bestHistoricalScore).toLocaleString('en-US');
    $('rate').textContent = Math.round(row.mutation * 100) + '%';
    $('focus').textContent = sim.selectedFish
      ? 'Fish #' + (sim.fishes.indexOf(sim.selectedFish) + 1)
      : 'Best fish';
    const fish = sim.selectedFish || sim.currentBestFish;
    if (fish && !$('mind').hidden) network(fish.brain);
    chart();
  }
  return { paint, refresh };
}
