const canvas = document.getElementById("scene");
const context = canvas.getContext("2d");

const caseListElement = document.getElementById("case-list");
const caseCountElement = document.getElementById("case-count");
const stageTitleElement = document.getElementById("stage-title");
const descriptionElement = document.getElementById("case-description");
const regimeElement = document.getElementById("case-regime");
const parametersElement = document.getElementById("case-parameters");
const footerNoteElement = document.getElementById("footer-note");
const simTimeElement = document.getElementById("sim-time");
const simAmplitudeElement = document.getElementById("sim-amplitude");
const simCrossingsElement = document.getElementById("sim-crossings");

const toggleButton = document.getElementById("toggle-button");
const resetButton = document.getElementById("reset-button");
const speedSlider = document.getElementById("speed-slider");
const trailToggle = document.getElementById("trail-toggle");

const CASES = [
  {
    id: "double-scroll",
    name: "双涡卷经典参数",
    tag: "双涡卷",
    regime: "强混沌 / 双卷吸引子",
    parameterLabel: "a=15.6, b=28, m0=-1.143, m1=-0.714",
    note: "最经典的蔡氏电路参数之一，轨迹会在两个卷之间频繁切换，形成双涡卷吸引子。",
    params: { alpha: 15.6, beta: 28.0, m0: -1.143, m1: -0.714 },
    initial: { x: 0.12, y: 0.0, z: 0.01 },
    dt: 0.005,
    stepsPerFrame: 5,
    scaleX: 2.8,
    scaleZ: 4.2,
  },
  {
    id: "wide-scroll",
    name: "宽卷切换",
    tag: "过渡态",
    regime: "混沌 / 卷间停留延长",
    parameterLabel: "a=15.2, b=26, m0=-1.27, m1=-0.68",
    note: "通过拉宽非线性折线的中心斜率，让轨迹在单个卷内停留更久，再被甩向另一侧。",
    params: { alpha: 15.2, beta: 26.0, m0: -1.27, m1: -0.68 },
    initial: { x: 0.1, y: -0.05, z: 0.02 },
    dt: 0.005,
    stepsPerFrame: 5,
    scaleX: 3.2,
    scaleZ: 4.8,
  },
  {
    id: "near-periodic",
    name: "近周期窗口",
    tag: "准周期",
    regime: "准周期 / 小范围卷绕",
    parameterLabel: "a=9.5, b=14.0, m0=-1.1, m1=-0.6",
    note: "这组参数更接近温和窗口，轨迹仍有非线性折返，但整体结构更像压扁的极限环。",
    params: { alpha: 9.5, beta: 14.0, m0: -1.1, m1: -0.6 },
    initial: { x: 0.18, y: 0.02, z: 0.01 },
    dt: 0.0055,
    stepsPerFrame: 5,
    scaleX: 2.4,
    scaleZ: 3.4,
  },
  {
    id: "strong-chaos",
    name: "强翻卷模式",
    tag: "高能翻卷",
    regime: "强混沌 / 高频切换",
    parameterLabel: "a=16.4, b=31.0, m0=-1.19, m1=-0.67",
    note: "更强的驱动会让双卷切换更频繁，时序图中能看到明显的非规则爆发段。",
    params: { alpha: 16.4, beta: 31.0, m0: -1.19, m1: -0.67 },
    initial: { x: 0.08, y: 0.03, z: -0.01 },
    dt: 0.0048,
    stepsPerFrame: 6,
    scaleX: 3.0,
    scaleZ: 5.0,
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

function createSimulation(caseConfig) {
  return {
    point: { ...caseConfig.initial },
    trail: [{ x: caseConfig.initial.x, z: caseConfig.initial.z }],
    series: [{ t: 0, x: caseConfig.initial.x }],
    maxAbsX: Math.abs(caseConfig.initial.x),
    crossings: 0,
    previousY: caseConfig.initial.y,
    time: 0,
  };
}

function chuaNonlinearity(x, params) {
  // 这里实现蔡氏二极管的分段线性电流响应。
  return params.m1 * x + 0.5 * (params.m0 - params.m1) * (Math.abs(x + 1) - Math.abs(x - 1));
}

function derivative(point, params) {
  // 蔡氏电路的标准无量纲形式，使用 x/y/z 三个状态量。
  const h = chuaNonlinearity(point.x, params);
  return {
    x: params.alpha * (point.y - point.x - h),
    y: point.x - point.y + point.z,
    z: -params.beta * point.y,
  };
}

function rk4Step(point, dt, params) {
  // 使用四阶 Runge-Kutta，保证混沌轨迹在较长时间内仍有足够平滑的相图。
  const k1 = derivative(point, params);
  const p2 = {
    x: point.x + 0.5 * dt * k1.x,
    y: point.y + 0.5 * dt * k1.y,
    z: point.z + 0.5 * dt * k1.z,
  };
  const k2 = derivative(p2, params);
  const p3 = {
    x: point.x + 0.5 * dt * k2.x,
    y: point.y + 0.5 * dt * k2.y,
    z: point.z + 0.5 * dt * k2.z,
  };
  const k3 = derivative(p3, params);
  const p4 = {
    x: point.x + dt * k3.x,
    y: point.y + dt * k3.y,
    z: point.z + dt * k3.z,
  };
  const k4 = derivative(p4, params);

  return {
    x: point.x + (dt / 6) * (k1.x + 2 * k2.x + 2 * k3.x + k4.x),
    y: point.y + (dt / 6) * (k1.y + 2 * k2.y + 2 * k3.y + k4.y),
    z: point.z + (dt / 6) * (k1.z + 2 * k2.z + 2 * k3.z + k4.z),
  };
}

function stepSimulation(sim, caseConfig) {
  sim.point = rk4Step(sim.point, caseConfig.dt, caseConfig.params);
  sim.time += caseConfig.dt;

  // 轨迹数组用于左侧相图，时序数组用于右上角 x(t) 曲线。
  sim.trail.push({ x: sim.point.x, z: sim.point.z });
  sim.series.push({ t: sim.time, x: sim.point.x });
  if (sim.trail.length > 24000) {
    sim.trail.shift();
  }
  if (sim.series.length > 520) {
    sim.series.shift();
  }

  sim.maxAbsX = Math.max(sim.maxAbsX, Math.abs(sim.point.x));

  // 用 y 从负到正穿越零平面来近似统计 Poincare 截面次数。
  if (sim.previousY < 0 && sim.point.y >= 0 && sim.point.x > 0) {
    sim.crossings += 1;
  }
  sim.previousY = sim.point.y;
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
  parametersElement.textContent = caseConfig.parameterLabel;
  descriptionElement.textContent = caseConfig.note;
  footerNoteElement.textContent = "左侧主图为 x-z 相图，右上为 x(t) 时序，右下为分段线性非线性元件曲线。";
  updateReadout();
}

function updateReadout() {
  if (!state.sim) {
    return;
  }
  simTimeElement.textContent = state.sim.time.toFixed(2);
  simAmplitudeElement.textContent = state.sim.maxAbsX.toFixed(3);
  simCrossingsElement.textContent = String(state.sim.crossings);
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

  const leftPanel = { x: 18, y: 18, w: width * 0.6, h: height - 36 };
  const rightTop = { x: leftPanel.x + leftPanel.w + 18, y: 18, w: width - leftPanel.w - 54, h: height * 0.48 - 22 };
  const rightBottom = {
    x: leftPanel.x + leftPanel.w + 18,
    y: rightTop.y + rightTop.h + 18,
    w: width - leftPanel.w - 54,
    h: height - rightTop.h - 54,
  };

  drawPanel(leftPanel, "x-z 相图");
  drawPanel(rightTop, "x(t) 时序");
  drawPanel(rightBottom, "非线性元件 h(x)");

  if (!state.sim) {
    return;
  }

  drawPhasePortrait(leftPanel, getActiveCase());
  drawTimeSeries(rightTop);
  drawNonlinearity(rightBottom, getActiveCase());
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

function drawAxes(panel, x0, y0) {
  context.strokeStyle = "#b8b8b8";
  context.lineWidth = 1.2;
  context.beginPath();
  context.moveTo(panel.x + 10, y0);
  context.lineTo(panel.x + panel.w - 10, y0);
  context.moveTo(x0, panel.y + 26);
  context.lineTo(x0, panel.y + panel.h - 10);
  context.stroke();
}

function drawPhasePortrait(panel, caseConfig) {
  drawGrid(panel, 4, 4);
  const zero = mapToPanel(0, 0, panel, caseConfig.scaleX, caseConfig.scaleZ);
  drawAxes(panel, zero.x, zero.y);

  if (!state.showTrail) {
    return;
  }

  context.beginPath();
  state.sim.trail.forEach((point, index) => {
    const mapped = mapToPanel(point.x, point.z, panel, caseConfig.scaleX, caseConfig.scaleZ);
    if (index === 0) {
      context.moveTo(mapped.x, mapped.y);
    } else {
      context.lineTo(mapped.x, mapped.y);
    }
  });
  context.strokeStyle = "#1f77b4";
  context.lineWidth = 1.1;
  context.stroke();

  const current = mapToPanel(state.sim.point.x, state.sim.point.z, panel, caseConfig.scaleX, caseConfig.scaleZ);
  context.beginPath();
  context.fillStyle = "#d62728";
  context.arc(current.x, current.y, 4.2, 0, Math.PI * 2);
  context.fill();
}

function drawTimeSeries(panel) {
  drawGrid(panel, 5, 4);

  const maxAbsX = Math.max(2, state.sim.maxAbsX * 1.05);
  const minTime = state.sim.series[0]?.t ?? 0;
  const maxTime = state.sim.series[state.sim.series.length - 1]?.t ?? 1;
  const spanTime = Math.max(1, maxTime - minTime);

  const zero = {
    x: panel.x + 10,
    y: panel.y + 26 + ((panel.h - 36) * maxAbsX) / (2 * maxAbsX),
  };
  drawAxes(panel, zero.x, zero.y);

  context.beginPath();
  state.sim.series.forEach((sample, index) => {
    const x = panel.x + 10 + ((panel.w - 20) * (sample.t - minTime)) / spanTime;
    const y = panel.y + 26 + ((panel.h - 36) * (maxAbsX - sample.x)) / (2 * maxAbsX);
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

function drawNonlinearity(panel, caseConfig) {
  drawGrid(panel, 4, 4);
  const rangeX = 3.2;
  const rangeY = 2.8;
  const zero = mapToPanel(0, 0, panel, rangeX, rangeY);
  drawAxes(panel, zero.x, zero.y);

  context.beginPath();
  for (let i = 0; i <= 220; i += 1) {
    const x = -rangeX + (2 * rangeX * i) / 220;
    const y = chuaNonlinearity(x, caseConfig.params);
    const mapped = mapToPanel(x, y, panel, rangeX, rangeY);
    if (i === 0) {
      context.moveTo(mapped.x, mapped.y);
    } else {
      context.lineTo(mapped.x, mapped.y);
    }
  }
  context.strokeStyle = "#2ca02c";
  context.lineWidth = 1.1;
  context.stroke();

  const currentH = chuaNonlinearity(state.sim.point.x, caseConfig.params);
  const current = mapToPanel(state.sim.point.x, currentH, panel, rangeX, rangeY);
  context.beginPath();
  context.fillStyle = "#d62728";
  context.arc(current.x, current.y, 4.2, 0, Math.PI * 2);
  context.fill();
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
