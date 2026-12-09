const D = __DATA__;
const SAYS = sayings();
const root = document.querySelector(".ym");
const stage = root.querySelector(".ym-stage");
const front = stage.querySelector(".ym-front");
const motorGroup = front.querySelector(".ym-motor");
const live = root.querySelector("[data-live]");
const readout = root.querySelector("[data-readout]");
const partButtons = [...root.querySelectorAll(".ym-part")];
const still = matchMedia("(prefers-reduced-motion: reduce)");

const nodes = [...motorGroup.querySelectorAll(".it")].map((el) => ({
  el,
  piece: el.dataset.piece,
  ride: el.dataset.ride || el.dataset.piece,
  key: Number(el.dataset.k),
  m: el.dataset.m.split(",").map(Number),
  multi: el.dataset.multi !== undefined,
  parts: [...el.querySelectorAll("[data-part]")],
  subs: [...el.querySelectorAll("[data-g]")],
  shown: "",
}));
for (const node of nodes) node.lift = node.m[0] * D.V[0] + node.m[1] * D.V[1] + node.m[2] * D.V[2];
let order = nodes.map((_, index) => index);
const spline = motorGroup.querySelector("[data-spline]");
const mark = motorGroup.querySelector("[data-mark]");

const RIDE_IDS = Object.keys(D.rides);
const springs = Object.fromEntries(RIDE_IDS.map((id) => [id, { x: 0, v: 0, target: 0, pending: null }]));

// the motor: speed follows its target through a critically damped settle; torque and power
// come from the model's envelope at the speed the shaft has now
const speed = { x: 0, v: 0, target: 0 };
let regime = "peak";
let angle = 0;

let clock = 0;
let apart = false;
let selected = null;
let sub = "";
let inside = false;
let leaveTimer = 0;
let touring = !still.matches;
let tourClock = -1;
let idleTimer = 0;
let visible = false;
let frame = 0;
let last = 0;
let lastLive = "";

function say(text) {
  if (readout.textContent !== text) readout.textContent = text;
}

function announce(text) {
  if (text === lastLive) return;
  lastLive = text;
  live.textContent = text;
}

function wordsFor() {
  if (selected === "stator" && sub) return SAYS.phase(sub);
  if (selected) return SAYS.pieces[selected];
  return null;
}

function describe() {
  const words = wordsFor();
  const running = speed.target > 0 ? `${regime === "peak" ? "vârf" : "continuu"}, ${Math.round(speed.target)} rot/min` : "oprit";
  const text = words ?? (apart ? SAYS.apart : `Asamblat, ${running}`);
  if (stage.getAttribute("aria-valuetext") !== text) stage.setAttribute("aria-valuetext", text);
}

function setApart(on) {
  if (apart === on) return;
  apart = on;
  if (on) speed.target = 0;
  const goal = on ? 1 : 0;
  const ids = on ? D.stagger : [...D.stagger].reverse();
  let index = 0;
  for (const id of ids) {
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
    const on = !node.multi && selected !== null && node.piece === selected;
    if (on) node.el.setAttribute("data-on", "");
    else node.el.removeAttribute("data-on");
    for (const el of node.parts) {
      if (selected && el.dataset.part === selected && !(selected === "stator" && sub)) el.setAttribute("data-gon", "");
      else el.removeAttribute("data-gon");
    }
    for (const el of node.subs) {
      const lit = sub && el.dataset.g === sub && ((selected === "stator" && node.multi) || (selected === "borne" && !node.multi));
      if (lit) el.setAttribute("data-phon", "");
      else el.removeAttribute("data-phon");
    }
  }
}

function select(id, detail = "") {
  if (id === "stand") id = null;
  if (selected === id && sub === detail) return;
  selected = id;
  sub = detail;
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
    return state.pending !== null;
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

// critically damped settle for the speed (time constant 0.45 s)
function settleSpeed(dt, calm) {
  if (calm) {
    speed.x = speed.target;
    speed.v = 0;
    return false;
  }
  const w = 1 / 0.45;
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
    motorGroup.appendChild(fragment);
    order = next;
  }
}

// the output shaft turns slowed down: 0.45 turns a second at 10 000 rot/min. The internal spline is
// one outline in the end face's own millimetres, so turning it is one matrix per frame.
function spin(dt, calm) {
  if (calm || speed.x <= 0) return;
  angle = (angle + (speed.x / 10000) * 0.45 * Math.PI * 2 * dt) % (Math.PI * 2);
  const c = Math.cos(angle);
  const n = Math.sin(angle);
  const { u, v } = D.end;
  if (spline) {
    const m = [c * u[0] + n * v[0], c * u[1] + n * v[1], -n * u[0] + c * v[0], -n * u[1] + c * v[1], D.end.c[0], D.end.c[1]];
    spline.setAttribute("transform", `matrix(${m.map((x) => x.toFixed(4)).join(" ")})`);
  }
  if (mark) {
    const t = Math.PI / 2 + angle;
    mark.setAttribute("cx", (D.mark.c[0] + D.mark.r * (Math.cos(t) * u[0] + Math.sin(t) * v[0])).toFixed(2));
    mark.setAttribute("cy", (D.mark.c[1] + D.mark.r * (Math.cos(t) * u[1] + Math.sin(t) * v[1])).toFixed(2));
  }
}

function pick(event) {
  const hit = document.elementFromPoint(event.clientX, event.clientY);
  const part = hit && hit.closest ? hit.closest("[data-part]") : null;
  const item = hit && hit.closest ? hit.closest(".it") : null;
  if (!item) return { id: null, detail: "" };
  const id = part && item.contains(part) ? part.dataset.part : item.dataset.piece;
  const g = hit.closest("[data-g]");
  if (id === "stator" && g) return { id, detail: g.dataset.g };
  return { id, detail: "" };
}

// idle tour: run up along the peak envelope, hold, run down at the continuous rating, then take it apart
const PARTS_AT = 17;
const STEP = 1.6;
const TOUR = [];
let tourAtTime = PARTS_AT;
for (const id of D.order) {
  if (id === "stator") {
    for (const ph of ["", "U", "V", "W"]) {
      TOUR.push({ at: tourAtTime, id, sub: ph });
      tourAtTime += ph ? 0.9 : 1.1;
    }
  } else {
    TOUR.push({ at: tourAtTime, id, sub: "" });
    tourAtTime += STEP;
  }
}
const TOUR_END = tourAtTime;
const TOUR_LOOP = TOUR_END + 3.4;
function tourAt(time) {
  const t = ((time % TOUR_LOOP) + TOUR_LOOP) % TOUR_LOOP;
  const ramp = (a, b, from, to) => from + (to - from) * Math.min(1, Math.max(0, (t - a) / (b - a)));
  const state = { apart: false, id: null, sub: "", rpm: 0, regime: "peak" };
  if (t < 8.4) state.rpm = ramp(1, 7.6, 0, 10000);
  else if (t < 15.4) {
    state.regime = t < 9.6 ? "peak" : "cont";
    state.rpm = ramp(10, 15, 10000, 0);
  } else if (t < TOUR_END) {
    state.apart = t >= 15.6;
    for (const entry of TOUR) if (entry.at <= t) Object.assign(state, { id: entry.id, sub: entry.sub });
  }
  return state;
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

function moving() {
  return RIDE_IDS.some((id) => Math.abs(springs[id].x - springs[id].target) > 0.002 || springs[id].pending);
}

function idleText() {
  const words = wordsFor();
  if (words) return words;
  if (moving()) return apart ? SAYS.opening : SAYS.closing;
  if (apart) return SAYS.apart;
  if (speed.x > 1 || speed.target > 0) return SAYS.run(Math.max(0, speed.x), regime);
  return SAYS.rest;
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
    if (!step.apart) {
      if (regime !== step.regime) {
        regime = step.regime;
        describe();
      }
      speed.target = step.rpm;
    }
    select(step.id, step.sub);
  }
  let busy = false;
  for (const id of RIDE_IDS) if (steer(springs[id], dt, calm)) busy = true;
  if (settleSpeed(dt, calm)) busy = true;
  place();
  spin(dt, calm);
  say(idleText());
  announce(busy && moving() ? (apart ? "se desface" : "se asamblează") : apart ? "desfăcut" : speed.target > 0 ? "pornit" : "asamblat");
  frame = visible && (busy || touring || (speed.x > 0 && !calm)) ? requestAnimationFrame(tick) : 0;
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
  const { id, detail } = pick(event);
  select(id, detail);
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
  const { id, detail } = pick(event);
  if (!id || id === "stand") {
    select(null);
    setApart(!apart);
  } else {
    setApart(true);
    select(id, detail);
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
  else if (event.key === "ArrowUp" || event.key === "ArrowDown" || event.key === "PageUp" || event.key === "PageDown") {
    event.preventDefault();
    quietTour();
    select(null);
    setApart(false);
    const step = (event.key.startsWith("Page") || event.shiftKey ? 2000 : 500) * (event.key === "ArrowUp" || event.key === "PageUp" ? 1 : -1);
    const from = Math.round(speed.x / 500) * 500;
    speed.target = Math.min(10000, Math.max(0, from + step));
    describe();
    run();
    return;
  } else if (event.key === "c" || event.key === "C") {
    event.preventDefault();
    quietTour();
    regime = regime === "peak" ? "cont" : "peak";
    describe();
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

stage.addEventListener("focus", () => announce(apart ? "desfăcut" : speed.target > 0 ? "pornit" : "asamblat"));
if (still.matches) touring = false;
const narrow = matchMedia("(hover: none), (max-width: 480px)");
const hint = root.querySelector(".ym-hint");
const wording = () => hint && (hint.textContent = narrow.matches ? "Atingeți ca să-l desfaceți" : "Treceți cu mouse-ul ca să-l desfaceți");
wording();
narrow.addEventListener("change", wording);
place();
say(idleText());
