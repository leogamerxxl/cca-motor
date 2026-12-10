/* Prezentarea web CCA — logica de rulare (navigare, tranziții, media, note, prezentare generală).
   Fără biblioteci: CSS + Web Animations API. Funcționează din file:// și de pe un server static. */
(() => {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]rm=1/.test(location.search);
  if (RM) document.documentElement.classList.add('rm');
  const stage = document.getElementById('stage');
  const slides = [...stage.querySelectorAll('.slide')];
  const META = JSON.parse(document.getElementById('meta').textContent);
  const N = slides.length;
  let cur = -1, anims = [], t0 = null, tmr = null;

  // ---------- formatare românească (aceeași regulă ca build.mjs) ----------
  function ro(x, d) {
    const s = Math.abs(x).toFixed(d);
    let [i, f] = s.split('.');
    if (i.length >= 4) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    const neg = x < 0 && Number(s) !== 0;
    return (neg ? '−' : '') + i + (f ? ',' + f : '');
  }

  // ---------- scalarea scenei 1920 × 1080 ----------
  function fit() {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    stage.style.transform = `translate(-50%, -50%) scale(${s})`;
  }
  addEventListener('resize', fit); fit();

  // ---------- media: video de fundal, clipuri cu formule, figuri interactive ----------
  function armVideo(v, preload) {
    if (!v.dataset.armed) {
      v.dataset.armed = '1';
      v.muted = true; v.playsInline = true;
      v.addEventListener('playing', () => v.classList.add('ok'));
      v.addEventListener('error', () => { v.classList.remove('ok'); v.dataset.err = '1'; });
      v.addEventListener('ended', () => {
        const fr = v.closest('.frame'); if (fr) fr.classList.add('ended');
        // clipurile Blender scurte: nu se reiau brusc; se topesc în imaginea fixă și reîncep după o pauză
        if (v.dataset.cycle) {
          v.classList.remove('ok');
          clearTimeout(v._cyc);
          v._cyc = setTimeout(() => {
            const sl = v.closest('.slide');
            if (sl && sl.classList.contains('on') && !v.dataset.err) { try { v.currentTime = 0; } catch (e) {} const p = v.play(); if (p && p.catch) p.catch(() => {}); }
          }, 7000);
        }
      });
      v.src = v.dataset.src;
    }
    v.preload = preload ? 'auto' : 'metadata';
  }
  function playIn(sl) {
    sl.querySelectorAll('video[data-src]').forEach(v => {
      armVideo(v, true);
      if (v.dataset.err) return;
      const fr = v.closest('.frame'); if (fr) fr.classList.remove('ended');
      try { v.currentTime = 0; } catch (e) { /* încă fără metadate */ }
      const p = v.play(); if (p && p.catch) p.catch(() => {});
    });
  }
  function pauseIn(sl) { sl.querySelectorAll('video').forEach(v => { clearTimeout(v._cyc); try { v.pause(); } catch (e) {} }); }
  // figura din iframe trebuie să încapă întreagă în cadru: o micșorăm (fără derulare) dacă e mai înaltă
  function fitFrame(f) {
    const box = f.closest('.live'); const W = parseFloat(box.style.width), H = parseFloat(box.style.height);
    let s = 1;
    const apply = () => { f.style.width = (W / s) + 'px'; f.style.height = (H / s) + 'px'; f.style.transform = s < 1 ? `scale(${s})` : ''; };
    try {
      const doc = f.contentDocument, d = doc && doc.documentElement; if (!d) return;
      // pe diapozitiv rămân planșa și legenda pieselor; descrierea lungă de dedesubt (cu valori scrise în figură,
      // care pot fi mai vechi decât rezultatele) se ascunde: valorile actuale sunt pe diapozitiv
      if (!doc.getElementById('deck-fit')) {
        const st = doc.createElement('style'); st.id = 'deck-fit';
        st.textContent = '.iso-caption,.iso-keys{display:none!important}html,body{overflow:hidden!important}';
        (doc.head || d).appendChild(st);
      }
      for (let k = 0; k < 4; k++) {
        apply();
        const fg = doc.querySelector('.iso-figure') || doc.querySelector('.iso-plate');
        const w = f.contentWindow, r = fg ? fg.getBoundingClientRect() : null;
        const hh = r ? r.bottom + w.scrollY + 20 : d.scrollHeight, ww = r ? Math.max(r.right + w.scrollX + 24, d.clientWidth) : d.scrollWidth;
        const need = Math.max(hh / (H / s), ww / (W / s));
        if (need <= 1.004) break;
        s = Math.max(.6, s / need);
      }
      apply();
    } catch (e) { /* din file:// documentul poate fi inaccesibil: rămâne la scara 1 */ }
  }
  function onFrameLoad(f) { const box = f.closest('.live'); if (!f.getAttribute('src')) return; fitFrame(f); setTimeout(() => fitFrame(f), 700); box.classList.add('loaded'); }
  function manageNear(n) {
    slides.forEach((sl, i) => {
      const d = Math.abs(i - n);
      sl.querySelectorAll('video[data-src]').forEach(v => { if (d <= 1) armVideo(v, true); });
      sl.querySelectorAll('.live iframe[data-src]').forEach(f => {
        const box = f.closest('.live');
        if (d <= 1 && !f.getAttribute('src')) {
          box.classList.remove('loaded');
          f.addEventListener('load', () => onFrameLoad(f), { once: true });
          f.setAttribute('src', f.dataset.src);
          if (location.protocol === 'file:') {
            setTimeout(() => { if (!box.classList.contains('loaded') && i === cur) showHint('file'); }, 9000);
          }
        } else if (d > 2 && f.getAttribute('src')) {
          f.removeAttribute('src'); box.classList.remove('loaded');
        }
      });
    });
  }
  // clic pe clip = reluare
  stage.addEventListener('click', e => {
    const fr = e.target.closest('.frame');
    if (fr) { e.stopPropagation(); const v = fr.querySelector('video'); if (v && !v.dataset.err) { fr.classList.remove('ended'); v.currentTime = 0; v.play().catch(() => {}); } }
  }, true);
  // file de taburi (pachet / modul): schimbă figura din același cadru
  stage.querySelectorAll('.tabs').forEach(tb => tb.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; e.stopPropagation();
    tb.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    const f = document.getElementById(tb.dataset.for);
    f.dataset.src = b.dataset.src; f.closest('.live').classList.remove('loaded');
    f.addEventListener('load', () => onFrameLoad(f), { once: true });
    f.setAttribute('src', b.dataset.src);
    const cap = document.getElementById(tb.dataset.for + '-cap'); if (cap && b.dataset.cap) cap.innerHTML = b.dataset.cap;
  }));
  // când mouse-ul iese de pe o figură, tastatura revine la prezentare
  stage.querySelectorAll('.live').forEach(l => l.addEventListener('mouseleave', () => { try { window.focus(); document.activeElement && document.activeElement.blur(); } catch (e) {} }));

  // ---------- numărătoare animate ----------
  function counters(sl) {
    sl.querySelectorAll('.cnt').forEach(el => {
      const to = parseFloat(el.dataset.to), d = +el.dataset.d || 0;
      if (!isFinite(to)) return;
      if (RM) { el.textContent = ro(to, d); return; }
      const from = el.dataset.from ? parseFloat(el.dataset.from) : 0;
      const delay = parseFloat(getComputedStyle(el.closest('.r') || el).animationDelay) * 1000 || 300;
      const dur = 1500, st = performance.now() + delay;
      el.textContent = ro(from, d);
      const step = now => {
        if (cur < 0 || slides[cur] !== sl) { el.textContent = ro(to, d); return; }
        const k = Math.min(1, Math.max(0, (now - st) / dur)), e = 1 - Math.pow(1 - k, 4);
        el.textContent = ro(from + (to - from) * e, d);
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  // ---------- tranziții ----------
  const bars = document.getElementById('fx-bars').children, beam = document.getElementById('fx-beam'), flash = document.getElementById('fx-flash');
  let tid = 0;
  // oprește tranziția în curs (starea finală a fiecărui element este cea din CSS)
  function finishAll() {
    anims.forEach(a => { try { a.cancel(); } catch (e) {} }); anims = [];
    slides.forEach((sl, i) => { if (i !== cur) sl.classList.remove('out'); });
  }
  function A(el, kf, o) { const a = el.animate(kf, Object.assign({ fill: 'both' }, o)); anims.push(a); return a; }
  function transition(prev, next, type, dir) {
    finishAll();
    if (prev) prev.classList.add('out');
    if (!prev || RM || type === 'cut') { if (prev) prev.classList.remove('out'); return; }
    let main;
    if (type === 'shutter') {
      // obturator: benzile negre se închid, tăietură, se deschid peste noua imagine
      const D = 1350;
      [...bars].forEach(b => A(b, [{ height: '0px' }, { height: '545px', offset: .36 }, { height: '545px', offset: .5 }, { height: '0px' }], { duration: D, easing: 'cubic-bezier(.7,0,.3,1)' }));
      A(prev, [{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(1.06)', filter: 'brightness(.4)', offset: .42 }, { transform: 'scale(1.06)', filter: 'brightness(.4)' }], { duration: D * .5 });
      main = A(next, [{ opacity: 0, transform: 'scale(1.14)', filter: 'blur(14px)' }, { opacity: 0, transform: 'scale(1.14)', filter: 'blur(14px)', offset: .42 },
        { opacity: 1, transform: 'scale(1.08)', filter: 'blur(8px)', offset: .5 }, { opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' }], { duration: D + 250, easing: 'cubic-bezier(.3,.6,.2,1)' });
    } else if (type === 'iris') {
      const D = 1300;
      A(prev, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.93)', opacity: .25 }], { duration: D, easing: 'cubic-bezier(.5,0,.2,1)' });
      A(flash, [{ opacity: 0 }, { opacity: 1, offset: .35 }, { opacity: 0 }], { duration: D });
      main = A(next, [{ clipPath: 'circle(0% at 50% 55%)', filter: 'brightness(1.8)' }, { clipPath: 'circle(18% at 50% 55%)', filter: 'brightness(1.5)', offset: .3 }, { clipPath: 'circle(120% at 50% 55%)', filter: 'brightness(1)' }], { duration: D, easing: 'cubic-bezier(.6,0,.2,1)' });
    } else if (type === 'wipe') {
      // ștergere cu un fascicul de lumină, cu neclaritate de mișcare
      const D = 1050, L = dir > 0;
      A(prev, [{ transform: 'translateX(0)', filter: 'blur(0px) brightness(1)' }, { transform: `translateX(${L ? -7 : 7}%)`, filter: 'blur(6px) brightness(.45)' }], { duration: D, easing: 'cubic-bezier(.7,0,.2,1)' });
      main = A(next, [{ clipPath: L ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)', transform: `translateX(${L ? 4 : -4}%)` }, { clipPath: 'inset(0 0 0 0%)', transform: 'translateX(0)' }], { duration: D, easing: 'cubic-bezier(.7,0,.2,1)' });
      A(beam, L ? [{ opacity: 1, transform: 'translateX(2050px) skewX(-12deg)' }, { opacity: 1, transform: 'translateX(-260px) skewX(-12deg)', offset: .96 }, { opacity: 0, transform: 'translateX(-300px) skewX(-12deg)' }]
        : [{ opacity: 1, transform: 'translateX(-260px) skewX(12deg)' }, { opacity: 1, transform: 'translateX(2050px) skewX(12deg)', offset: .96 }, { opacity: 0, transform: 'translateX(2080px) skewX(12deg)' }], { duration: D, easing: 'cubic-bezier(.7,0,.2,1)' });
    } else {
      const D = 900;
      A(prev, [{ opacity: 1 }, { opacity: 0 }], { duration: D, easing: 'ease-in' });
      main = A(next, [{ opacity: 0, transform: 'scale(1.035)', filter: 'blur(10px)' }, { opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' }], { duration: D, easing: 'cubic-bezier(.2,.7,.1,1)' });
    }
    const my = ++tid;
    main.onfinish = () => { if (my !== tid) return; finishAll(); };
  }

  // ---------- navigare ----------
  function go(n, how) {
    n = Math.max(0, Math.min(N - 1, n | 0));
    if (n === cur) return;
    const prev = cur >= 0 ? slides[cur] : null, next = slides[n], dir = n > cur ? 1 : -1;
    if (prev) { prev.classList.remove('on'); pauseIn(prev); }
    // reface animațiile CSS de intrare ale noului diapozitiv
    next.classList.remove('on'); void next.offsetWidth; next.classList.add('on');
    let type = (dir > 0 ? next.dataset.tr : (prev && prev.dataset.trb)) || 'fade';
    if (how === 'jump' && Math.abs(n - cur) > 1) type = 'fade';
    if (cur < 0) type = 'cut';
    transition(prev, next, type, dir);
    cur = n;
    playIn(next); counters(next); manageNear(n);
    if (location.hash !== '#/' + (n + 1)) history.replaceState(null, '', '#/' + (n + 1));
    updateUI();
    if (t0 === null && n > 0) startTimer();
  }
  const next = () => go(cur + 1), prev = () => go(cur - 1);

  // ---------- bara de progres pe cele 8 secțiuni ----------
  const prog = document.getElementById('prog');
  META.sectiuni.forEach((s, k) => {
    const d = document.createElement('div'); d.className = 'sg' + (k === META.sectiuni.length - 1 ? ' end' : ''); d.style.flex = String(s.n);
    d.innerHTML = `<i></i><b>${String(s.nr).padStart(2, '0')} · ${s.titlu}</b>`;
    d.addEventListener('click', e => { e.stopPropagation(); go(s.start, 'jump'); });
    prog.appendChild(d);
  });
  const cnt2 = document.createElement('div'); cnt2.className = 'cnt2'; prog.appendChild(cnt2);
  function updateUI() {
    const m = META.slides[cur];
    [...prog.querySelectorAll('.sg')].forEach((d, k) => {
      const s = META.sectiuni[k];
      d.classList.toggle('done', cur >= s.start + s.n);
      d.classList.toggle('cur', m.sec === s.nr);
      d.querySelector('i').style.width = m.sec === s.nr ? ((cur - s.start + 1) / s.n * 100) + '%' : (cur >= s.start + s.n ? '100%' : '0');
    });
    cnt2.textContent = `${cur + 1} / ${N}`;
    renderNotes();
    if (ov.classList.contains('on')) renderOv();
  }

  // ---------- notele prezentatorului (N) ----------
  const notes = document.getElementById('notes');
  function fmtT(ms) { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  function startTimer() { t0 = Date.now(); tmr = setInterval(() => { const e = notes.querySelector('.tm'); if (e) e.textContent = fmtT(Date.now() - t0); }, 1000); }
  function renderNotes() {
    const m = META.slides[cur], nx = META.slides[cur + 1];
    notes.innerHTML = `<div class="h"><span>${cur + 1} / ${N} · ${String(m.sec).padStart(2, '0')} ${META.sectiuni[m.sec - 1].titlu} · ${m.titlu}</span><span>timp <span class="tm">${t0 ? fmtT(Date.now() - t0) : '0:00'}</span></span></div>`
      + `<div>${m.note}</div>` + (nx ? `<div class="nx">Următorul: ${nx.titlu}</div>` : '');
  }

  // ---------- prezentarea generală (O) ----------
  const ov = document.getElementById('ov');
  function renderOv() {
    let h = '';
    META.sectiuni.forEach(s => {
      h += `<h4>${String(s.nr).padStart(2, '0')} · ${s.titlu}</h4><div class="g">`;
      for (let i = s.start; i < s.start + s.n; i++) {
        const m = META.slides[i];
        h += `<div class="c${i === cur ? ' cur' : ''}" data-i="${i}" style="${m.thumb ? `background-image:url('${m.thumb}')` : ''}"><em>${i + 1}</em><span>${m.titlu}</span></div>`;
      }
      h += '</div>';
    });
    ov.innerHTML = h;
  }
  ov.addEventListener('click', e => { const c = e.target.closest('.c'); if (c) { ov.classList.remove('on'); go(+c.dataset.i, 'jump'); } });

  // ---------- mesaj pentru figurile care nu se încarcă din file:// ----------
  const hint = document.getElementById('hint');
  function showHint(kind) {
    if (kind === 'file') hint.innerHTML = 'Figura interactivă nu s-a încărcat din <code>file://</code>. Porniți un server local din rădăcina proiectului: <code>python3 -m http.server 8000</code>, apoi deschideți <code>http://localhost:8000/prezentare/web/</code>. (Vezi prezentare/web/README.md.)';
    hint.classList.add('on'); setTimeout(() => hint.classList.remove('on'), 12000);
  }

  // ---------- tastatură, clic, hash ----------
  addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key;
    if (ov.classList.contains('on') && k !== 'o' && k !== 'O' && k !== 'Escape') return;
    if (['ArrowRight', 'PageDown', ' ', 'Enter', 'ArrowDown'].includes(k)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'PageUp', 'Backspace', 'ArrowUp'].includes(k)) { e.preventDefault(); prev(); }
    else if (k === 'Home') go(0, 'jump');
    else if (k === 'End') go(N - 1, 'jump');
    else if (k === 'n' || k === 'N') notes.classList.toggle('on');
    else if (k === 'o' || k === 'O') { ov.classList.toggle('on'); if (ov.classList.contains('on')) renderOv(); }
    else if (k === 'f' || k === 'F') { if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); else document.exitFullscreen(); }
    else if (k === 'Escape') { ov.classList.remove('on'); notes.classList.remove('on'); }
  });
  stage.addEventListener('click', e => {
    if (e.target.closest('a, button, iframe, .live, .frame, .tabs, video')) return;
    const r = stage.getBoundingClientRect();
    if (e.clientX - r.left < r.width * .12) prev(); else next();
  });
  addEventListener('hashchange', () => { const m = location.hash.match(/^#\/(\d+)/); if (m) go(+m[1] - 1, 'jump'); });

  // API mic pentru verificări automate (Playwright) și pentru consola browserului
  window.deck = { go, next, prev, get cur() { return cur; }, N, finish: finishAll, meta: META };

  const m0 = location.hash.match(/^#\/(\d+)/);
  go(m0 ? +m0[1] - 1 : 0);
})();
