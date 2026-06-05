const canvas = document.getElementById("scene");
const context = canvas.getContext("2d");

const caseListElement = document.getElementById("case-list");
const caseCountElement = document.getElementById("case-count");
const stageTitleElement = document.getElementById("stage-title");
const descriptionElement = document.getElementById("case-description");
const regimeElement = document.getElementById("case-regime");
const perturbationElement = document.getElementById("case-perturbation");
const footerNoteElement = document.getElementById("footer-note");
const simTimeElement = document.getElementById("sim-time");
const simEnergyElement = document.getElementById("sim-energy");
const simDivergenceElement = document.getElementById("sim-divergence");

const toggleButton = document.getElementById("toggle-button");
const resetButton = document.getElementById("reset-button");
const speedSlider = document.getElementById("speed-slider");
const trailToggle = document.getElementById("trail-toggle");

const BODY_COLORS = ["#ffd37a", "#8ce3ff", "#ff7e79"];
const BODY_GHOST_COLORS = ["rgba(255, 211, 122, 0.18)", "rgba(140, 227, 255, 0.18)", "rgba(255, 126, 121, 0.18)"];
const G = 1;

const CASES = [
  {
    id: "lagrange",
    name: "Lagrange 等边解",
    tag: "中心构型",
    regime: "周期 / 刚性旋转",
    perturbationLabel: "无",
    note: "三个等质量天体保持等边三角形，只是整体绕质心平滑旋转。这是三体问题里最优雅的刚性解之一。",
    masses: [1, 1, 1],
    positions: [
      [0, 0.92376043],
      [-0.8, -0.46188022],
      [0.8, -0.46188022],
    ],
    velocities: [
      [-0.79056942, 0],
      [0.39528471, -0.6846532],
      [0.39528471, 0.6846532],
    ],
    dt: 0.0024,
    stepsPerFrame: 4,
    trailLength: 9000,
    worldPadding: 1.6,
    bodyRadius: 8,
  },
  {
    id: "euler",
    name: "Euler 共线解",
    tag: "中心构型",
    regime: "周期 / 共线旋转",
    perturbationLabel: "无",
    note: "三个天体始终处在一条线上，整体以刚性方式绕质心旋转。中间天体速度接近零，但受力平衡极其敏感。",
    masses: [1, 1, 1],
    positions: [
      [-1.2, 0],
      [0, 0],
      [1.2, 0],
    ],
    velocities: [
      [0, -1.11803399],
      [0, 0],
      [0, 1.11803399],
    ],
    dt: 0.0018,
    stepsPerFrame: 5,
    trailLength: 8500,
    worldPadding: 1.95,
    bodyRadius: 8,
  },
  {
    id: "figure-eight",
    name: "8 字轨道",
    tag: "编舞解",
    regime: "周期 / 共享轨道",
    perturbationLabel: "无",
    note: "三个等质量天体共用一条 8 字轨迹，彼此相位错开。它看起来近乎编舞，是三体问题中最著名的周期解之一。",
    masses: [1, 1, 1],
    positions: [
      [-0.97000436, 0.24308753],
      [0.97000436, -0.24308753],
      [0, 0],
    ],
    velocities: [
      [0.46620369, 0.43236573],
      [0.46620369, 0.43236573],
      [-0.93240737, -0.86473146],
    ],
    dt: 0.0021,
    stepsPerFrame: 5,
    trailLength: 11000,
    worldPadding: 1.55,
    bodyRadius: 7,
  },
  {
    id: "pythagorean",
    name: "Pythagorean 三体",
    tag: "强相互作用",
    regime: "散射 / 近碰撞",
    perturbationLabel: "无",
    note: "经典的勾股三体构型，三个不同质量天体从静止起步，迅速进入强烈相互作用与能量交换。",
    masses: [3, 4, 5],
    positions: [
      [1, 3],
      [-2, -1],
      [1, -1],
    ],
    velocities: [
      [0, 0],
      [0, 0],
      [0, 0],
    ],
    dt: 0.0009,
    stepsPerFrame: 7,
    trailLength: 9500,
    worldPadding: 4.4,
    bodyRadius: 9,
  },
  {
    id: "hierarchical",
    name: "双星 + 第三体",
    tag: "层级结构",
    regime: "准周期 / 摄动",
    perturbationLabel: "无",
    note: "两个较重天体先构成紧密双星，第三体在外层轨道上缓慢扰动。这个结构最能展示“有序中的张力”。",
    masses: [1.35, 1.15, 0.28],
    positions: [
      [-0.55, 0],
      [0.65, 0],
      [0, 3.2],
    ],
    velocities: [
      [0, -0.66],
      [0, 0.775],
      [-0.58, 0],
    ],
    dt: 0.0018,
    stepsPerFrame: 5,
    trailLength: 12000,
    worldPadding: 4.2,
    bodyRadius: 7,
  },
  {
    id: "escape",
    name: "第三体逃逸",
    tag: "开放系统",
    regime: "散射 / 逃逸",
    perturbationLabel: "无",
    note: "一对较紧密天体与第三体发生能量交换，最终把其中一个成员甩出系统，形成明显的逃逸轨迹。",
    masses: [1.2, 1.0, 0.35],
    positions: [
      [-0.7, 0.1],
      [0.7, -0.1],
      [0, 2.6],
    ],
    velocities: [
      [0.35, -0.82],
      [-0.3, 0.92],
      [-0.2, -0.55],
    ],
    dt: 0.0016,
    stepsPerFrame: 6,
    trailLength: 12500,
    worldPadding: 5.2,
    bodyRadius: 7,
  },
  {
    id: "exchange",
    name: "交换主导 / 强散射",
    tag: "拓扑切换",
    regime: "混合 / 临时成双",
    perturbationLabel: "无",
    note: "三个等质量天体不断短暂配对，主导关系来回切换。它不会立即彻底发散，但会频繁重写“谁和谁更近”的结构。",
    masses: [1, 1, 1],
    positions: [
      [-1.9, -0.6],
      [1.35, 0.35],
      [0.2, 0.95],
    ],
    velocities: [
      [0.82, 0.46],
      [-0.56, -0.18],
      [-0.26, -0.28],
    ],
    dt: 0.0014,
    stepsPerFrame: 6,
    trailLength: 11000,
    worldPadding: 3.8,
    bodyRadius: 7,
  },
  {
    id: "chaotic",
    name: "高混沌代表案例",
    tag: "敏感依赖",
    regime: "强混沌 / 分叉",
    perturbationLabel: "显示 1e-3 初值扰动对比",
    note: "这组初值会让系统长期停留在强散射边缘，同时叠加一条极小初值扰动后的幽灵轨迹。前期几乎重合，后期会迅速分叉。",
    masses: [1, 0.95, 1.08],
    positions: [
      [-1.25, -0.18],
      [1.08, 0.06],
      [0.12, 0.95],
    ],
    velocities: [
      [0.62, 0.38],
      [-0.48, -0.33],
      [-0.14, -0.05],
    ],
    dt: 0.001,
    stepsPerFrame: 8,
    trailLength: 14500,
    worldPadding: 4.4,
    bodyRadius: 7,
    perturbation: {
      bodyIndex: 2,
      offset: [0.001, -0.0012],
    },
  },
];

const state = {
  currentCaseIndex: 0,
  running: true,
  speed: Number(speedSlider.value),
  showTrail: trailToggle.checked,
  sim: null,
  ghostSim: null,
  lastTimestamp: 0,
  fixedScale: 1,
};

function cloneVectors(vectors) {
  return vectors.map(([x, y]) => ({ x, y }));
}

function zeroMomentum(positions, velocities, masses) {
  // 先把系统平移到质心，再减去总动量，避免三体整体漂移出视野。
  const totalMass = masses.reduce((sum, value) => sum + value, 0);

  const center = positions.reduce(
    (acc, point, index) => {
      acc.x += point.x * masses[index];
      acc.y += point.y * masses[index];
      return acc;
    },
    { x: 0, y: 0 },
  );
  center.x /= totalMass;
  center.y /= totalMass;

  positions.forEach((point) => {
    point.x -= center.x;
    point.y -= center.y;
  });

  const momentum = velocities.reduce(
    (acc, velocity, index) => {
      acc.x += velocity.x * masses[index];
      acc.y += velocity.y * masses[index];
      return acc;
    },
    { x: 0, y: 0 },
  );
  momentum.x /= totalMass;
  momentum.y /= totalMass;

  velocities.forEach((velocity) => {
    velocity.x -= momentum.x;
    velocity.y -= momentum.y;
  });
}

function createBodies(caseConfig, isPerturbed = false) {
  const positions = cloneVectors(caseConfig.positions);
  const velocities = cloneVectors(caseConfig.velocities);

  if (isPerturbed && caseConfig.perturbation) {
    const { bodyIndex, offset } = caseConfig.perturbation;
    positions[bodyIndex].x += offset[0];
    positions[bodyIndex].y += offset[1];
  }

  zeroMomentum(positions, velocities, caseConfig.masses);

  return positions.map((position, index) => ({
    x: position.x,
    y: position.y,
    vx: velocities[index].x,
    vy: velocities[index].y,
    mass: caseConfig.masses[index],
    trail: [{ x: position.x, y: position.y }],
  }));
}

function createSimulation(caseConfig, isPerturbed = false) {
  return {
    bodies: createBodies(caseConfig, isPerturbed),
    time: 0,
    energy: 0,
    divergence: null,
  };
}

function computeAccelerations(bodies, softening) {
  // 这里直接计算两两引力，配合软化长度避免近碰撞时数值发散得过快。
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
  // 三体实验页采用 Leapfrog 积分器，适合实时演示时兼顾稳定性与速度。
  const softening = caseConfig.softening ?? 0.045;
  const firstAcceleration = computeAccelerations(sim.bodies, softening);

  sim.bodies.forEach((body, index) => {
    body.vx += firstAcceleration[index].x * caseConfig.dt * 0.5;
    body.vy += firstAcceleration[index].y * caseConfig.dt * 0.5;
    body.x += body.vx * caseConfig.dt;
    body.y += body.vy * caseConfig.dt;
  });

  const secondAcceleration = computeAccelerations(sim.bodies, softening);

  sim.bodies.forEach((body, index) => {
    body.vx += secondAcceleration[index].x * caseConfig.dt * 0.5;
    body.vy += secondAcceleration[index].y * caseConfig.dt * 0.5;
    body.trail.push({ x: body.x, y: body.y });
    if (body.trail.length > caseConfig.trailLength) {
      body.trail.shift();
    }
  });

  sim.time += caseConfig.dt;
  sim.energy = computeEnergy(sim.bodies, softening);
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

function computeDivergence(primary, secondary) {
  if (!secondary) {
    return null;
  }

  let total = 0;
  for (let i = 0; i < primary.bodies.length; i += 1) {
    const dx = primary.bodies[i].x - secondary.bodies[i].x;
    const dy = primary.bodies[i].y - secondary.bodies[i].y;
    total += Math.sqrt(dx * dx + dy * dy);
  }
  return total / primary.bodies.length;
}

function getActiveCase() {
  return CASES[state.currentCaseIndex];
}

function buildCaseList() {
  caseCountElement.textContent = String(CASES.length);
  caseListElement.innerHTML = "";

  CASES.forEach((caseConfig, index) => {
    const button = document.createElement("button");
    button.className = `case-button${index === state.currentCaseIndex ? " is-active" : ""}`;
    button.type = "button";
    button.innerHTML = `
      <span class="case-button__name">${caseConfig.name}</span>
      <span class="case-button__tag">${caseConfig.tag}</span>
    `;
    button.addEventListener("click", () => {
      state.currentCaseIndex = index;
      loadCase();
      updateCaseListSelection();
    });
    caseListElement.appendChild(button);
  });
}

function updateCaseListSelection() {
  [...caseListElement.children].forEach((button, index) => {
    button.classList.toggle("is-active", index === state.currentCaseIndex);
  });
}

function loadCase() {
  const caseConfig = getActiveCase();

  state.sim = createSimulation(caseConfig, false);
  state.ghostSim = caseConfig.perturbation ? createSimulation(caseConfig, true) : null;
  state.fixedScale = caseConfig.worldPadding;

  stageTitleElement.textContent = caseConfig.name;
  descriptionElement.textContent = caseConfig.note;
  regimeElement.textContent = caseConfig.regime;
  perturbationElement.textContent = caseConfig.perturbationLabel;
  footerNoteElement.textContent = caseConfig.perturbation
    ? "幽灵轨迹表示极小初值扰动后的平行演化。刚开始几乎重叠，随后会逐渐分叉。"
    : "当前案例不叠加扰动对比，重点观察其主轨迹结构。";

  updateReadout();
}

function updateReadout() {
  if (!state.sim) {
    return;
  }

  const divergence = computeDivergence(state.sim, state.ghostSim);
  state.sim.divergence = divergence;

  simTimeElement.textContent = state.sim.time.toFixed(2);
  simEnergyElement.textContent = state.sim.energy.toFixed(4);
  simDivergenceElement.textContent = divergence === null ? "无" : divergence.toExponential(2);
}

function resizeCanvas() {
  const ratio = window.devicePixelRatio || 1;
  const bounds = canvas.getBoundingClientRect();
  canvas.width = Math.floor(bounds.width * ratio);
  canvas.height = Math.floor(bounds.height * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function worldToScreen(x, y, scale) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const worldRadius = scale;
  const pixelsPerUnit = Math.min(width, height) / (2 * worldRadius);
  return {
    x: width * 0.5 + x * pixelsPerUnit,
    y: height * 0.5 - y * pixelsPerUnit,
    pixelsPerUnit,
  };
}

function drawBackground(width, height) {
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
}

function drawReferenceRings(scale) {
  // 背景网格和坐标轴固定不动，让用户能直接比较不同时间的轨迹位置。
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const { pixelsPerUnit } = worldToScreen(0, 0, scale);
  const maxRingRadius = Math.min(width, height) * 0.45;

  context.save();
  context.translate(width * 0.5, height * 0.5);

  context.strokeStyle = "#e3e3e3";
  context.lineWidth = 1;

  for (let i = 1; i <= 4; i += 1) {
    const x = (-maxRingRadius + (maxRingRadius * 2 * i) / 4);
    context.beginPath();
    context.moveTo(x, -maxRingRadius);
    context.lineTo(x, maxRingRadius);
    context.stroke();

    const y = (-maxRingRadius + (maxRingRadius * 2 * i) / 4);
    context.beginPath();
    context.moveTo(-maxRingRadius, y);
    context.lineTo(maxRingRadius, y);
    context.stroke();
  }

  context.strokeStyle = "#a6a6a6";
  context.lineWidth = 1.2;
  context.beginPath();
  context.moveTo(-maxRingRadius, 0);
  context.lineTo(maxRingRadius, 0);
  context.moveTo(0, -maxRingRadius);
  context.lineTo(0, maxRingRadius);
  context.stroke();

  context.fillStyle = "#707070";
  context.beginPath();
  context.arc(0, 0, Math.max(2.2, pixelsPerUnit * 0.012), 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawTrail(points, color, scale, dashed = false) {
  if (points.length < 2) {
    return;
  }

  context.beginPath();
  points.forEach((point, index) => {
    const screen = worldToScreen(point.x, point.y, scale);
    if (index === 0) {
      context.moveTo(screen.x, screen.y);
    } else {
      context.lineTo(screen.x, screen.y);
    }
  });

  context.lineWidth = dashed ? 1 : 1.2;
  context.strokeStyle = color;
  context.setLineDash(dashed ? [4, 4] : []);
  context.stroke();
  context.setLineDash([]);
}

function drawBody(body, index, scale, ghost = false) {
  const screen = worldToScreen(body.x, body.y, scale);
  const radius = ghost ? 4.2 : getActiveCase().bodyRadius;

  context.beginPath();
  context.fillStyle = ghost ? "rgba(120,120,120,0.28)" : BODY_COLORS[index];
  context.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
  context.fill();

  if (!ghost) {
    context.beginPath();
    context.strokeStyle = "#444444";
    context.lineWidth = 1;
    context.arc(screen.x, screen.y, radius + 1.4, 0, Math.PI * 2);
    context.stroke();
  }
}

function drawScene() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  context.clearRect(0, 0, width, height);

  drawBackground(width, height);

  if (!state.sim) {
    return;
  }

  const scale = state.fixedScale;
  drawReferenceRings(scale);

  if (state.showTrail) {
    // 扰动轨迹用虚线幽灵层展示，主轨迹用实线展示，方便观察分叉。
    if (state.ghostSim) {
      state.ghostSim.bodies.forEach((body, index) => {
        drawTrail(body.trail, BODY_GHOST_COLORS[index], scale, true);
      });
    }
    state.sim.bodies.forEach((body, index) => {
      drawTrail(body.trail, BODY_COLORS[index], scale, false);
    });
  }

  if (state.ghostSim) {
    state.ghostSim.bodies.forEach((body, index) => drawBody(body, index, scale, true));
  }
  state.sim.bodies.forEach((body, index) => drawBody(body, index, scale, false));
}

function advanceSimulation(frameDelta) {
  if (!state.running || !state.sim) {
    return;
  }

  const caseConfig = getActiveCase();
  // 按帧时间做简单归一化，这样浏览器帧率波动时，仿真速度不会跳得太明显。
  const normalized = Math.min(frameDelta / (1000 / 60), 2.4);
  const totalSteps = Math.max(1, Math.round(caseConfig.stepsPerFrame * state.speed * normalized));

  for (let step = 0; step < totalSteps; step += 1) {
    stepSimulation(state.sim, caseConfig);
    if (state.ghostSim) {
      stepSimulation(state.ghostSim, caseConfig);
    }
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
  drawScene();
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
