const canvas = document.getElementById("scene");
const context = canvas.getContext("2d");

const caseListElement = document.getElementById("case-list");
const caseCountElement = document.getElementById("case-count");
const stageTitleElement = document.getElementById("stage-title");
const descriptionElement = document.getElementById("case-description");
const regimeElement = document.getElementById("case-regime");
const bodyCountElement = document.getElementById("case-body-count");
const footerNoteElement = document.getElementById("footer-note");
const simTimeElement = document.getElementById("sim-time");
const simEnergyElement = document.getElementById("sim-energy");
const simRadiusElement = document.getElementById("sim-radius");

const toggleButton = document.getElementById("toggle-button");
const resetButton = document.getElementById("reset-button");
const speedSlider = document.getElementById("speed-slider");
const trailToggle = document.getElementById("trail-toggle");

const G = 1;
const BODY_COLORS = ["#4c78a8", "#f58518", "#54a24b", "#e45756", "#b279a2"];

const CASES = [
  {
    id: "cold-collapse",
    name: "冷塌缩",
    tag: "聚团",
    regime: "塌缩 / 中心聚集",
    count: 72,
    seed: 7,
    note: "初速度几乎为零的粒子团会整体向中心塌缩，随后在穿心之后产生回弹与再聚团。",
    builder: "coldCollapse",
    dt: 0.01,
    stepsPerFrame: 2,
    softening: 0.12,
    worldPadding: 3.0,
    // 3600 点在默认速度下大约可见 30 秒，同时覆盖约 36 个仿真时间单位。
    trailLength: 3600,
  },
  {
    id: "rotating-disk",
    name: "旋转盘",
    tag: "角动量",
    regime: "盘状 / 旋转展开",
    count: 96,
    seed: 11,
    note: "初始切向速度提供较强角动量，粒子会形成旋转盘，并逐渐出现螺旋状剪切结构。",
    builder: "rotatingDisk",
    dt: 0.01,
    stepsPerFrame: 2,
    softening: 0.12,
    worldPadding: 3.4,
    // 3600 点在默认速度下大约可见 30 秒，同时覆盖约 36 个仿真时间单位。
    trailLength: 3600,
  },
  {
    id: "binary-cluster",
    name: "双团相互作用",
    tag: "团簇对撞",
    regime: "并合 / 拉丝",
    count: 88,
    seed: 23,
    note: "两个子团带着相对速度接近，先拉出潮汐尾，再逐步并合成更大的中心团块。",
    builder: "binaryCluster",
    dt: 0.009,
    stepsPerFrame: 3,
    softening: 0.11,
    worldPadding: 4.2,
    // 5400 点在默认速度下大约可见 30 秒，同时覆盖约 48.6 个仿真时间单位。
    trailLength: 5400,
  },
  {
    id: "shell-core",
    name: "壳层与核心",
    tag: "多层结构",
    regime: "壳层收缩 / 内外交换",
    count: 90,
    seed: 41,
    note: "内层核心和外层壳结构同时存在，可以看到外层回落时与核心发生明显的能量交换。",
    builder: "shellAndCore",
    dt: 0.009,
    stepsPerFrame: 3,
    softening: 0.11,
    worldPadding: 4.0,
    // 5400 点在默认速度下大约可见 30 秒，同时覆盖约 48.6 个仿真时间单位。
    trailLength: 5400,
  },
  {
    id: "chaotic-swarm",
    name: "混合粒子云",
    tag: "强混合",
    regime: "散射 / 混沌混合",
    count: 80,
    seed: 101,
    note: "初值分布更杂乱，速度方向也不整齐，系统不会迅速形成单一结构，而是长时间处于不断重组的混合态。",
    builder: "chaoticSwarm",
    dt: 0.009,
    stepsPerFrame: 3,
    softening: 0.12,
    worldPadding: 4.0,
    // 5400 点在默认速度下大约可见 30 秒，同时覆盖约 48.6 个仿真时间单位。
    trailLength: 5400,
  },
];

const state = {
  currentCaseIndex: 0,
  running: true,
  speed: Number(speedSlider.value),
  showTrail: trailToggle.checked,
  sim: null,
  lastTimestamp: 0,
};

function mulberry32(seed) {
  return function rng() {
    let t = seed += 0x6d2b79f5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInDisk(rng, radius) {
  const angle = rng() * Math.PI * 2;
  const r = radius * Math.sqrt(rng());
  return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
}

function createBodies(caseConfig) {
  const rng = mulberry32(caseConfig.seed);
  switch (caseConfig.builder) {
    case "coldCollapse":
      return buildColdCollapse(rng, caseConfig.count);
    case "rotatingDisk":
      return buildRotatingDisk(rng, caseConfig.count);
    case "binaryCluster":
      return buildBinaryCluster(rng, caseConfig.count);
    case "shellAndCore":
      return buildShellAndCore(rng, caseConfig.count);
    default:
      return buildChaoticSwarm(rng, caseConfig.count);
  }
}

function createBody(x, y, vx, vy, mass) {
  return { x, y, vx, vy, mass, trail: [{ x, y }] };
}

function buildColdCollapse(rng, count) {
  const bodies = [];
  for (let i = 0; i < count; i += 1) {
    const point = randomInDisk(rng, 1.7);
    const vx = (rng() - 0.5) * 0.04;
    const vy = (rng() - 0.5) * 0.04;
    bodies.push(createBody(point.x, point.y, vx, vy, 1));
  }
  return normalizeSystem(bodies);
}

function buildRotatingDisk(rng, count) {
  const bodies = [];
  for (let i = 0; i < count; i += 1) {
    const point = randomInDisk(rng, 2.0);
    const radius = Math.max(0.25, Math.hypot(point.x, point.y));
    const speed = 0.52 / Math.sqrt(radius);
    const tangent = { x: -point.y / radius, y: point.x / radius };
    bodies.push(createBody(point.x, point.y, tangent.x * speed, tangent.y * speed, 1));
  }
  return normalizeSystem(bodies);
}

function buildBinaryCluster(rng, count) {
  const bodies = [];
  for (let i = 0; i < count; i += 1) {
    const side = i < count / 2 ? -1 : 1;
    const point = randomInDisk(rng, 0.85);
    const centerX = side * 1.5;
    const centerY = side * 0.25;
    const vx = side === -1 ? 0.22 : -0.22;
    const vy = side === -1 ? 0.12 : -0.12;
    bodies.push(createBody(centerX + point.x, centerY + point.y, vx, vy, 1));
  }
  return normalizeSystem(bodies);
}

function buildShellAndCore(rng, count) {
  const bodies = [];
  const coreCount = Math.floor(count * 0.35);
  for (let i = 0; i < coreCount; i += 1) {
    const point = randomInDisk(rng, 0.8);
    bodies.push(createBody(point.x, point.y, 0, 0, 1.25));
  }
  for (let i = coreCount; i < count; i += 1) {
    const angle = rng() * Math.PI * 2;
    const radius = 1.8 + rng() * 0.8;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    const tangent = { x: -Math.sin(angle), y: Math.cos(angle) };
    const speed = 0.25 + rng() * 0.08;
    bodies.push(createBody(x, y, tangent.x * speed, tangent.y * speed, 0.8));
  }
  return normalizeSystem(bodies);
}

function buildChaoticSwarm(rng, count) {
  const bodies = [];
  for (let i = 0; i < count; i += 1) {
    const x = (rng() - 0.5) * 3.6;
    const y = (rng() - 0.5) * 3.6;
    const vx = (rng() - 0.5) * 0.45;
    const vy = (rng() - 0.5) * 0.45;
    const mass = 0.7 + rng() * 0.8;
    bodies.push(createBody(x, y, vx, vy, mass));
  }
  return normalizeSystem(bodies);
}

function normalizeSystem(bodies) {
  // 把整体质心移到原点，并移除总动量，避免画面整体漂移。
  const totalMass = bodies.reduce((sum, body) => sum + body.mass, 0);
  const center = bodies.reduce(
    (acc, body) => {
      acc.x += body.x * body.mass;
      acc.y += body.y * body.mass;
      return acc;
    },
    { x: 0, y: 0 },
  );
  center.x /= totalMass;
  center.y /= totalMass;

  bodies.forEach((body) => {
    body.x -= center.x;
    body.y -= center.y;
    body.trail = [{ x: body.x, y: body.y }];
  });

  const momentum = bodies.reduce(
    (acc, body) => {
      acc.x += body.vx * body.mass;
      acc.y += body.vy * body.mass;
      return acc;
    },
    { x: 0, y: 0 },
  );
  momentum.x /= totalMass;
  momentum.y /= totalMass;

  bodies.forEach((body) => {
    body.vx -= momentum.x;
    body.vy -= momentum.y;
  });

  return bodies;
}

function createSimulation(caseConfig) {
  return {
    bodies: createBodies(caseConfig),
    time: 0,
    energy: 0,
    averageRadius: 0,
    energyHistory: [],
  };
}

function computeAccelerations(bodies, softening) {
  const accelerations = bodies.map(() => ({ x: 0, y: 0 }));
  for (let i = 0; i < bodies.length; i += 1) {
    for (let j = i + 1; j < bodies.length; j += 1) {
      const dx = bodies[j].x - bodies[i].x;
      const dy = bodies[j].y - bodies[i].y;
      const distanceSquared = dx * dx + dy * dy + softening * softening;
      const distance = Math.sqrt(distanceSquared);
      const factor = G / (distanceSquared * distance);
      const ax = dx * factor;
      const ay = dy * factor;
      accelerations[i].x += ax * bodies[j].mass;
      accelerations[i].y += ay * bodies[j].mass;
      accelerations[j].x -= ax * bodies[i].mass;
      accelerations[j].y -= ay * bodies[i].mass;
    }
  }
  return accelerations;
}

function stepSimulation(sim, caseConfig) {
  // N 体系统使用 Leapfrog，可在实时性能与稳定性之间取得更好的平衡。
  const firstAcceleration = computeAccelerations(sim.bodies, caseConfig.softening);
  sim.bodies.forEach((body, index) => {
    body.vx += firstAcceleration[index].x * caseConfig.dt * 0.5;
    body.vy += firstAcceleration[index].y * caseConfig.dt * 0.5;
    body.x += body.vx * caseConfig.dt;
    body.y += body.vy * caseConfig.dt;
  });

  const secondAcceleration = computeAccelerations(sim.bodies, caseConfig.softening);
  sim.bodies.forEach((body, index) => {
    body.vx += secondAcceleration[index].x * caseConfig.dt * 0.5;
    body.vy += secondAcceleration[index].y * caseConfig.dt * 0.5;
    body.trail.push({ x: body.x, y: body.y });
    if (body.trail.length > caseConfig.trailLength) {
      body.trail.shift();
    }
  });

  sim.time += caseConfig.dt;
  sim.energy = computeEnergy(sim.bodies, caseConfig.softening);
  sim.averageRadius = sim.bodies.reduce((sum, body) => sum + Math.hypot(body.x, body.y), 0) / sim.bodies.length;
  sim.energyHistory.push(sim.energy);
  if (sim.energyHistory.length > 260) {
    sim.energyHistory.shift();
  }
}

function computeEnergy(bodies, softening) {
  let kinetic = 0;
  let potential = 0;
  for (let i = 0; i < bodies.length; i += 1) {
    kinetic += 0.5 * bodies[i].mass * (bodies[i].vx ** 2 + bodies[i].vy ** 2);
    for (let j = i + 1; j < bodies.length; j += 1) {
      const dx = bodies[j].x - bodies[i].x;
      const dy = bodies[j].y - bodies[i].y;
      const distance = Math.sqrt(dx * dx + dy * dy + softening * softening);
      potential -= (G * bodies[i].mass * bodies[j].mass) / distance;
    }
  }
  return kinetic + potential;
}

function buildCaseList() {
  caseCountElement.textContent = String(CASES.length);
  caseListElement.innerHTML = "";
  CASES.forEach((caseConfig, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `case-button${index === state.currentCaseIndex ? " is-active" : ""}`;
    button.innerHTML = `
      <span class="case-button__name">${caseConfig.name}</span>
      <span class="case-button__tag">${caseConfig.tag}</span>
    `;
    button.addEventListener("click", () => {
      state.currentCaseIndex = index;
      loadCase();
      updateSelection();
    });
    caseListElement.appendChild(button);
  });
}

function updateSelection() {
  [...caseListElement.children].forEach((button, index) => {
    button.classList.toggle("is-active", index === state.currentCaseIndex);
  });
}

function getActiveCase() {
  return CASES[state.currentCaseIndex];
}

function loadCase() {
  const caseConfig = getActiveCase();
  state.sim = createSimulation(caseConfig);
  stageTitleElement.textContent = caseConfig.name;
  regimeElement.textContent = caseConfig.regime;
  bodyCountElement.textContent = String(caseConfig.count);
  descriptionElement.textContent = caseConfig.note;
  footerNoteElement.textContent = "左侧主图观察粒子云与轨迹尾迹，右上看能量曲线，右下看当前半径分布直方图。";
  updateReadout();
}

function updateReadout() {
  if (!state.sim) {
    return;
  }
  simTimeElement.textContent = state.sim.time.toFixed(2);
  simEnergyElement.textContent = state.sim.energy.toFixed(4);
  simRadiusElement.textContent = state.sim.averageRadius.toFixed(3);
}

function resizeCanvas() {
  const ratio = window.devicePixelRatio || 1;
  const bounds = canvas.getBoundingClientRect();
  canvas.width = Math.floor(bounds.width * ratio);
  canvas.height = Math.floor(bounds.height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function drawFrame() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  context.clearRect(0, 0, width, height);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);

  const left = { x: 18, y: 18, w: width * 0.66, h: height - 36 };
  const rightTop = { x: left.x + left.w + 18, y: 18, w: width - left.w - 54, h: height * 0.48 - 22 };
  const rightBottom = {
    x: left.x + left.w + 18,
    y: rightTop.y + rightTop.h + 18,
    w: width - left.w - 54,
    h: height - rightTop.h - 54,
  };

  drawPanel(left, "粒子云与轨迹");
  drawPanel(rightTop, "能量历史");
  drawPanel(rightBottom, "半径分布");

  if (!state.sim) {
    return;
  }

  drawParticleField(left);
  drawEnergyHistory(rightTop);
  drawRadiusHistogram(rightBottom);
}

function drawPanel(panel, title) {
  context.strokeStyle = "#b0b0b0";
  context.lineWidth = 1;
  context.strokeRect(panel.x, panel.y, panel.w, panel.h);
  context.fillStyle = "#606060";
  context.font = "13px Helvetica Neue";
  context.fillText(title, panel.x + 8, panel.y + 18);
}

function drawGrid(panel, divisionsX, divisionsY) {
  context.strokeStyle = "#ececec";
  context.lineWidth = 1;
  for (let ix = 1; ix < divisionsX; ix += 1) {
    const x = panel.x + (panel.w * ix) / divisionsX;
    context.beginPath();
    context.moveTo(x, panel.y + 26);
    context.lineTo(x, panel.y + panel.h - 10);
    context.stroke();
  }
  for (let iy = 1; iy < divisionsY; iy += 1) {
    const y = panel.y + 26 + ((panel.h - 36) * iy) / divisionsY;
    context.beginPath();
    context.moveTo(panel.x + 10, y);
    context.lineTo(panel.x + panel.w - 10, y);
    context.stroke();
  }
}

function drawParticleField(panel) {
  drawGrid(panel, 5, 5);
  const scale = getActiveCase().worldPadding;
  const zero = mapToPanel(0, 0, panel, scale, scale);
  context.strokeStyle = "#b8b8b8";
  context.lineWidth = 1.2;
  context.beginPath();
  context.moveTo(panel.x + 10, zero.y);
  context.lineTo(panel.x + panel.w - 10, zero.y);
  context.moveTo(zero.x, panel.y + 26);
  context.lineTo(zero.x, panel.y + panel.h - 10);
  context.stroke();

  if (state.showTrail) {
    state.sim.bodies.forEach((body, index) => {
      context.beginPath();
      body.trail.forEach((point, pointIndex) => {
        const mapped = mapToPanel(point.x, point.y, panel, scale, scale);
        if (pointIndex === 0) {
          context.moveTo(mapped.x, mapped.y);
        } else {
          context.lineTo(mapped.x, mapped.y);
        }
      });
      context.strokeStyle = `${BODY_COLORS[index % BODY_COLORS.length]}55`;
      context.lineWidth = 0.8;
      context.stroke();
    });
  }

  state.sim.bodies.forEach((body, index) => {
    const mapped = mapToPanel(body.x, body.y, panel, scale, scale);
    context.beginPath();
    context.fillStyle = BODY_COLORS[index % BODY_COLORS.length];
    context.arc(mapped.x, mapped.y, 2 + body.mass * 1.2, 0, Math.PI * 2);
    context.fill();
  });
}

function drawEnergyHistory(panel) {
  drawGrid(panel, 4, 4);
  if (state.sim.energyHistory.length < 2) {
    return;
  }
  const values = state.sim.energyHistory;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(0.001, max - min);

  context.beginPath();
  values.forEach((value, index) => {
    const x = panel.x + 10 + ((panel.w - 20) * index) / (values.length - 1);
    const y = panel.y + 26 + ((panel.h - 36) * (max - value)) / span;
    if (index === 0) {
      context.moveTo(x, y);
    } else {
      context.lineTo(x, y);
    }
  });
  context.strokeStyle = "#1f77b4";
  context.lineWidth = 1.1;
  context.stroke();
}

function drawRadiusHistogram(panel) {
  drawGrid(panel, 5, 4);
  const radii = state.sim.bodies.map((body) => Math.hypot(body.x, body.y));
  const bins = 10;
  const maxRadius = Math.max(0.1, ...radii);
  const counts = Array.from({ length: bins }, () => 0);
  radii.forEach((radius) => {
    const index = Math.min(bins - 1, Math.floor((radius / maxRadius) * bins));
    counts[index] += 1;
  });
  const maxCount = Math.max(1, ...counts);

  counts.forEach((count, index) => {
    const barWidth = (panel.w - 26) / bins;
    const x = panel.x + 12 + index * barWidth;
    const heightScale = (panel.h - 44) * (count / maxCount);
    const y = panel.y + panel.h - 12 - heightScale;
    context.fillStyle = "#8fb6de";
    context.fillRect(x, y, barWidth - 4, heightScale);
    context.strokeStyle = "#6b93bf";
    context.strokeRect(x, y, barWidth - 4, heightScale);
  });
}

function mapToPanel(x, y, panel, rangeX, rangeY) {
  return {
    x: panel.x + 10 + ((x + rangeX) / (2 * rangeX)) * (panel.w - 20),
    y: panel.y + 26 + ((rangeY - y) / (2 * rangeY)) * (panel.h - 36),
  };
}

function advanceSimulation(frameDelta) {
  if (!state.running || !state.sim) {
    return;
  }
  const caseConfig = getActiveCase();
  const normalized = Math.min(frameDelta / (1000 / 60), 2.4);
  const totalSteps = Math.max(1, Math.round(caseConfig.stepsPerFrame * state.speed * normalized));
  for (let step = 0; step < totalSteps; step += 1) {
    stepSimulation(state.sim, caseConfig);
  }
  updateReadout();
}

function animate(timestamp) {
  if (!state.lastTimestamp) {
    state.lastTimestamp = timestamp;
  }
  const frameDelta = timestamp - state.lastTimestamp;
  state.lastTimestamp = timestamp;
  advanceSimulation(frameDelta);
  drawFrame();
  requestAnimationFrame(animate);
}

toggleButton.addEventListener("click", () => {
  state.running = !state.running;
  toggleButton.textContent = state.running ? "暂停" : "继续";
});

resetButton.addEventListener("click", () => {
  loadCase();
});

speedSlider.addEventListener("input", () => {
  state.speed = Number(speedSlider.value);
});

trailToggle.addEventListener("change", () => {
  state.showTrail = trailToggle.checked;
});

window.addEventListener("resize", resizeCanvas);

buildCaseList();
loadCase();
resizeCanvas();
requestAnimationFrame(animate);
