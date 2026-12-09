const D = __DATA__;
const SAY = sayings();
const root = document.querySelector(".up");
const stage = root.querySelector(".up-stage");
const layer = stage.querySelector(".up-items");
const camera = stage.querySelector(".up-cam");
const live = root.querySelector("[data-live]");
const readout = root.querySelector("[data-readout]");
const hint = root.querySelector(".up-hint");
const partButtons = [...root.querySelectorAll(".up-part")];
const still = matchMedia("(prefers-reduced-motion: reduce)");
const spinDots = [...stage.querySelectorAll(".up-spin circle")];
const spinIndex = stage.querySelector(".up-index");

const nodes = [...layer.querySelectorAll(".it")].map((el) => ({
  el,
  piece: el.dataset.piece,
  ride: el.dataset.ride || el.dataset.piece,
  key: Number(el.dataset.k),
  m: el.dataset.m.split(",").map(Number),
  shown: "",
}));
for (const node of nodes) node.lift = node.m[0] * D.V[0] + node.m[1] * D.V[1] + node.m[2] * D.V[2];
let order = nodes.map((_, index) => index);
let shownCam = "";

const IDS = Object.keys(D.pieces);
const STAGGER = D.stagger;
const SPRING = D.spring;
const piece = Object.fromEntries(IDS.map((id) => [id, { x: 0, v: 0, target: 0, pending: null }]));
const HIGHLIGHT = new Set(D.order);

let clock = 0;
let apart = false;
let selected = null;
let inside = false;
let leaveTimer = 0;
let touring = !still.matches;
let tourClock = 0;
let idleTimer = 0;
let visible = false;
let frame = 0;
let last = 0;
let lastPhase = "";
const speed = { x: 0, v: 0, target: 0, tau: 1.2 };
let spin = 0;

function say(text) {
  if (readout.textContent !== text) readout.textContent = text;
}

function describe() {
  const text = selected ? `${D.pieces[selected].name}: ${D.pieces[selected].say}` : apart ? "Desfăcută" : `Asamblată, ${Math.round(speed.target)} rotații pe minut la motor`;
  if (stage.getAttribute("aria-valuetext") !== text) stage.setAttribute("aria-valuetext", text);
}

function announce(text) {
  if (text === lastPhase) return;
  lastPhase = text;
  live.textContent = text;
}

function setApart(on) {
  if (apart === on) return;
  apart = on;
  const goal = on ? 1 : 0;
  let index = 0;
  for (const id of on ? STAGGER : [...STAGGER].reverse()) {
    if (!piece[id]) continue;
    if (piece[id].target === goal && !piece[id].pending) continue;
    if (piece[id].target === goal) piece[id].pending = null;
    else piece[id].pending = { value: goal, at: clock + (still.matches ? 0 : index++ * SPRING.stagger) };
  }
  describe();
  run();
}

function select(id) {
  if (id && !HIGHLIGHT.has(id)) id = null;
  if (selected === id) return;
  selected = id;
  for (const node of nodes) {
    if (id !== null && node.piece === id) node.el.setAttribute("data-on", "");
    else node.el.removeAttribute("data-on");
  }
  if (id) stage.setAttribute("data-focus", "");
  else stage.removeAttribute("data-focus");
  partButtons.forEach((button) => (button.dataset.part === id ? button.setAttribute("data-on", "") : button.removeAttribute("data-on")));
  stage.setAttribute("aria-valuenow", String(id ? D.order.indexOf(id) + 1 : 0));
  describe();
}

function steerSpring(state, dt, calm) {
  if (state.pending && clock >= state.pending.at) {
    state.target = state.pending.value;
    state.pending = null;
  }
  if (calm) {
    state.x = state.target;
    state.v = 0;
    return state.pending !== null;
  }
  for (let index = 0; index < SPRING.substeps; index++) {
    const h = dt / SPRING.substeps;
    state.v += ((state.target - state.x) * SPRING.stiffness - state.v * SPRING.damping) * h;
    state.x += state.v * h;
  }
  if (Math.abs(state.target - state.x) < 2e-4 && Math.abs(state.v) < 2e-4) {
    state.x = state.target;
    state.v = 0;
    return state.pending !== null;
  }
  return true;
}

// Turația: arc critic amortizat, fără depășire (motorul nu sare peste viteza cerută).
function steerSpeed(dt, calm) {
  if (calm) {
    speed.x = speed.target;
    speed.v = 0;
    return false;
  }
  const w = 1 / speed.tau;
  for (let index = 0; index < 4; index++) {
    const h = dt / 4;
    speed.v += (w * w * (speed.target - speed.x) - 2 * w * speed.v) * h;
    speed.x += speed.v * h;
  }
  if (Math.abs(speed.target - speed.x) < 0.5 && Math.abs(speed.v) < 0.5) {
    speed.x = speed.target;
    speed.v = 0;
    return false;
  }
  return true;
}

function place() {
  for (const node of nodes) {
    const share = piece[node.ride].x;
    const tx = (D.EX[0] * node.m[0] + D.EY[0] * node.m[1] + D.EZ[0] * node.m[2]) * share;
    const ty = (D.EX[1] * node.m[0] + D.EY[1] * node.m[1] + D.EZ[1] * node.m[2]) * share;
    const text = share === 0 || (node.m[0] === 0 && node.m[1] === 0 && node.m[2] === 0) ? "" : `translate(${tx.toFixed(2)} ${ty.toFixed(2)})`;
    if (text !== node.shown) {
      node.shown = text;
      if (text) node.el.setAttribute("transform", text);
      else node.el.removeAttribute("transform");
    }
  }
  placeCamera();
  const next = nodes.map((_, index) => index).sort((a, b) => nodes[a].key + nodes[a].lift * piece[nodes[a].ride].x - (nodes[b].key + nodes[b].lift * piece[nodes[b].ride].x));
  if (next.some((index, at) => index !== order[at])) {
    const fragment = document.createDocumentFragment();
    for (const index of next) fragment.appendChild(nodes[index].el);
    layer.appendChild(fragment);
    order = next;
  }
}

// Camera: asamblată, unitatea e încadrată strâns și centrată; pe măsură ce subansamblurile pleacă,
// cadrul se lărgește lin (după cea mai mare deschidere de arc), până la încadrarea tuturor pieselor desfăcute.
function placeCamera() {
  let open = 0;
  for (const id of STAGGER) open = Math.max(open, piece[id].x);
  const rest = 1 - Math.min(1, Math.max(0, open));
  const scale = 1 + (D.cam.a - 1) * rest;
  const text = rest < 1e-4 ? "" : `translate(${(D.cam.tx * rest).toFixed(2)} ${(D.cam.ty * rest).toFixed(2)}) scale(${scale.toFixed(4)})`;
  if (text !== shownCam) {
    shownCam = text;
    if (text) camera.setAttribute("transform", text);
    else camera.removeAttribute("transform");
  }
}

// Semnele de pe flanța de ieșire: puncte pe un cerc din planul feței (y, z), rotite cu turația roții încetinită.
function drawSpin() {
  const S = D.spin;
  const pointAt = (angle, r) => [S.centre[0] + (S.U[0] * Math.cos(angle) + S.Z[0] * Math.sin(angle)) * r, S.centre[1] + (S.U[1] * Math.cos(angle) + S.Z[1] * Math.sin(angle)) * r];
  spinDots.forEach((dot, index) => {
    const [x, y] = pointAt(spin + (index / S.count) * Math.PI * 2, S.r);
    dot.setAttribute("cx", x.toFixed(1));
    dot.setAttribute("cy", y.toFixed(1));
  });
  if (spinIndex) {
    const a = pointAt(spin + Math.PI / 2, S.index[0]);
    const b = pointAt(spin + Math.PI / 2, S.index[1]);
    spinIndex.setAttribute("d", `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`);
  }
}

// Turul: accelerație până la viteza maximă, frânare, apoi desfacerea și subansamblurile pe rând.
const TOUR_STEP = 1.7;
function tourAt(time) {
  const spinFrom = 1.0;
  const brakeAt = 9.0;
  const apartFrom = 11.6;
  const listFrom = apartFrom + 1.6;
  const listTo = listFrom + D.order.length * TOUR_STEP;
  const closeAt = listTo + 0.6;
  const loop = closeAt + 2.4;
  const t = time % loop;
  if (t < spinFrom) return { apart: false, part: null, rpm: 0, tau: 1.2 };
  if (t < brakeAt) return { apart: false, part: null, rpm: D.topRpm, tau: 1.5 };
  if (t < apartFrom) return { apart: false, part: null, rpm: 0, tau: 0.7 };
  if (t < listFrom) return { apart: true, part: null, rpm: 0, tau: 0.7 };
  if (t < listTo) return { apart: true, part: D.order[Math.floor((t - listFrom) / TOUR_STEP)], rpm: 0, tau: 0.7 };
  if (t < closeAt) return { apart: true, part: null, rpm: 0, tau: 0.7 };
  return { apart: false, part: null, rpm: 0, tau: 0.7 };
}

function quietTour() {
  touring = false;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (inside || partButtons.some((button) => button.matches(":hover, :focus-visible"))) return quietTour();
    touring = !still.matches;
    tourClock = 0;
    run();
  }, 3600);
}

function moving() {
  return IDS.some((id) => Math.abs(piece[id].x - piece[id].target) > 0.002 || piece[id].pending);
}

function idleText() {
  if (selected) return D.pieces[selected].say;
  if (moving()) return apart ? D.idle.opening : D.idle.closing;
  if (apart) return D.idle.apart;
  if (speed.x >= 1) return SAY.run(speed.x);
  return D.idle.rest;
}

function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  clock += dt;
  const calm = still.matches;
  if (touring) {
    tourClock += dt;
    const step = tourAt(tourClock);
    setApart(step.apart);
    select(step.part);
    speed.target = step.rpm;
    speed.tau = step.tau;
  }
  let busy = false;
  for (const id of IDS) if (steerSpring(piece[id], dt, calm)) busy = true;
  if (steerSpeed(dt, calm)) busy = true;
  if (!calm && speed.x > 0) {
    spin -= (drive(speed.x).wheelRpm / 60) * Math.PI * 2 * (dt / D.slow);
    busy = true;
  }
  place();
  drawSpin();
  say(idleText());
  if (!busy && !selected) announce(apart ? D.idle.apart : speed.x >= 1 ? SAY.run(speed.x) : D.idle.rest);
  frame = visible && (busy || touring) ? requestAnimationFrame(tick) : 0;
}

function run() {
  if (!frame && visible) {
    last = 0;
    frame = requestAnimationFrame(tick);
  }
}

new IntersectionObserver(
  (entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) run();
  },
  { rootMargin: "120px 0px" },
).observe(stage);

function pieceAt(event) {
  const hit = document.elementFromPoint(event.clientX, event.clientY);
  const item = hit && hit.closest ? hit.closest(".it") : null;
  return item ? item.dataset.piece : null;
}

function takeOver() {
  quietTour();
}

stage.addEventListener("pointermove", (event) => {
  if (event.pointerType === "touch") return;
  inside = true;
  clearTimeout(leaveTimer);
  takeOver();
  speed.target = 0;
  speed.tau = 0.7;
  setApart(true);
  select(pieceAt(event));
  run();
});

stage.addEventListener("pointerleave", () => {
  inside = false;
  clearTimeout(leaveTimer);
  leaveTimer = setTimeout(() => {
    if (inside) return;
    select(null);
    setApart(false);
  }, 260);
});

stage.addEventListener("pointerdown", (event) => {
  if (event.pointerType !== "touch") return;
  takeOver();
  speed.target = 0;
  const id = pieceAt(event);
  if (!id || !HIGHLIGHT.has(id) || !apart) {
    select(null);
    setApart(!apart);
  } else select(id === selected ? null : id);
  run();
});

partButtons.forEach((button) => {
  const show = () => {
    takeOver();
    clearTimeout(leaveTimer);
    speed.target = 0;
    setApart(true);
    select(button.dataset.part);
    run();
  };
  const hide = () => {
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(() => {
      if (inside || partButtons.some((other) => other.matches(":hover, :focus-visible"))) return;
      select(null);
      setApart(false);
    }, 260);
  };
  button.addEventListener("pointerenter", show);
  button.addEventListener("focus", show);
  button.addEventListener("pointerleave", hide);
  button.addEventListener("blur", hide);
  button.addEventListener("click", show);
});

stage.addEventListener("keydown", (event) => {
  const index = selected ? D.order.indexOf(selected) : -1;
  let next = null;
  if (event.key === "ArrowRight") next = Math.min(D.order.length - 1, index + 1);
  else if (event.key === "ArrowLeft") next = Math.max(0, index - 1);
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = D.order.length - 1;
  else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    event.preventDefault();
    takeOver();
    select(null);
    setApart(false);
    // pornește de la turația pe care o vede cititorul, nu de la ținta turului
    const from = touring ? speed.x : speed.target;
    const step = event.shiftKey ? 2500 : 1000;
    speed.target = Math.max(0, Math.min(D.topRpm, Math.round((from + (event.key === "ArrowUp" ? step : -step)) / 100) * 100));
    if (event.key === "ArrowUp" && speed.target > D.topRpm - 100) speed.target = D.topRpm;
    speed.tau = 0.9;
    describe();
    run();
    return;
  } else if (event.key === "Escape") {
    event.preventDefault();
    takeOver();
    select(null);
    setApart(false);
    run();
    return;
  } else if (event.key === " " || event.key === "Enter") {
    event.preventDefault();
    takeOver();
    speed.target = 0;
    setApart(!apart);
    if (!apart) select(null);
    run();
    return;
  }
  if (next === null) return;
  event.preventDefault();
  takeOver();
  speed.target = 0;
  setApart(true);
  select(D.order[next]);
  run();
});

stage.addEventListener("focus", () => announce(selected ? D.pieces[selected].say : apart ? D.idle.apart : D.idle.rest));

if (still.matches) touring = false;
const narrow = matchMedia("(hover: none), (max-width: 560px)");
const wording = () => hint && (hint.textContent = narrow.matches ? "Atingeți ca s-o desfaceți" : "Treceți cu mouse-ul peste unitate ca s-o desfaceți");
wording();
narrow.addEventListener("change", wording);
place();
drawSpin();
say(idleText());
