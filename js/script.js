const TIME_SCALE = 1;

const fluids = {
  water: {
    key: "water",
    name: "Agua",
    density: 1000,
    flowFactor: 1.0,
    colorTop: "rgba(56, 189, 248, 0.9)",
    colorBottom: "rgba(15, 118, 178, 0.9)"
  },
  lightOil: {
    key: "lightOil",
    name: "Aceite ligero",
    density: 850,
    flowFactor: 0.7,
    colorTop: "rgba(253, 230, 138, 0.9)",
    colorBottom: "rgba(217, 119, 6, 0.9)"
  },
  heavyOil: {
    key: "heavyOil",
    name: "Aceite pesado",
    density: 900,
    flowFactor: 0.45,
    colorTop: "rgba(248, 250, 252, 0.9)",
    colorBottom: "rgba(148, 163, 184, 0.9)"
  },
  honey: {
    key: "honey",
    name: "Fluido espeso",
    density: 1400,
    flowFactor: 0.25,
    colorTop: "rgba(251, 191, 36, 0.9)",
    colorBottom: "rgba(180, 83, 9, 0.9)"
  }
};

const state = {
  mode: "outflow",
  g: 9.81,
  containerRadius: 0.12,
  orificeRadius: 0.01,
  time: 0,
  running: false,
  lastTime: null,
  cleps: {
    A: { h: 0.8, hMax: 0.8, fluidKey: "water", finishTime: null },
    B: { h: 0.8, hMax: 0.8, fluidKey: "heavyOil", finishTime: null }
  }
};

let canvas, ctx;
let modeSelect;
let heightSlider, radiusSlider, orificeSlider;
let heightValue, radiusValue, orificeValue;
let fluidSelectA, fluidSelectB;
let timeReadout, heightReadoutA, heightReadoutB;
let finishTimeAReadout, finishTimeBReadout;
let densityReadoutA, densityReadoutB;
let startBtn, pauseBtn, resetBtn;

window.addEventListener("DOMContentLoaded", () => {
  canvas = document.getElementById("simCanvas");
  ctx = canvas.getContext("2d");

  modeSelect = document.getElementById("mode");
  heightSlider = document.getElementById("heightSlider");
  radiusSlider = document.getElementById("radiusSlider");
  orificeSlider = document.getElementById("orificeSlider");

  heightValue = document.getElementById("heightValue");
  radiusValue = document.getElementById("radiusValue");
  orificeValue = document.getElementById("orificeValue");

  fluidSelectA = document.getElementById("fluidA");
  fluidSelectB = document.getElementById("fluidB");

  timeReadout = document.getElementById("timeReadout");
  heightReadoutA = document.getElementById("heightReadoutA");
  heightReadoutB = document.getElementById("heightReadoutB");
  finishTimeAReadout = document.getElementById("finishTimeA");
  finishTimeBReadout = document.getElementById("finishTimeB");
  densityReadoutA = document.getElementById("densityReadoutA");
  densityReadoutB = document.getElementById("densityReadoutB");

  startBtn = document.getElementById("startBtn");
  pauseBtn = document.getElementById("pauseBtn");
  resetBtn = document.getElementById("resetBtn");

  modeSelect.addEventListener("change", () => {
    state.mode = modeSelect.value;
    initFromSliders();
  });

  heightSlider.addEventListener("input", () => {
    const val = parseFloat(heightSlider.value);
    heightValue.textContent = val.toFixed(2);
    initFromSliders();
  });

  radiusSlider.addEventListener("input", () => {
    const val = parseFloat(radiusSlider.value);
    radiusValue.textContent = val.toFixed(2);
    state.containerRadius = val;
  });

  orificeSlider.addEventListener("input", () => {
    const val = parseFloat(orificeSlider.value);
    orificeValue.textContent = val.toFixed(3);
    state.orificeRadius = val;
  });

  fluidSelectA.addEventListener("change", () => {
    state.cleps.A.fluidKey = fluidSelectA.value;
    updateReadouts();
  });

  fluidSelectB.addEventListener("change", () => {
    state.cleps.B.fluidKey = fluidSelectB.value;
    updateReadouts();
  });

  startBtn.addEventListener("click", () => {
    state.running = true;
  });

  pauseBtn.addEventListener("click", () => {
    state.running = false;
  });

  resetBtn.addEventListener("click", () => {
    initFromSliders();
  });

  initFromSliders();
  requestAnimationFrame(loop);
});

function initFromSliders() {
  const hRef = parseFloat(heightSlider.value);

  state.containerRadius = parseFloat(radiusSlider.value);
  state.orificeRadius = parseFloat(orificeSlider.value);
  state.time = 0;
  state.lastTime = null;
  state.running = false;
  state.mode = modeSelect.value;

  if (state.mode === "outflow") {
    state.cleps.A.h = hRef;
    state.cleps.B.h = hRef;
    state.cleps.A.hMax = hRef;
    state.cleps.B.hMax = hRef;
  } else {
    state.cleps.A.h = 0;
    state.cleps.B.h = 0;
    state.cleps.A.hMax = hRef;
    state.cleps.B.hMax = hRef;
  }

  state.cleps.A.finishTime = null;
  state.cleps.B.finishTime = null;

  heightValue.textContent = hRef.toFixed(2);
  radiusValue.textContent = state.containerRadius.toFixed(2);
  orificeValue.textContent = state.orificeRadius.toFixed(3);

  fluidSelectA.value = state.cleps.A.fluidKey;
  fluidSelectB.value = state.cleps.B.fluidKey;

  updateReadouts();
  drawScene();
}

function loop(timestamp) {
  if (!state.lastTime) state.lastTime = timestamp;
  let dt = (timestamp - state.lastTime) / 1000;
  state.lastTime = timestamp;

  if (dt < 0) dt = 0;
  if (dt > 0.1) dt = 0.1;

  if (state.running && dt > 0) {
    const dtSim = dt * TIME_SCALE;
    stepPhysics(dtSim);
    updateReadouts();
  }

  drawScene();
  requestAnimationFrame(loop);
}

function isFinished(c) {
  if (state.mode === "outflow") return c.h <= 0;
  return c.h >= c.hMax;
}

function clampToBoundary(c) {
  if (state.mode === "outflow") c.h = 0;
  else c.h = c.hMax;
}

function stepPhysics(dtSim) {
  const A_container = Math.PI * state.containerRadius ** 2;
  const A_orifice = Math.PI * state.orificeRadius ** 2;

  let allFinished = true;

  ["A", "B"].forEach(key => {
    const c = state.cleps[key];
    const fluid = fluids[c.fluidKey] || fluids.water;

    if (isFinished(c)) {
      clampToBoundary(c);
      if (c.finishTime === null) c.finishTime = state.time;
      return;
    }

    allFinished = false;

    if (state.mode === "outflow") {
      const vBase = Math.sqrt(2 * state.g * Math.max(c.h, 0));
      const v = vBase * fluid.flowFactor;
      const dhdt = -(A_orifice / A_container) * v;
      c.h += dhdt * dtSim;
      if (c.h < 0) c.h = 0;
    } else {
      const k = 0.002;
      const Q_in = k * A_orifice * fluid.flowFactor;
      const dhdt = Q_in / A_container;
      c.h += dhdt * dtSim;
      if (c.h > c.hMax) c.h = c.hMax;
    }

    if (isFinished(c) && c.finishTime === null) {
      clampToBoundary(c);
      c.finishTime = state.time + dtSim;
    }
  });

  state.time += dtSim;
  if (allFinished) state.running = false;
}

function updateReadouts() {
  timeReadout.textContent = state.time.toFixed(1);
  heightReadoutA.textContent = state.cleps.A.h.toFixed(2);
  heightReadoutB.textContent = state.cleps.B.h.toFixed(2);

  finishTimeAReadout.textContent =
    state.cleps.A.finishTime !== null ? state.cleps.A.finishTime.toFixed(1) : "—";

  finishTimeBReadout.textContent =
    state.cleps.B.finishTime !== null ? state.cleps.B.finishTime.toFixed(1) : "—";

  const fluidA = fluids[state.cleps.A.fluidKey] || fluids.water;
  const fluidB = fluids[state.cleps.B.fluidKey] || fluids.water;

  densityReadoutA.textContent = fluidA.density.toFixed(0);
  densityReadoutB.textContent = fluidB.density.toFixed(0);
}

function drawScene() {
  const w = canvas.width;
  const hPx = canvas.height;

  ctx.clearRect(0, 0, w, hPx);
  ctx.save();

  const centerA = w * 0.28;
  const centerB = w * 0.72;

  drawClepsidra(centerA, state.cleps.A, "A");
  drawClepsidra(centerB, state.cleps.B, "B");

  ctx.restore();
}

function drawClepsidra(centerX, cleps, label) {
  const w = canvas.width;
  const hPx = canvas.height;

  const containerWidth = w * 0.22;
  const containerHeight = hPx * 0.65;
  const containerX = centerX - containerWidth / 2;
  const containerY = hPx * 0.15;
  const wallThickness = 4;

  const fluid = fluids[cleps.fluidKey] || fluids.water;

  ctx.strokeStyle = "rgba(148, 163, 184, 0.9)";
  ctx.lineWidth = wallThickness;
  ctx.strokeRect(containerX, containerY, containerWidth, containerHeight);

  const fraction = cleps.hMax > 0
    ? Math.max(Math.min(cleps.h / cleps.hMax, 1), 0)
    : 0;

  const innerHeight = containerHeight - wallThickness * 2;
  const fluidHeightPx = innerHeight * fraction;
  const fluidX = containerX + wallThickness;
  const fluidY = containerY + containerHeight - wallThickness - fluidHeightPx;
  const fluidWidth = containerWidth - wallThickness * 2;

  if (fluidHeightPx > 0) {
    const gradient = ctx.createLinearGradient(0, fluidY, 0, fluidY + fluidHeightPx);
    gradient.addColorStop(0, fluid.colorTop);
    gradient.addColorStop(1, fluid.colorBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(fluidX, fluidY, fluidWidth, fluidHeightPx);

    ctx.globalAlpha = 0.6;
    ctx.fillStyle = "rgba(226, 239, 255, 0.9)";
    ctx.beginPath();
    ctx.ellipse(fluidX + fluidWidth / 2, fluidY + 3, fluidWidth / 2.3, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1.0;
  }

  ctx.strokeStyle = "rgba(148, 163, 184, 0.6)";
  ctx.lineWidth = 1;
  ctx.font = "10px system-ui";
  ctx.fillStyle = "rgba(148, 163, 184, 0.9)";
  ctx.textAlign = "right";

  for (let i = 0; i <= 4; i++) {
    const frac = i / 4;
    const y = containerY + containerHeight - wallThickness - innerHeight * frac;
    ctx.beginPath();
    ctx.moveTo(containerX + containerWidth + 3, y);
    ctx.lineTo(containerX + containerWidth + 10, y);
    ctx.stroke();
    const labelText = (cleps.hMax * frac).toFixed(2) + " m";
    ctx.fillText(labelText, containerX + containerWidth + 45, y + 3);
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(209, 213, 219, 0.95)";
  ctx.font = "12px system-ui";
  ctx.fillText(`Clepsidra ${label}`, centerX, containerY - 16);
  ctx.fillText(fluid.name, centerX, containerY - 2);

  if (state.mode === "outflow" && cleps.h > 0) {
    const outletX = centerX;
    const outletY = containerY + containerHeight + wallThickness * 0.3;

    const baseLen = 20;
    const extraLen = 40 * Math.sqrt(fraction);
    const jetLength = baseLen + extraLen;

    ctx.strokeStyle = fluid.colorBottom;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(outletX, outletY);
    ctx.lineTo(outletX, outletY + jetLength);
    ctx.stroke();

    const fluidObj = fluid;
    const speedFactor = 60 * fluidObj.flowFactor;
    const spacing = 16;
    const phase = (state.time * speedFactor) % spacing;

    ctx.fillStyle = "rgba(255, 255, 255, 0.65)";

    for (let y = outletY + phase; y < outletY + jetLength; y += spacing) {
      ctx.beginPath();
      ctx.ellipse(outletX, y, 2.5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const puddleY = outletY + jetLength + 4;
    const puddleRadius = 10;

    ctx.lineWidth = 1.4;
    ctx.strokeStyle = fluid.colorBottom;
    ctx.beginPath();
    ctx.ellipse(outletX, puddleY, puddleRadius, puddleRadius * 0.4, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(outletX, puddleY + 3, puddleRadius * 1.4, puddleRadius * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}
