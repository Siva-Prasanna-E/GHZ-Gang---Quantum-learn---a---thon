/* QuantumXplore — narrated, fully animated walkthrough ("video mode").
   An animated cursor drives the real app while captions + voiceover explain every feature.
   Voice: pre-generated WAV files in media/voice/<id>.wav (tools/make-voice.ps1), falling back
   to the browser's speech synthesis, then to silent timed captions.
   Optional: records the tab to a .webm video file (getDisplayMedia + MediaRecorder). */
(function (QF) {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const HDR = 'OPENQASM 3.0;\ninclude "stdgates.inc";\n';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---------------- narration script (one scene per line; tools/make-voice.ps1 parses these lines) ----------------
  const SCRIPT = [];
  const S = (id, chap, say) => SCRIPT.push({ id, chap, say });
  S('01-intro', 'Welcome', "Welcome to QuantumXplore, a zero-to-circuit quantum lab. In the next few minutes we will build our first quantum circuits, see exactly what they do, and tour every tool in the app. No physics background is needed.");
  S('02-layout', 'The Composer', "This is the Composer. On the left are the gates you can use. In the middle is the circuit canvas, where each line is one qubit. On the right, the same circuit is written as code. And at the bottom, three live views show what the qubits are doing.");
  S('03-start', 'The Composer', "Let's start from an empty circuit with two qubits. Every qubit begins in the state zero, drawn as an arrow pointing to the top of its Bloch sphere.");
  S('04-hadamard', 'Superposition', "Drag a Hadamard gate, H, onto the first qubit. Watch the arrow swing down to the equator. The qubit is now in superposition, an equal mix of zero and one, so the probability bars split fifty fifty.");
  S('05-statevector', 'The maths', "The statevector panel shows the exact maths behind the picture: two amplitudes of zero point seven zero seven. Square them, and you get the fifty percent probabilities.");
  S('06-cnot', 'Entanglement', "Now drag a CNOT gate onto the first qubit. It links the two qubits together. Both Bloch arrows shrink to the centre and glow pink. The qubits are now entangled, and the entanglement meter confirms it.");
  S('07-edit', 'Edit a gate', "Click any gate to edit it, just like in IBM Quantum Composer. Here you choose which qubit is the control and which is the target, swap their roles, or add more controls to build a Toffoli gate.");
  S('08-flip', 'Edit a gate', "Let's flip the control and the target with one click, and then flip them back.");
  S('09-registers', 'Registers', "The register buttons add or remove whole quantum and classical registers. The Registers dialog lets you rename and resize every register.");
  S('10-step', 'Step by step', "To understand a circuit, step through it. Press the first button to go back to the start. Then each click of play executes exactly one step, and every view updates with it.");
  S('11-code', 'Circuit as code', "The circuit is also written as Open QASM 3 code, the standard language used by IBM. Edit the code and the circuit redraws, or switch to the Qiskit tab to copy ready-to-run Python.");
  S('12-shots', 'Measurement', "Real quantum computers are measured many times. Press measure all, open the shots tab, and run one thousand shots. Only zero zero and one one ever appear. The two qubits always agree.");
  S('13-examples', 'Examples', "The examples library has famous circuits ready to explore, from teleportation and Grover's search to adders and multipliers for electronics students.");
  S('14-theme', 'Light and dark', "Prefer a brighter screen? The sun and moon button switches between light and dark mode at any time.");
  S('15-decompose', 'Decompose', "The Decompose tab shows what real hardware actually runs. IBM chips only understand a few native gates. Here a Toffoli gate is compiled, stage by stage, into six CNOTs and single-qubit rotations, and the result is checked to be exactly the same matrix.");
  S('16-euler', 'Decompose', "For a single qubit, any gate can be split into three rotations. The lab finds these angles and plays the native pulse sequence on a Bloch sphere.");
  S('17-synth', 'State to circuit', "State to Circuit works backwards. Describe the state you want, here the W state, and QuantumXplore designs a circuit that builds it automatically.");
  S('18-noise', 'Noise Lab', "Real qubits are noisy. In the Noise Lab, pick a circuit and move a slider for each type of noise. Watch the fidelity drop, the bars leak into wrong answers, and the chart reveal which noise hurts your circuit the most.");
  S('19-ece', 'Learn: electronics', "The Learn tab is a small academy with a track for every department. Electronics students build adders, subtractors and multipliers from reversible gates, and check them against the truth table.");
  S('20-cse', 'Learn: computer science', "Computer science students run the B B 84 key exchange and catch an eavesdropper, because spying on qubits always leaves errors behind.");
  S('21-ml', 'Learn: machine learning', "Data science students train a quantum neuron with real gradient descent, and watch it learn to classify the data.");
  S('22-mech', 'Learn: mechanical', "Mechanical engineers explore the dilution refrigerator that keeps qubits at ten millikelvin, and see why heat destroys quantum states.");
  S('23-quiz', 'Learn: quizzes and links', "Every track ends with a quick quiz, and links to the official Qiskit and IBM Quantum documentation, so you always know where to learn more.");
  S('24-missions', 'Missions', "Finally, Missions turn learning into a game. Pick a challenge, build the target state in the Composer, and earn stars when your circuit matches.");
  S('25-outro', 'Thank you', "That's QuantumXplore. Build circuits, see the maths, understand real hardware, and learn across every department. Press the walkthrough button any time to watch this again. Happy exploring!");

  // ---------------- state ----------------
  const W = { on: false, i: 0, token: 0, paused: false, audio: null, saved: null, theme: null, rec: null, chunks: [], cursor: null };

  // ---------------- cursor & UI helpers ----------------
  class Abort extends Error {}
  function alive(tok) { if (tok !== W.token || !W.on) throw new Abort(); }
  async function wait(ms, tok) { const end = Date.now() + ms; while (Date.now() < end) { alive(tok); await sleep(Math.min(60, end - Date.now())); while (W.paused) { alive(tok); await sleep(80); } } }
  function center(el) { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function moveCursor(x, y, ms = 900) { W.cursor.style.transitionDuration = ms + 'ms'; W.cursor.style.transform = `translate(${x}px, ${y}px)`; }
  async function reveal(el, tok) {
    const r = el.getBoundingClientRect();
    if (r.top < 90 || r.bottom > innerHeight - 220) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); await wait(650, tok); }
  }
  async function point(sel, tok, ms = 900) { const el = typeof sel === 'string' ? $(sel) : sel; if (!el) return null; await reveal(el, tok); const c = center(el); moveCursor(c.x, c.y, ms); await wait(ms + 80, tok); return el; }
  async function click(sel, tok) {
    const el = await point(sel, tok); if (!el) return;
    W.cursor.classList.remove('click'); void W.cursor.offsetWidth; W.cursor.classList.add('click');
    await wait(160, tok); el.click(); await wait(350, tok);
  }
  function spot(sel) { $$('.spot').forEach((e) => e.classList.remove('spot')); const el = sel && (typeof sel === 'string' ? $(sel) : sel); if (el) el.classList.add('spot'); }
  async function look(sel, tok, ms = 1200) { spot(sel); await point(sel, tok, 800); await wait(ms, tok); }
  function paletteEl(g, nc) {
    return $$('#palette .pitem').find((el) => { const it = QF.PALETTE[el.dataset.s].items[el.dataset.i]; return it.g === g && (it.nc || 0) === nc; });
  }
  async function dragGate(g, nc, row, col, tok) {
    if (QF.S.sel !== null) { QF.S.sel = null; QF.render(); await wait(200, tok); }
    const src = paletteEl(g, nc); if (!src) return;
    const it = QF.PALETTE[src.dataset.s].items[src.dataset.i];
    await point(src, tok, 800);
    const svg = $('#composer svg'); await reveal(svg, tok);
    const r = svg.getBoundingClientRect(), d = svg.dataset;
    const tx = r.left + +d.labelw + col * +d.cellw + +d.cellw / 2, ty = r.top + +d.top + row * +d.rowh + +d.rowh / 2;
    const ghost = $('#ghost'), s0 = center(src);
    ghost.className = 'ghost pitem fam-' + (it.g === 'x' && it.nc ? 'cnot' : QF.GATES[it.g].fam); ghost.textContent = src.textContent || '';
    ghost.hidden = false; ghost.style.transition = 'left .9s cubic-bezier(.22,.8,.24,1), top .9s cubic-bezier(.22,.8,.24,1)';
    ghost.style.left = s0.x + 'px'; ghost.style.top = s0.y + 'px';
    await wait(60, tok); ghost.style.left = tx + 'px'; ghost.style.top = ty + 'px'; moveCursor(tx, ty, 900);
    await wait(980, tok); ghost.hidden = true; ghost.style.transition = '';
    QF.dropNew(it, row, col); QF.S.sel = null; QF.render(); await wait(300, tok);
  }
  async function slide(sel, to, ms, tok) {
    const el = $(sel); if (!el) return; await point(el, tok, 700);
    const from = +el.value, n = Math.max(8, Math.round(ms / 60)), r = el.getBoundingClientRect(), lo = +el.min, hi = +el.max;
    for (let k = 1; k <= n; k++) {
      const v = from + ((to - from) * k) / n; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true }));
      moveCursor(r.left + ((v - lo) / (hi - lo)) * r.width, r.top + r.height / 2, 60); await wait(60, tok);
    }
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const loadQasm = (body) => QF.loadCircuit(QF.fromQasm(HDR + body));
  const setSel = (sel, v) => { const el = $(sel); if (el) { el.value = v; el.dispatchEvent(new Event('change')); } };
  async function mode(m, tok) { await click(`.modes [data-mode="${m}"]`, tok); await wait(500, tok); }

  // ---------------- scene actions (run alongside the narration) ----------------
  const ACT = {
    '01-intro': async (t) => { await titleCard(true); await wait(9500, t); await titleCard(false); },
    '02-layout': async (t) => { await look('#palette', t, 2200); await look('#composer', t, 2600); await look('.right', t, 2600); await look('.views', t, 2600); spot(null); },
    '03-start': async (t) => { loadQasm('qubit[2] q;\nbit[2] c;'); $('#circName').value = 'My first circuit'; await wait(600, t); await look('#blochGrid', t, 2500); spot(null); },
    '04-hadamard': async (t) => { await dragGate('h', 0, 0, 0, t); await look('#blochGrid', t, 3800); await look('#probIdeal', t, 3500); spot(null); },
    '05-statevector': async (t) => { await look('#dirac', t, 3000); await look('#svTable', t, 3000); spot(null); },
    '06-cnot': async (t) => { await dragGate('x', 1, 0, 1, t); await look('#blochGrid', t, 4000); await look('#entMeter', t, 3000); spot(null); },
    '07-edit': async (t) => {
      const op = QF.S.c.ops.find((o) => o.controls.length); const g = op && $(`#composer .op[data-id="${op.id}"] .oplus`);
      if (g) { await point(g, t); W.cursor.classList.remove('click'); void W.cursor.offsetWidth; W.cursor.classList.add('click'); }
      QF.S.sel = op ? op.id : null; QF.render(); await wait(500, t); await look('#editPanel', t, 5000); spot(null);
    },
    '08-flip': async (t) => { await click('#eFlip', t); await wait(1500, t); await click('#eFlip', t); await wait(1200, t); await click('#eClose', t); },
    '09-registers': async (t) => {
      await click('#qPlus', t); await wait(1600, t); await click('#qMinus', t); await wait(1000, t);
      await click('#btnRegs', t); await wait(3000, t); $('#modal').hidden = true; await wait(400, t);
    },
    '10-step': async (t) => { await click('#stFirst', t); await wait(1200, t); await click('#stNext', t); await wait(2000, t); await click('#stNext', t); await wait(2000, t); spot(null); },
    '11-code': async (t) => { await look('#code', t, 2500); await click('#codeTabs [data-code=qiskit]', t); await wait(2600, t); await click('#codeTabs [data-code=qasm]', t); spot(null); },
    '12-shots': async (t) => { await click('#measureAll', t); await wait(800, t); await click('#probTabs [data-p=shots]', t); await click('#runShots', t); await look('#shotOut', t, 3500); spot(null); },
    '13-examples': async (t) => { await click('#btnExamples', t); await wait(5500, t); $('#modal').hidden = true; await click('#probTabs [data-p=ideal]', t); },
    '14-theme': async (t) => { await click('#btnTheme', t); await wait(2600, t); await click('#btnTheme', t); await wait(800, t); },
    '15-decompose': async (t) => {
      setSel('#labGate', 'ccx'); $('#labSrc [data-src=gate]').click(); await mode('decompose', t);
      await look('.lab-sum', t, 3500); const st = $$('.stage')[1]; if (st) await look(st, t, 3500);
      const st5 = $$('.stage')[4]; if (st5) await look(st5, t, 3500); spot(null);
    },
    '16-euler': async (t) => { window.scrollTo({ top: 0, behavior: 'smooth' }); setSel('#labGate', 'u'); await wait(700, t); const p = $('#pathPlay'); if (p) { await click(p, t); await look('.path', t, 4500); } spot(null); },
    '17-synth': async (t) => {
      await mode('synth', t); setSel('#synN', '3'); await wait(400, t);
      const w = $$('#synPresets button').find((b) => b.textContent === 'W state'); if (w) await click(w, t);
      await look('#synOut', t, 4000); spot(null);
    },
    '18-noise': async (t) => {
      await mode('noise', t); setSel('#nlSrc', '2'); await wait(500, t);
      const p = $$('#nlPresets button').find((b) => b.textContent === 'Noisy NISQ'); if (p) await click(p, t);
      await look('#nlKpis', t, 2500); await slide('#nlSliders input[data-k="phase"]', 0.2, 2200, t); await look('#nlSweep', t, 3500); spot(null);
    },
    '19-ece': async (t) => {
      await mode('learn', t); QF.openTrack('ece'); await wait(700, t); const box = $('#arithBox'); if (box) await look(box, t, 1500);
      const b = $('#arithBox .bitbtn'); if (b) { await click(b, t); await wait(1500, t); const b2 = $('#arithBox .bitbtn'); if (b2) await click(b2, t); }
      await wait(2000, t); spot(null);
    },
    '20-cse': async (t) => { QF.openTrack('cse'); await wait(700, t); const bb = $('#bbBox'); if (bb) await look(bb, t, 1500); await click('#bbEve', t); await wait(2500, t); spot(null); },
    '21-ml': async (t) => { QF.openTrack('ml'); await wait(700, t); const q = $('#qnBox'); if (q) await look(q, t, 1000); await click('#qnTrain', t); await wait(5500, t); spot(null); },
    '22-mech': async (t) => { QF.openTrack('mech'); await wait(700, t); await look('#cryoBox', t, 1500); await slide('#crT', Math.log10(4), 3000, t); await wait(1500, t); await slide('#crT', Math.log10(0.015), 1500, t); spot(null); },
    '23-quiz': async (t) => { const q = $('.quiz'); if (q) { await look(q, t, 1500); const o = $$('.quiz .qo')[1]; if (o) await click(o, t); } await wait(1500, t); const l = $('.rlinks'); if (l) await look(l, t, 2500); spot(null); },
    '24-missions': async (t) => {
      await mode('missions', t); await wait(1200, t);
      const b = $('#missionGrid button[data-id="bell"]'); if (b) await click(b, t); await wait(1200, t);
      await dragGate('h', 0, 0, 0, t); await dragGate('x', 1, 0, 1, t); await look('#missionBar', t, 3000); spot(null);
    },
    '25-outro': async (t) => { await titleCard(true, true); await wait(14000, t); },
  };

  // ---------------- title card ----------------
  async function titleCard(show, outro) {
    let el = $('.vw-title');
    if (show) {
      if (!el) { el = document.createElement('div'); el.className = 'vw-title hide'; document.body.appendChild(el); }
      el.innerHTML = `<div><svg viewBox="0 0 40 40" class="logo"><circle cx="20" cy="20" r="15"/><ellipse cx="20" cy="20" rx="15" ry="5"/><path d="M20 20 L29 9" class="arrow"/><circle cx="29" cy="9" r="2.6" class="tip"/></svg>
        <h1>${outro ? 'Happy exploring!' : 'QuantumXplore'}</h1><p>${outro ? 'Build · Visualise · Compile · Learn' : 'A zero-to-circuit quantum lab'}</p>
        <div class="vw-chips">${['Composer', 'Bloch spheres', 'Decompose', 'Noise Lab', 'Learn', 'Missions'].map((x) => `<span class="chip">${x}</span>`).join('')}</div></div>`;
      if (W.cursor) W.cursor.style.opacity = '0';
      await sleep(30); el.classList.remove('hide');
    } else if (el) { el.classList.add('hide'); if (W.cursor) W.cursor.style.opacity = '1'; await sleep(800); el.remove(); }
  }

  // ---------------- voice ----------------
  function speak(scene, onProgress) {
    const words = scene.say.split(/\s+/).length;
    return new Promise((resolve) => {
      let done = false; const finish = () => { if (!done) { done = true; onProgress(1); resolve(); } };
      const timed = () => { // silent fallback: ~2.5 words per second
        const dur = words / 2.5 * 1000, t0 = Date.now();
        const iv = setInterval(() => { if (W.paused) return; const p = (Date.now() - t0) / dur; onProgress(Math.min(1, p)); if (p >= 1 || !W.on) { clearInterval(iv); finish(); } }, 100);
      };
      const synth = () => {
        if (!window.speechSynthesis) return timed();
        const u = new SpeechSynthesisUtterance(scene.say.replace(/QuantumXplore/g, 'Quantum Explore'));
        const v = speechSynthesis.getVoices().find((x) => /en[-_](US|GB|IN)/i.test(x.lang) && /natural|aria|jenny|zira|female/i.test(x.name)) || speechSynthesis.getVoices().find((x) => /^en/i.test(x.lang));
        if (v) u.voice = v; u.rate = 0.98;
        u.onboundary = (e) => onProgress(Math.min(1, e.charIndex / u.text.length));
        u.onend = finish; u.onerror = () => timed();
        speechSynthesis.cancel(); speechSynthesis.speak(u);
        W.audio = { pause: () => speechSynthesis.pause(), play: () => speechSynthesis.resume(), stop: () => speechSynthesis.cancel() };
      };
      const a = new Audio(`media/voice/${scene.id}.wav`); W.el = a;
      let last = 0, lastAt = Date.now(), watch = null;
      W.audio = { pause: () => a.pause(), play: () => { lastAt = Date.now(); a.play().catch(() => {}); }, stop: () => { clearInterval(watch); a.pause(); a.removeAttribute('src'); } };
      const est = words / 2.5; // seconds, used when the file length is unknown
      const dur = () => (isFinite(a.duration) && a.duration > 0 ? a.duration : est);
      a.ontimeupdate = () => { onProgress(Math.min(1, a.currentTime / dur())); if (a.currentTime > last) { last = a.currentTime; lastAt = Date.now(); } };
      a.onended = () => { clearInterval(watch); finish(); };
      a.onerror = () => { clearInterval(watch); if (!done) synth(); };
      // watchdog: if playback stalls (device / browser hiccup), finish the line with timed captions
      watch = setInterval(() => {
        if (done || !W.on) return clearInterval(watch);
        if (W.paused) { lastAt = Date.now(); return; }
        if (Date.now() - lastAt > 3000) {
          clearInterval(watch); a.pause();
          const p0 = Math.min(1, a.currentTime / dur()), rest = Math.max(300, (1 - p0) * dur() * 1000), t0 = Date.now();
          const iv = setInterval(() => { if (W.paused) return; const p = p0 + (1 - p0) * ((Date.now() - t0) / rest); onProgress(Math.min(1, p)); if (p >= 1 || !W.on) { clearInterval(iv); finish(); } }, 100);
        }
      }, 500);
      a.play().catch(() => { clearInterval(watch); if (!done) synth(); });
    });
  }

  // ---------------- caption & controls ----------------
  function buildUI() {
    W.cursor = document.createElement('div'); W.cursor.className = 'vw-cursor';
    W.cursor.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 3l15 7.5-6.4 1.6L9.8 19z" fill="#fff" stroke="#222" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.body.appendChild(W.cursor); moveCursor(innerWidth / 2, innerHeight / 2, 0);
    const cap = document.createElement('div'); cap.className = 'vw-cap hide'; cap.id = 'vwCap';
    cap.innerHTML = `<div class="vw-chap"><span id="vwChap"></span><span class="muted" id="vwNum"></span>${W.rec && !AUTOREC ? '<span class="vw-rec">● REC</span>' : ''}</div><div class="vw-txt" id="vwTxt"></div>
      <div class="vw-bar"><button id="vwPrev" title="Previous scene">⏮</button><button id="vwPause" title="Pause / resume (Space)">⏸</button><button id="vwNext" title="Next scene">⏭</button><div class="vw-prog"><i id="vwProg"></i></div><button id="vwExit" title="Exit (Esc)">✕ Exit</button></div>`;
    document.body.appendChild(cap);
    $('#vwPrev').onclick = () => jump(W.i - 1); $('#vwNext').onclick = () => jump(W.i + 1);
    $('#vwPause').onclick = togglePause; $('#vwExit').onclick = () => stop(true);
  }
  function togglePause() {
    W.paused = !W.paused; $('#vwPause').textContent = W.paused ? '▶' : '⏸';
    if (W.audio) W.paused ? W.audio.pause() : W.audio.play();
  }
  function showCaption(sc, i) {
    $('#vwChap').textContent = sc.chap; $('#vwNum').textContent = `${i + 1} / ${SCRIPT.length}`;
    $('#vwTxt').innerHTML = sc.say.split(/\s+/).map((w) => `<span class="w">${QF.esc(w)}</span> `).join('');
    $('#vwCap').classList.remove('hide');
  }
  function progress(i, p) {
    const ws = $$('#vwTxt .w'), k = Math.ceil(p * ws.length); ws.forEach((w, j) => w.classList.toggle('on', j < k));
    $('#vwProg').style.width = ((i + p) / SCRIPT.length) * 100 + '%';
  }

  // ---------------- main loop ----------------
  async function runFrom(i) {
    const tok = ++W.token; W.i = i;
    if (W.audio) W.audio.stop();
    try {
      for (; W.i < SCRIPT.length; W.i++) {
        alive(tok); const sc = SCRIPT[W.i], idx = W.i;
        showCaption(sc, idx); progress(idx, 0);
        const act = (ACT[sc.id] || (async () => {}))(tok).catch((e) => { if (!(e instanceof Abort)) console.warn(e); });
        await Promise.all([speak(sc, (p) => tok === W.token && progress(idx, p)), act]);
        alive(tok); await wait(700, tok);
      }
      stop(false);
    } catch (e) { if (!(e instanceof Abort)) { console.warn(e); stop(true); } }
  }
  function jump(i) { if (i < 0 || i >= SCRIPT.length) return; W.paused = false; $('#vwPause').textContent = '⏸'; $('.vw-title') && $('.vw-title').remove(); runFrom(i); }

  async function start(record) {
    if (W.on) return;
    $('#modal').hidden = true;
    W.saved = QF.snapshot(QF.S.c); W.theme = document.documentElement.dataset.theme; W.paused = false;
    if (record) await startRecording();
    W.on = true; document.body.classList.add('walking'); buildUI();
    if (QF.S.mission) { QF.S.mission = null; $('#missionBar').hidden = true; }
    QF.setMode('composer'); window.scrollTo(0, 0);
    runFrom(0);
  }
  function stop(aborted) {
    if (!W.on) return; W.on = false; W.token++;
    if (W.audio) W.audio.stop(); if (window.speechSynthesis) speechSynthesis.cancel();
    $$('.vw-cursor, .vw-cap, .vw-title').forEach((e) => e.remove()); spot(null); $('#ghost').hidden = true; $('#modal').hidden = true;
    document.body.classList.remove('walking');
    if (QF.S.mission) { QF.S.mission = null; $('#missionBar').hidden = true; }
    if (W.theme && document.documentElement.dataset.theme !== W.theme) QF.setTheme(W.theme);
    if (W.saved) { QF.loadCircuit(QF.restore(W.saved)); W.saved = null; }
    QF.setMode('composer');
    stopRecording(aborted);
    if (!aborted) QF.toast('Walkthrough finished. Now it\'s your turn!', 'good');
  }

  // ---------------- recording to .webm ----------------
  async function startRecording() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia || !window.MediaRecorder) { QF.toast('This browser cannot record. Use Chrome or Edge.', 'warn'); return; }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, width: { ideal: 1920 }, height: { ideal: 1080 }, displaySurface: 'browser' }, audio: true, preferCurrentTab: true, selfBrowserSurface: 'include', systemAudio: 'exclude' });
      // privacy guard: only ever record this browser tab, never a whole screen or another window
      const surface = (stream.getVideoTracks()[0].getSettings() || {}).displaySurface;
      if (surface && surface !== 'browser') {
        if (AUTOREC || !confirm('You selected a whole screen or window, so the video would include everything visible on it. Record anyway? (Cancel = play without recording)')) {
          stream.getTracks().forEach((tr) => tr.stop()); throw new Error('not a tab: ' + surface);
        }
      }
      const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
      W.chunks = []; W.rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 1.8e6, audioBitsPerSecond: 96000 });
      W.rec.ondataavailable = (e) => e.data.size && W.chunks.push(e.data);
      W.rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (!W.keepRec) return;
        const blob = new Blob(W.chunks, { type: 'video/webm' });
        if (AUTOREC) { fetch('/__upload', { method: 'PUT', body: blob }).then(() => (document.title = 'UPLOADED ' + blob.size)); return; }
        const url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url; a.download = 'QuantumXplore-walkthrough.webm'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
      };
      stream.getVideoTracks()[0].onended = () => stop(true);
      W.rec.start(1000); await sleep(800);
      if (AUTOREC) document.title = 'REC ON ' + stream.getAudioTracks().length + ' audio';
    } catch (e) { W.rec = null; if (AUTOREC) document.title = 'REC FAIL ' + e.message; QF.toast('Recording cancelled. Playing without recording.', 'warn'); }
  }
  // ?autorec=1 : unattended recording (used to render the submission video with a headless browser)
  const AUTOREC = new URLSearchParams(location.search).has('autorec');
  function stopRecording(aborted) {
    if (!W.rec) return; W.keepRec = !aborted || AUTOREC || confirm('Save the partial recording?');
    if (W.rec.state !== 'inactive') W.rec.stop(); W.rec = null;
  }

  // ---------------- chooser dialog ----------------
  function openChooser() {
    QF.openModal(`<div class="vw-start"><h2>Walkthrough</h2><p class="muted">Watch QuantumXplore explain itself, or click through at your own pace.</p>
      <div class="vw-opts"><button class="vw-opt primary" id="vwGo"><b>▶ Narrated walkthrough</b><span>About 6 minutes, fully animated with voiceover and captions. Covers every feature.</span></button>
      <button class="vw-opt" id="vwTour"><b>Click-through tour</b><span>17 short steps with a spotlight. Space / PageDown = next.</span></button></div>
      <label class="toggle"><input type="checkbox" id="vwRec" /><span></span>Also record it as a video file (.webm)</label>
      <p class="small muted">To record: tick the box, press Narrated walkthrough, choose <b>this tab</b> in the browser prompt and keep <b>"Also share tab audio"</b> on. The video downloads automatically at the end. Controls during playback: Space = pause, ← → = scenes, Esc = exit.</p></div>`);
    $('#vwGo').onclick = () => start($('#vwRec').checked);
    $('#vwTour').onclick = () => { $('#modal').hidden = true; QF.startTour(); };
  }
  document.addEventListener('keydown', (e) => {
    if (!W.on) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(true); }
    else if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); togglePause(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); jump(W.i + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); jump(W.i - 1); }
  }, true);
  document.addEventListener('DOMContentLoaded', () => {
    $('#btnDemo').onclick = openChooser;
    if (AUTOREC) setTimeout(() => start(true), 1500);
  });
  QF.startVideo = openChooser; QF.VW_SCRIPT = SCRIPT; QF.VW = W;
})(window.QF);
