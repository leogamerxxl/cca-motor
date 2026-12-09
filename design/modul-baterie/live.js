const D = __DATA__;
const SAYS = sayings();
const root = document.querySelector(".mb");
const stage = root.querySelector(".mb-stage");
const front = stage.querySelector(".mb-front");
const moduleGroup = front.querySelector(".mb-module");
const live = root.querySelector("[data-live]");
const readout = root.querySelector("[data-readout]");
const partButtons = [...root.querySelectorAll(".mb-part")];
const still = matchMedia("(prefers-reduced-motion: reduce)");

const nodes = [...moduleGroup.querySelectorAll(".it")].map((el) => ({
  el,
  piece: el.dataset.piece,
  ride: el.dataset.ride || el.dataset.piece,
  key: Number(el.dataset.k),
  m: el.dataset.m.split(",").map(Number),
  g: el.dataset.g ? Number(el.dataset.g) : 0,
  sub: el.dataset.sub !== undefined ? Number(el.dataset.sub) : -1,
  z: el.dataset.z ? Number(el.dataset.z) : null,
  subs: [...el.querySelectorAll("[data-g]")],
  shown: "",
}));
for (const node of nodes) node.lift = node.m[0] * D.V[0] + node.m[1] * D.V[1] + node.m[2] * D.V[2];
let order = nodes.map((_, index) => index);

const RIDE_IDS = Object.keys(D.rides);
const springs = Object.fromEntries(RIDE_IDS.map((id) => [id, { x: 0, v: 0, target: 0, pending: null }]));

let clock = 0;
let apart = false;
let selected = null;
let sub = 0;
let inside = false;
let leaveTimer = 0;
let touring = !still.matches;
let tourClock = -1;
let idleTimer = 0;
let visible = false;
let frame = 0;
let last = 0;
let lastLive = "asamblat";

function say(text) {
  if (readout.textContent !== text) readout.textContent = text;
}

function announce(text) {
  if (text === lastLive) return;
  lastLive = text;
  live.textContent = text;
}

function wordsFor() {
  if (selected === "bloc" && sub) return SAYS.group(sub);
  if (selected === "bare" && subMode === "node") return SAYS.node(sub);
  if (selected) return SAYS.pieces[selected];
  return null;
}

let subMode = "";

function describe() {
  const text = wordsFor() ?? (apart ? SAYS.apart : `Asamblat · ${SAYS.rest}`);
  if (stage.getAttribute("aria-valuetext") !== text) stage.setAttribute("aria-valuetext", text);
}

function setApart(on) {
  if (apart === on) return;
  apart = on;
  const goal = on ? 1 : 0;
  let index = 0;
  for (const id of on ? D.stagger : [...D.stagger].reverse()) {
    const state = springs[id];
    if (state.target === goal && !state.pending) continue;
    if (state.target === goal) state.pending = null;
    else state.pending = { value: goal, at: clock + (still.matches ? 0 : index++ * D.spring.stagger) };
  }
  describe();
  run();
}

function paintSelection() {
  for (const node of nodes) {
    let on = false;
    if (selected && node.piece === selected) {
      if (selected === "bloc" && sub) on = node.g === sub;
      else if (selected === "bare" && subMode === "node") on = node.sub === sub;
      else on = true;
    }
    if (on) node.el.setAttribute("data-on", "");
    else node.el.removeAttribute("data-on");
    for (const el of node.subs) {
      const lit = selected === "bloc" && sub && node.piece === "bloc" && Number(el.dataset.g) === sub;
      if (lit) el.setAttribute("data-gon", "");
      else el.removeAttribute("data-gon");
    }
  }
}

function select(id, detail = 0, mode = "") {
  if (id === "stand") id = null;
  if (selected === id && sub === detail && subMode === mode) return;
  selected = id;
  sub = detail;
  subMode = mode;
  paintSelection();
  if (id) stage.setAttribute("data-focus", "");
  else stage.removeAttribute("data-focus");
  partButtons.forEach((button) => (button.dataset.part === id ? button.setAttribute("data-on", "") : button.removeAttribute("data-on")));
  stage.setAttribute("aria-valuenow", String(id ? D.order.indexOf(id) + 1 : 0));
  describe();
}

function steer(state, dt, calm) {
  if (state.pending && clock >= state.pending.at) {
    state.target = state.pending.value;
    state.pending = null;
  }
  if (calm) {
    state.x = state.target;
    state.v = 0;
    return false;
  }
  for (let index = 0; index < D.spring.substeps; index++) {
    const h = dt / D.spring.substeps;
    state.v += ((state.target - state.x) * D.spring.stiffness - state.v * D.spring.damping) * h;
    state.x += state.v * h;
  }
  if (Math.abs(state.target - state.x) < 2e-4 && Math.abs(state.v) < 2e-4) {
    state.x = state.target;
    state.v = 0;
    return state.pending !== null;
  }
  return true;
}

function place() {
  for (const node of nodes) {
    const share = springs[node.ride].x;
    const tx = (D.EX[0] * node.m[0] + D.EY[0] * node.m[1] + D.EZ[0] * node.m[2]) * share;
    const ty = (D.EX[1] * node.m[0] + D.EY[1] * node.m[1] + D.EZ[1] * node.m[2]) * share;
    const text = share === 0 ? "" : `translate(${tx.toFixed(2)} ${ty.toFixed(2)})`;
    if (text !== node.shown) {
      node.shown = text;
      if (text) node.el.setAttribute("transform", text);
      else node.el.removeAttribute("transform");
    }
  }
  const next = nodes.map((_, index) => index).sort((a, b) => nodes[a].key + nodes[a].lift * springs[nodes[a].ride].x - (nodes[b].key + nodes[b].lift * springs[nodes[b].ride].x));
  if (next.some((index, at) => index !== order[at])) {
    const fragment = document.createDocumentFragment();
    for (const index of next) fragment.appendChild(nodes[index].el);
    moduleGroup.appendChild(fragment);
    order = next;
  }
}

// Pointer to world x on the plane z, for the group under the pointer on the cell block.
function worldX(event, z) {
  const box = front.getBoundingClientRect();
  const sx = ((event.clientX - box.left) / box.width) * D.W;
  const sy = ((event.clientY - box.top) / box.height) * D.H;
  const lift = springs.bloc.x * D.rides.bloc[2];
  const px = sx - D.origin[0] - D.EZ[0] * (z + lift);
  const py = sy - D.origin[1] - D.EZ[1] * (z + lift);
  const det = D.EX[0] * D.EY[1] - D.EX[1] * D.EY[0];
  return (px * D.EY[1] - py * D.EY[0]) / det;
}

const groupOfX = (x) => {
  const column = Math.round(x / D.colX + (D.columns - 1) / 2);
  return Math.min(10, Math.max(1, Math.floor(Math.min(D.columns - 1, Math.max(0, column)) / 2) + 1));
};

function pick(event) {
  const hit = document.elementFromPoint(event.clientX, event.clientY);
  const item = hit && hit.closest ? hit.closest(".it") : null;
  if (!item) return { id: null, detail: 0, mode: "" };
  const id = item.dataset.piece;
  if (id === "bloc") {
    if (item.dataset.g) return { id, detail: Number(item.dataset.g), mode: "group" };
    return { id, detail: groupOfX(worldX(event, Number(item.dataset.z || 86))), mode: "group" };
  }
  if (id === "bare" && item.dataset.sub !== undefined) return { id, detail: Number(item.dataset.sub), mode: "node" };
  return { id, detail: 0, mode: "" };
}

const TOUR_STEP = 1.6;
const TOUR = [
  { at: 0, apart: false, id: null },
  { at: 1.6, apart: true, id: null },
  ...Array.from({ length: 10 }, (_, i) => ({ at: 3.2 + i * 0.7, apart: true, id: "bloc", detail: i + 1, mode: "group" })),
  ...Array.from({ length: 11 }, (_, i) => ({ at: 10.2 + i * 0.6, apart: true, id: "bare", detail: i, mode: "node" })),
  ...D.order.filter((id) => id !== "bloc" && id !== "bare").map((id, i) => ({ at: 16.8 + i * TOUR_STEP, apart: true, id })),
];
const TOUR_END = TOUR[TOUR.length - 1].at + TOUR_STEP;
TOUR.push({ at: TOUR_END, apart: false, id: null });
const TOUR_LOOP = TOUR_END + 3.2;

function tourAt(time) {
  const t = ((time % TOUR_LOOP) + TOUR_LOOP) % TOUR_LOOP;
  let step = TOUR[0];
  for (const entry of TOUR) if (entry.at <= t) step = entry;
  return step;
}

function quietTour() {
  touring = false;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (inside) return quietTour();
    touring = !still.matches;
    tourClock = -0.6;
    run();
  }, 3600);
}

function idleText() {
  const words = wordsFor();
  if (words) return words;
  const moving = RIDE_IDS.some((id) => Math.abs(springs[id].x - springs[id].target) > 0.002 || springs[id].pending);
  if (moving) return apart ? SAYS.opening : SAYS.closing;
  return apart ? SAYS.apart : SAYS.rest;
}

function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  clock += dt;
  const calm = still.matches;
  if (touring) {
    tourClock += dt;
    const step = tourAt(Math.max(0, tourClock));
    setApart(step.apart);
    select(step.id ?? null, step.detail ?? 0, step.mode ?? "");
  }
  let moving = false;
  for (const id of RIDE_IDS) if (steer(springs[id], dt, calm)) moving = true;
  place();
  say(idleText());
  const settledApart = !moving && apart;
  announce(moving ? (apart ? "se desface" : "se asamblează") : settledApart ? "desfăcut" : "asamblat");
  frame = visible && (moving || touring) ? requestAnimationFrame(tick) : 0;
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

stage.addEventListener("pointermove", (event) => {
  if (event.pointerType === "touch") return;
  inside = true;
  clearTimeout(leaveTimer);
  quietTour();
  setApart(true);
  const { id, detail, mode } = pick(event);
  select(id, detail, mode);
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
  quietTour();
  const { id, detail, mode } = pick(event);
  if (!id || id === "stand") {
    select(null);
    setApart(!apart);
  } else {
    setApart(true);
    select(id, detail, mode);
  }
  run();
});

partButtons.forEach((button) => {
  const show = () => {
    quietTour();
    clearTimeout(leaveTimer);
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
    if (selected !== "bloc" && selected !== "bare") return;
    event.preventDefault();
    quietTour();
    const step = event.key === "ArrowUp" ? 1 : -1;
    if (selected === "bloc") select("bloc", Math.min(10, Math.max(1, (sub || 0) + step)), "group");
    else select("bare", Math.min(10, Math.max(0, (subMode === "node" ? sub : -1) + step)), "node");
    run();
    return;
  } else if (event.key === "Escape") {
    event.preventDefault();
    quietTour();
    select(null);
    setApart(false);
    run();
    return;
  } else if (event.key === " " || event.key === "Enter") {
    event.preventDefault();
    quietTour();
    setApart(!apart);
    if (!apart) select(null);
    run();
    return;
  }
  if (next === null) return;
  event.preventDefault();
  quietTour();
  setApart(true);
  select(D.order[next]);
  run();
});

stage.addEventListener("focus", () => announce(apart ? "desfăcut" : "asamblat"));
if (still.matches) touring = false;
const narrow = matchMedia("(hover: none), (max-width: 480px)");
const hint = root.querySelector(".mb-hint");
const wording = () => hint && (hint.textContent = narrow.matches ? "Atingeți ca să desfaceți" : "Treceți cu mouse-ul peste modul ca să-l desfaceți");
wording();
narrow.addEventListener("change", wording);
place();
say(idleText());
