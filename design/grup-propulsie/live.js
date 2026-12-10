const D = __DATA__;
const SAY = sayings();
const LAUNCH = launch();
const BRAKING = braking();
const root = document.querySelector(".gp");
const stage = root.querySelector(".gp-stage");
const layer = stage.querySelector(".gp-items");
const live = root.querySelector("[data-live]");
const readout = root.querySelector("[data-readout]");
const hint = root.querySelector(".gp-hint");
const partButtons = [...root.querySelectorAll(".gp-part")];
const modeButtons = [...root.querySelectorAll(".gp-mode")];
// „?static” (sau „#static”) în adresă: pagina stă ca la „reduce motion” (fără turul automat), deci o captură
// arată mereu aceeași stare. Fără el, turul pornește singur, iar ceasul regimului (t = …) depinde de momentul capturii.
const FROZEN = /[?&#]static\b/.test(location.search + location.hash);
const still = FROZEN ? { matches: true } : matchMedia("(prefers-reduced-motion: reduce)");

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

const IDS = Object.keys(D.pieces);
const SPRING = D.spring;
const piece = Object.fromEntries(IDS.map((id) => [id, { x: 0, v: 0, target: 0, pending: null }]));
const HIGHLIGHT = new Set(D.order);

// roțile: spițele (cu volum) și piulițele de pe fețele dinspre cititor
const spokes = D.spin.map((_, w) => [...stage.querySelectorAll(`.gp-spoke[data-w="${w}"]`)].map((g) => ({ fill: g.children[0], shade: g.children[1], top: g.children[2], edge: g.children[3] })));
const nuts = D.spin.map((_, w) => {
  const box = stage.querySelector(`.gp-nuts[data-w="${w}"]`);
  return box ? { rings: [...box.querySelectorAll(".gp-nut")], dots: [...box.querySelectorAll("circle")] } : { rings: [], dots: [] };
});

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
let wheel = 0; // unghiul roților (încetinit de D.slow ori)

// regimul: "drive" (0 → 100 km/h), "regen" (100 → 0), "charge" (CC-CV), "idle"
const run = { mode: "idle", t: 0, done: false };
const flows = {
  bat: { a: { x: 0, v: 0 }, f: 0 },
  bus: { a: { x: 0, v: 0 }, f: 0 },
  aux: { a: { x: 0, v: 0 }, f: 0 },
  ac: { a: { x: 0, v: 0 }, f: 0 },
};

function say(text) {
  if (readout.textContent !== text) readout.textContent = text;
}

function describe() {
  const text = selected ? `${D.pieces[selected].name}: ${D.pieces[selected].say}` : apart ? "Desfăcut" : run.mode === "drive" ? "Tracțiune 0–100 km/h" : run.mode === "regen" ? "Frânare recuperativă" : run.mode === "charge" ? `Încărcare ${ro(CHARGER.power)} kW` : "Asamblat, oprit";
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
  for (const id of on ? D.stagger : [...D.stagger].reverse()) {
    if (!piece[id]) continue;
    if (piece[id].target === goal && !piece[id].pending) continue;
    if (piece[id].target === goal) piece[id].pending = null;
    else piece[id].pending = { value: goal, at: clock + (still.matches ? 0 : index++ * SPRING.stagger) };
  }
  if (on) setMode("idle");
  describe();
  kick();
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

function setMode(mode) {
  if (run.mode === mode && !run.done) return;
  run.mode = mode;
  run.t = 0;
  run.done = false;
  modeButtons.forEach((button) => (button.dataset.mode === mode ? button.setAttribute("data-on", "") : button.removeAttribute("data-on")));
  describe();
  kick();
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

// arc critic amortizat (fără depășire), pentru intensitatea semnelor de curgere
function ease(state, target, dt, seconds, calm) {
  if (calm) {
    state.x = target;
    state.v = 0;
    return false;
  }
  const w = 1 / seconds;
  for (let index = 0; index < 4; index++) {
    const h = dt / 4;
    state.v += (w * w * (target - state.x) - 2 * w * state.v) * h;
    state.x += state.v * h;
  }
  if (Math.abs(target - state.x) < 1e-4 && Math.abs(state.v) < 1e-4) {
    state.x = target;
    state.v = 0;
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
  const next = nodes.map((_, index) => index).sort((a, b) => nodes[a].key + nodes[a].lift * piece[nodes[a].ride].x - (nodes[b].key + nodes[b].lift * piece[nodes[b].ride].x));
  if (next.some((index, at) => index !== order[at])) {
    const fragment = document.createDocumentFragment();
    for (const index of next) fragment.appendChild(nodes[index].el);
    layer.appendChild(fragment);
    order = next;
  }
}

// Spițele: 5 perechi pe fața roții (planul x-z), rotite cu unghiul roții; aceeași geometrie ca în build.mjs.
const hull2 = (points) => {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper = [];
  for (const q of p.reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
};
const poly2 = (pts) => "M" + pts.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join("L") + "Z";
function spokeGeom(S, base, i) {
  const pair = Math.floor(i / 2);
  const side = i % 2 ? 1 : -1;
  const a = base + (pair / 5) * Math.PI * 2;
  const ah = a + side * 0.17;
  const am = a + side * 0.115;
  const h = [S.r0 * Math.cos(ah), S.r0 * Math.sin(ah)];
  const m = [S.r1 * Math.cos(am), S.r1 * Math.sin(am)];
  const dl = Math.hypot(m[0] - h[0], m[1] - h[1]);
  const n = [-(m[1] - h[1]) / dl, (m[0] - h[0]) / dl];
  const plane = [
    [h[0] + n[0] * 1.0, h[1] + n[1] * 1.0],
    [m[0] + n[0] * 0.75, m[1] + n[1] * 0.75],
    [m[0] - n[0] * 0.75, m[1] - n[1] * 0.75],
    [h[0] - n[0] * 1.0, h[1] - n[1] * 1.0],
  ];
  const scr = (q, d) => [S.c[0] + S.U[0] * q[0] + S.Z[0] * q[1] + S.A[0] * d, S.c[1] + S.U[1] * q[0] + S.Z[1] * q[1] + S.A[1] * d];
  const back = plane.map((q) => scr(q, 0));
  const front = plane.map((q) => scr(q, S.h));
  return { hull: poly2(hull2([...back, ...front])), front: poly2(front) };
}
function nutGeom(S, base, j) {
  const a = base + Math.PI / 5 + (j / 5) * Math.PI * 2;
  const q = [S.nut * Math.cos(a), S.nut * Math.sin(a)];
  const at2 = (u, v) => [S.c[0] + S.U[0] * u + S.Z[0] * v + S.A[0] * S.hubH, S.c[1] + S.U[1] * u + S.Z[1] * v + S.A[1] * S.hubH];
  const ring = Array.from({ length: 14 }, (_, t) => at2(q[0] + S.nutR * Math.cos((t / 14) * Math.PI * 2), q[1] + S.nutR * Math.sin((t / 14) * Math.PI * 2)));
  return { ring: poly2(ring), dot: at2(q[0], q[1]) };
}
let drawnWheel = null;
function drawWheels() {
  if (drawnWheel === wheel) return;
  drawnWheel = wheel;
  D.spin.forEach((S, w) => {
    const base = S.flip - wheel;
    spokes[w].forEach((el, i) => {
      const g = spokeGeom(S, base, i);
      el.fill.setAttribute("d", g.hull);
      el.shade.setAttribute("d", g.hull);
      el.top.setAttribute("d", g.front);
      el.edge.setAttribute("d", g.hull + g.front);
    });
    nuts[w].rings.forEach((ring, j) => {
      const g = nutGeom(S, base, j);
      ring.setAttribute("d", g.ring);
      nuts[w].dots[j].setAttribute("cx", g.dot[0].toFixed(2));
      nuts[w].dots[j].setAttribute("cy", g.dot[1].toFixed(2));
    });
  });
}

// Viteza și puterea, din model, la momentul t al regimului.
function stateOf() {
  if (run.mode === "drive") {
    const v = at(LAUNCH.rows, run.t);
    return { v, p: traction(v).pAxle, sign: 1 };
  }
  if (run.mode === "regen") {
    const v = at(BRAKING.rows, run.t);
    return { v, p: v > 0 ? regen(v).pAxle : 0, sign: -1 };
  }
  return { v: 0, p: 0, sign: 0 };
}

const CHARGE_SECONDS = 6; // 5,31 h în 6 s
function advance(dt, calm) {
  if (run.mode === "idle") return false;
  if (calm) {
    run.t = run.mode === "drive" ? LAUNCH.t100 : run.mode === "regen" ? BRAKING.t0 : CHARGE_SECONDS;
    run.done = true;
    return false;
  }
  const end = run.mode === "drive" ? LAUNCH.t100 : run.mode === "regen" ? BRAKING.t0 : CHARGE_SECONDS;
  run.t = Math.min(end, run.t + dt);
  if (run.t >= end) run.done = true;
  return !run.done;
}

function steerFlows(dt, calm) {
  const st = stateOf();
  const kw = st.p / 1000;
  const charging = run.mode === "charge" && !run.done;
  const on = { bat: kw > 1, bus: kw > 1, aux: run.mode === "drive" || run.mode === "regen", ac: charging };
  // viteza liniuțelor crește cu puterea (px/s), semnul dă sensul
  const speed = { bat: st.sign * (8 + kw * 0.09), bus: st.sign * (8 + kw * 0.09), aux: 7, ac: 12 };
  let busy = false;
  for (const g of Object.keys(flows)) {
    const F = flows[g];
    if (ease(F.a, on[g] ? 1 : 0, dt, on[g] ? 0.25 : 0.45, calm)) busy = true;
    if (F.a.x > 0.001 && !calm) {
      F.f += speed[g] * dt;
      busy = true;
    }
    stage.style.setProperty(`--f-${g}`, F.f.toFixed(2));
    stage.style.setProperty(`--a-${g}`, F.a.x.toFixed(3));
  }
  if (!calm && st.v > 0) wheel += (st.v / 0.35) * (dt / D.slow);
  return busy;
}

// Turul: tracțiune, frânare, încărcare, apoi desfacerea și subansamblurile pe rând.
const TOUR_STEP = 1.6;
function tourAt(time) {
  const drive = [0.8, 0.8 + LAUNCH.t100 + 1.6];
  const regenAt = [drive[1], drive[1] + BRAKING.t0 + 1.6];
  const chargeAt = [regenAt[1], regenAt[1] + CHARGE_SECONDS + 1.8];
  const apartFrom = chargeAt[1] + 0.6;
  const listFrom = apartFrom + 1.6;
  const listTo = listFrom + D.order.length * TOUR_STEP;
  const closeAt = listTo + 0.6;
  const loop = closeAt + 2.6;
  const t = time % loop;
  if (t < drive[0]) return { apart: false, part: null, mode: "idle" };
  if (t < drive[1]) return { apart: false, part: null, mode: "drive" };
  if (t < regenAt[1]) return { apart: false, part: null, mode: "regen" };
  if (t < chargeAt[1]) return { apart: false, part: null, mode: "charge" };
  if (t < apartFrom) return { apart: false, part: null, mode: "idle" };
  if (t < listFrom) return { apart: true, part: null, mode: "idle" };
  if (t < listTo) return { apart: true, part: D.order[Math.floor((t - listFrom) / TOUR_STEP)], mode: "idle" };
  if (t < closeAt) return { apart: true, part: null, mode: "idle" };
  return { apart: false, part: null, mode: "idle" };
}

function quietTour() {
  touring = false;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (inside) return quietTour();
    touring = !still.matches;
    tourClock = 0;
    kick();
  }, 3600);
}

function moving() {
  return IDS.some((id) => Math.abs(piece[id].x - piece[id].target) > 0.002 || piece[id].pending);
}

function idleText() {
  if (selected) return D.pieces[selected].say;
  if (moving()) return apart ? SAY.opening : SAY.closing;
  if (apart) return SAY.apart;
  if (run.mode === "drive") return run.done ? SAY.top : SAY.launch(run.t, at(LAUNCH.rows, run.t));
  if (run.mode === "regen") return run.done ? SAY.stop : SAY.regen(at(BRAKING.rows, run.t));
  if (run.mode === "charge") return run.done ? SAY.charged : SAY.charge((run.t / CHARGE_SECONDS) * CHARGER.hours);
  return SAY.rest;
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
    if (step.mode !== run.mode) setMode(step.mode);
  }
  let busy = false;
  for (const id of IDS) if (steerSpring(piece[id], dt, calm)) busy = true;
  if (advance(dt, calm)) busy = true;
  if (steerFlows(dt, calm)) busy = true;
  place();
  drawWheels();
  say(idleText());
  if (!busy && !selected) announce(idleText());
  frame = visible && (busy || touring) ? requestAnimationFrame(tick) : 0;
}

function kick() {
  if (!frame && visible) {
    last = 0;
    frame = requestAnimationFrame(tick);
  }
}

new IntersectionObserver(
  (entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) kick();
  },
  { rootMargin: "120px 0px" },
).observe(stage);

function pieceAt(event) {
  const hit = document.elementFromPoint(event.clientX, event.clientY);
  const item = hit && hit.closest ? hit.closest(".it") : null;
  return item ? item.dataset.piece : null;
}

stage.addEventListener("pointermove", (event) => {
  if (event.pointerType === "touch") return;
  inside = true;
  clearTimeout(leaveTimer);
  quietTour();
  setApart(true);
  select(pieceAt(event));
  kick();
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
  quietTour();
  const id = pieceAt(event);
  if (!id || !HIGHLIGHT.has(id) || !apart) {
    select(null);
    setApart(!apart);
  } else select(id === selected ? null : id);
  kick();
});

partButtons.forEach((button) => {
  const show = () => {
    quietTour();
    clearTimeout(leaveTimer);
    setApart(true);
    select(button.dataset.part);
    kick();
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

function startMode(mode) {
  quietTour();
  select(null);
  setApart(false);
  run.mode = "";
  setMode(mode);
}
modeButtons.forEach((button) => button.addEventListener("click", () => startMode(button.dataset.mode)));

stage.addEventListener("keydown", (event) => {
  const index = selected ? D.order.indexOf(selected) : -1;
  let next = null;
  const key = event.key.toLowerCase();
  if (event.key === "ArrowRight") next = Math.min(D.order.length - 1, index + 1);
  else if (event.key === "ArrowLeft") next = Math.max(0, index - 1);
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = D.order.length - 1;
  else if (key === "t" || key === "r" || key === "c") {
    event.preventDefault();
    startMode(key === "t" ? "drive" : key === "r" ? "regen" : "charge");
    return;
  } else if (event.key === "Escape") {
    event.preventDefault();
    quietTour();
    select(null);
    setApart(false);
    setMode("idle");
    kick();
    return;
  } else if (event.key === " " || event.key === "Enter") {
    event.preventDefault();
    quietTour();
    setApart(!apart);
    if (!apart) select(null);
    kick();
    return;
  }
  if (next === null) return;
  event.preventDefault();
  quietTour();
  setApart(true);
  select(D.order[next]);
  kick();
});

stage.addEventListener("focus", () => announce(idleText()));

if (still.matches) touring = false;
const narrow = matchMedia("(hover: none), (max-width: 560px)");
const wording = () => hint && (hint.textContent = narrow.matches ? "Atingeți ca să-l desfaceți" : "Treceți cu mouse-ul peste șasiu ca să-l desfaceți");
wording();
narrow.addEventListener("change", wording);
place();
drawWheels();
say(idleText());
