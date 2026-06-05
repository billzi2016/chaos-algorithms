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

const CASES = [
  {
    id: "small-angle",
    name: "小角度耦合",
    tag: "近规则",
    regime: "近周期 / 轻微能量交换",
    perturbationLabel: "无",
    note: "两个摆杆都在较小角度内启动，系统表现为明显的耦合振动，但整体仍保持较平滑的规律性。",
    params: { m1: 1.0, m2: 1.0, l1: 1.0, l2: 1.0, g: 9.81 },
    initial: { theta1: 1.15, omega1: 0.0, theta2: 0.92, omega2: 0.0 },
    dt: 0.01,
    stepsPerFrame: 2,
    trailLength: 7000,
  },
  {
    id: "energy-transfer",
    name: "能量交换",
    tag: "耦合增强",
    regime: "准周期 / 交换明显",
    perturbationLabel: "无",
    note: "第一摆初始偏角更大，能量会在两根摆杆之间明显转移，末端轨迹开始出现较复杂的花瓣形结构。",
    params: { m1: 1.0, m2: 1.2, l1: 1.0, l2: 0.9, g: 9.81 },
    initial: { theta1: 1.72, omega1: 0.0, theta2: 0.65, omega2: 0.0 },
    dt: 0.009,
    stepsPerFrame: 3,
    trailLength: 9000,
  },
  {
    id: "near-flip",
    name: "接近翻转",
    tag: "高能状态",
    regime: "强非线性 / 大角摆动",
    perturbationLabel: "无",
    note: "系统能量更高，第二摆会反复接近翻转，轨迹区域迅速扩展，开始接近真正混沌区。",
    params: { m1: 1.0, m2: 1.0, l1: 1.0, l2: 1.05, g: 9.81 },
    initial: { theta1: 2.25, omega1: 0.0, theta2: 1.85, omega2: 0.0 },
    dt: 0.008,
    stepsPerFrame: 4,
    trailLength: 11000,
  },
  {
    id: "chaotic",
    name: "高混沌对比",
    tag: "敏感依赖",
    regime: "强混沌 / 初值分叉",
    perturbationLabel: "显示 5e-4 角度扰动",
    note: "主轨迹与扰动轨迹初期几乎完全重合，但经过若干次能量交换后，末端路径和角度时序会明显分叉。",
    params: { m1: 1.0, m2: 1.0, l1: 1.0, l2: 1.0, g: 9.81 },
    initial: { theta1: 2.16, omega1: 0.0, theta2: 1.37, omega2: 0.0 },
    perturbation: { theta1: 0.0005, theta2: -0.0005 },
    dt: 0.008,
    stepsPerFrame: 4,
    trailLength: 12000,
  },
  {
    id: "asymmetric",
    name: "非对称质量",
    tag: "非均匀系统",
    regime: "混合 / 结构偏置",
    perturbationLabel: "无",
    note: "第二摆更重且更长，系统的相位结构会偏向第二摆主导，适合观察非对称参数如何改写运动模式。",
    params: { m1: 0.8, m2: 1.6, l1: 0.9, l2: 1.15, g: 9.81 },
    initial: { theta1: 1.58, omega1: 0.0, theta2: 1.22, omega2: 0.0 },
    dt: 0.0085,
    stepsPerFrame: 3,
    trailLength: 10000,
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
};

function createSimulation(caseConfig, perturbed = false) {
  const initial = { ...caseConfig.initial };
  if (perturbed && caseConfig.perturbation) {
    initial.theta1 += caseConfig.perturbation.theta1;
    initial.theta2 += caseConfig.perturbation.theta2;
  }

  const tip = computeTip(initial, caseConfig.params);
  return {
    state: initial,
    time: 0,
    trail: [{ x: tip.x2, y: tip.y2 }],
    thetaSeries: [{ theta1: initial.theta1, theta2: initial.theta2 }],
    energy: computeEnergy(initial, caseConfig.params),
  };
}

function computeDerivatives(s, p) {
  // 双摆标准方程，状态变量为两角度与两角速度。
  const delta = s.theta1 - s.theta2;
  const sinDelta = Math.sin(delta);
  const cosDelta = Math.cos(delta);

  const denominator1 = p.l1 * (2 * p.m1 + p.m2 - p.m2 * Math.cos(2 * delta));
  const denominator2 = p.l2 * (2 * p.m1 + p.m2 - p.m2 * Math.cos(2 * delta));

  const domega1 = (
    -p.g * (2 * p.m1 + p.m2) * Math.sin(s.theta1)
    - p.m2 * p.g * Math.sin(s.theta1 - 2 * s.theta2)
    - 2 * sinDelta * p.m2 * (s.omega2 ** 2 * p.l2 + s.omega1 ** 2 * p.l1 * cosDelta)
  ) / denominator1;

  const domega2 = (
    2 * sinDelta * (
      s.omega1 ** 2 * p.l1 * (p.m1 + p.m2)
      + p.g * (p.m1 + p.m2) * Math.cos(s.theta1)
      + s.omega2 ** 2 * p.l2 * p.m2 * cosDelta
    )
  ) / denominator2;

  return {
    theta1: s.omega1,
    omega1: domega1,
    theta2: s.omega2,
    omega2: domega2,
  };
}

function rk4Step(current, dt, params) {
  // 混沌摆动对步长比较敏感，因此依然使用 RK4 保持轨迹平滑。
  const k1 = computeDerivatives(current, params);
  const s2 = {
    theta1: current.theta1 + 0.5 * dt * k1.theta1,
    omega1: current.omega1 + 0.5 * dt * k1.omega1,
    theta2: current.theta2 + 0.5 * dt * k1.theta2,
    omega2: current.omega2 + 0.5 * dt * k1.omega2,
  };
  const k2 = computeDerivatives(s2, params);
  const s3 = {
    theta1: current.theta1 + 0.5 * dt * k2.theta1,
    omega1: current.omega1 + 0.5 * dt * k2.omega1,
    theta2: current.theta2 + 0.5 * dt * k2.theta2,
    omega2: current.omega2 + 0.5 * dt * k2.omega2,
  };
  const k3 = computeDerivatives(s3, params);
  const s4 = {
    theta1: current.theta1 + dt * k3.theta1,
    omega1: current.omega1 + dt * k3.omega1,
    theta2: current.theta2 + dt * k3.theta2,
    omega2: current.omega2 + dt * k3.omega2,
  };
  const k4 = computeDerivatives(s4, params);

  return {
    theta1: current.theta1 + (dt / 6) * (k1.theta1 + 2 * k2.theta1 + 2 * k3.theta1 + k4.theta1),
    omega1: current.omega1 + (dt / 6) * (k1.omega1 + 2 * k2.omega1 + 2 * k3.omega1 + k4.omega1),
    theta2: current.theta2 + (dt / 6) * (k1.theta2 + 2 * k2.theta2 + 2 * k3.theta2 + k4.theta2),
    omega2: current.omega2 + (dt / 6) * (k1.omega2 + 2 * k2.omega2 + 2 * k3.omega2 + k4.omega2),
  };
}

function computeTip(s, p) {
  // 根据角度把两根摆杆转换成二维位置，用于左图动画和右图轨迹。
  const x1 = p.l1 * Math.sin(s.theta1);
  const y1 = p.l1 * Math.cos(s.theta1);
  const x2 = x1 + p.l2 * Math.sin(s.theta2);
  const y2 = y1 + p.l2 * Math.cos(s.theta2);
  return { x1, y1, x2, y2 };
}

function computeEnergy(s, p) {
  const x1 = p.l1 * Math.sin(s.theta1);
  const y1 = -p.l1 * Math.cos(s.theta1);
  const x2 = x1 + p.l2 * Math.sin(s.theta2);
  const y2 = y1 - p.l2 * Math.cos(s.theta2);

  const vx1 = p.l1 * s.omega1 * Math.cos(s.theta1);
  const vy1 = p.l1 * s.omega1 * Math.sin(s.theta1);
  const vx2 = vx1 + p.l2 * s.omega2 * Math.cos(s.theta2);
  const vy2 = vy1 + p.l2 * s.omega2 * Math.sin(s.theta2);

  const kinetic = 0.5 * p.m1 * (vx1 ** 2 + vy1 ** 2) + 0.5 * p.m2 * (vx2 ** 2 + vy2 ** 2);
  const potential = p.m1 * p.g * y1 + p.m2 * p.g * y2;
  return kinetic + potential;
}

function stepSimulation(sim, caseConfig) {
  sim.state = rk4Step(sim.state, caseConfig.dt, caseConfig.params);
  sim.time += caseConfig.dt;

  const tip = computeTip(sim.state, caseConfig.params);
  sim.trail.push({ x: tip.x2, y: tip.y2 });
  if (sim.trail.length > caseConfig.trailLength) {
    sim.trail.shift();
  }

  sim.thetaSeries.push({ theta1: sim.state.theta1, theta2: sim.state.theta2 });
  if (sim.thetaSeries.length > 520) {
    sim.thetaSeries.shift();
  }

  sim.energy = computeEnergy(sim.state, caseConfig.params);
}

function computeDivergence(primary, secondary, params) {
  if (!secondary) {
    return null;
  }
  const a = computeTip(primary.state, params);
  const b = computeTip(secondary.state, params);
  return Math.hypot(a.x2 - b.x2, a.y2 - b.y2);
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
  state.sim = createSimulation(caseConfig, false);
  state.ghostSim = caseConfig.perturbation ? createSimulation(caseConfig, true) : null;

  stageTitleElement.textContent = caseConfig.name;
  regimeElement.textContent = caseConfig.regime;
  perturbationElement.textContent = caseConfig.perturbationLabel;
  descriptionElement.textContent = caseConfig.note;
  footerNoteElement.textContent = "左侧主图区显示双摆动画，右上显示第二摆端点轨迹，右下显示角度时序。";
  updateReadout();
}

function updateReadout() {
  if (!state.sim) {
    return;
  }

  const divergence = computeDivergence(state.sim, state.ghostSim, getActiveCase().params);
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

function drawFrame() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  context.clearRect(0, 0, width, height);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);

  const left = { x: 18, y: 18, w: width * 0.52, h: height - 36 };
  const rightTop = { x: left.x + left.w + 18, y: 18, w: width - left.w - 54, h: height * 0.5 - 22 };
  const rightBottom = {
    x: left.x + left.w + 18,
    y: rightTop.y + rightTop.h + 18,
    w: width - left.w - 54,
    h: height - rightTop.h - 54,
  };

  drawPanel(left, "摆杆动画");
  drawPanel(rightTop, "第二摆端点轨迹");
  drawPanel(rightBottom, "角度时序");

  if (!state.sim) {
    return;
  }

  drawPendulum(left);
  drawTrajectory(rightTop);
  drawThetaSeries(rightBottom);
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

function drawPendulum(panel) {
  drawGrid(panel, 4, 4);

  const caseConfig = getActiveCase();
  const scale = caseConfig.params.l1 + caseConfig.params.l2 + 0.15;
  const origin = { x: panel.x + panel.w * 0.5, y: panel.y + 62 };
  const pixelsPerUnit = Math.min(panel.w * 0.35, panel.h * 0.65) / scale;

  const primary = computeTip(state.sim.state, caseConfig.params);
  const first = { x: origin.x + primary.x1 * pixelsPerUnit, y: origin.y + primary.y1 * pixelsPerUnit };
  const second = { x: origin.x + primary.x2 * pixelsPerUnit, y: origin.y + primary.y2 * pixelsPerUnit };

  if (state.ghostSim) {
    const ghost = computeTip(state.ghostSim.state, caseConfig.params);
    const ghostFirst = { x: origin.x + ghost.x1 * pixelsPerUnit, y: origin.y + ghost.y1 * pixelsPerUnit };
    const ghostSecond = { x: origin.x + ghost.x2 * pixelsPerUnit, y: origin.y + ghost.y2 * pixelsPerUnit };
    drawRod(origin, ghostFirst, ghostSecond, "rgba(140, 140, 140, 0.35)", 2);
  }

  drawRod(origin, first, second, "#444444", 2.4);
  drawBob(origin, 5.2, "#444444");
  drawBob(first, 9, "#1f77b4");
  drawBob(second, 9.5, "#d62728");
}

function drawRod(origin, first, second, color, width) {
  context.strokeStyle = color;
  context.lineWidth = width;
  context.beginPath();
  context.moveTo(origin.x, origin.y);
  context.lineTo(first.x, first.y);
  context.lineTo(second.x, second.y);
  context.stroke();
}

function drawBob(point, radius, color) {
  context.beginPath();
  context.fillStyle = color;
  context.arc(point.x, point.y, radius, 0, Math.PI * 2);
  context.fill();
}

function drawTrajectory(panel) {
  drawGrid(panel, 4, 4);
  const range = getActiveCase().params.l1 + getActiveCase().params.l2 + 0.2;
  drawAxes(panel, range, range);

  if (state.showTrail && state.ghostSim) {
    drawTrace(panel, state.ghostSim.trail, range, "rgba(140, 140, 140, 0.35)", [4, 4]);
  }
  if (state.showTrail) {
    drawTrace(panel, state.sim.trail, range, "#1f77b4", []);
  }

  const tip = state.sim.trail[state.sim.trail.length - 1];
  const mapped = mapToPanel(tip.x, tip.y, panel, range, range);
  drawBob(mapped, 4.5, "#d62728");
}

function drawTrace(panel, trace, rangeX, color, dash) {
  context.beginPath();
  trace.forEach((point, index) => {
    const mapped = mapToPanel(point.x, point.y, panel, rangeX, rangeX);
    if (index === 0) {
      context.moveTo(mapped.x, mapped.y);
    } else {
      context.lineTo(mapped.x, mapped.y);
    }
  });
  context.strokeStyle = color;
  context.lineWidth = 1.1;
  context.setLineDash(dash);
  context.stroke();
  context.setLineDash([]);
}

function drawThetaSeries(panel) {
  drawGrid(panel, 5, 4);
  const range = Math.PI * 1.1;
  drawAxes(panel, panel.x + 10, mapToSeriesY(0, panel, range));

  context.beginPath();
  state.sim.thetaSeries.forEach((sample, index) => {
    const x = panel.x + 10 + ((panel.w - 20) * index) / Math.max(1, state.sim.thetaSeries.length - 1);
    const y = mapToSeriesY(sample.theta1, panel, range);
    if (index === 0) {
      context.moveTo(x, y);
    } else {
      context.lineTo(x, y);
    }
  });
  context.strokeStyle = "#1f77b4";
  context.lineWidth = 1.1;
  context.stroke();

  context.beginPath();
  state.sim.thetaSeries.forEach((sample, index) => {
    const x = panel.x + 10 + ((panel.w - 20) * index) / Math.max(1, state.sim.thetaSeries.length - 1);
    const y = mapToSeriesY(sample.theta2, panel, range);
    if (index === 0) {
      context.moveTo(x, y);
    } else {
      context.lineTo(x, y);
    }
  });
  context.strokeStyle = "#ff7f0e";
  context.lineWidth = 1.1;
  context.stroke();
}

function drawAxes(panel, rangeX, rangeY) {
  const zero = mapToPanel(0, 0, panel, rangeX, rangeY);
  context.strokeStyle = "#b8b8b8";
  context.lineWidth = 1.2;
  context.beginPath();
  context.moveTo(panel.x + 10, zero.y);
  context.lineTo(panel.x + panel.w - 10, zero.y);
  context.moveTo(zero.x, panel.y + 26);
  context.lineTo(zero.x, panel.y + panel.h - 10);
  context.stroke();
}

function mapToPanel(x, y, panel, rangeX, rangeY) {
  return {
    x: panel.x + 10 + ((x + rangeX) / (2 * rangeX)) * (panel.w - 20),
    y: panel.y + 26 + ((rangeY - y) / (2 * rangeY)) * (panel.h - 36),
  };
}

function mapToSeriesY(value, panel, range) {
  return panel.y + 26 + ((range - value) / (2 * range)) * (panel.h - 36);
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
