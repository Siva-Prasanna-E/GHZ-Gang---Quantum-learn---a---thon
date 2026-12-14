/* QuantumXplore — Decompose Lab, State → Circuit synthesis page, Missions grid */
(function (QF) {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const { esc, PI, C } = QF;

  // ======================= DECOMPOSE LAB =======================
  const LAB_GATES = [
    { grp: '1 qubit', items: [
      ['h', 'Hadamard (H)', 1, { g: 'h' }], ['y', 'Pauli-Y', 1, { g: 'y' }], ['t', 'T gate', 1, { g: 't' }], ['x', 'Pauli-X', 1, { g: 'x' }],
      ['rx', 'RX(θ)', 1, { g: 'rx', params: [PI / 3] }], ['ry', 'RY(θ)', 1, { g: 'ry', params: [PI / 3] }],
      ['u', 'U(θ, φ, λ) — any 1-qubit gate', 1, { g: 'u', params: [1.1, 0.6, -0.4] }], ['custom', 'Custom 2×2 matrix…', 1, null]] },
    { grp: '2 qubits', items: [
      ['cx', 'CNOT (CX)', 2, { g: 'x', controls: [0], targets: [1] }], ['cz', 'CZ', 2, { g: 'z', controls: [0], targets: [1] }],
      ['cy', 'CY', 2, { g: 'y', controls: [0], targets: [1] }], ['ch', 'Controlled-H', 2, { g: 'h', controls: [0], targets: [1] }],
      ['crz', 'Controlled-RZ(θ)', 2, { g: 'rz', controls: [0], targets: [1], params: [PI / 2] }],
      ['cu', 'Controlled-U(θ, φ, λ)', 2, { g: 'u', controls: [0], targets: [1], params: [1.1, 0.6, -0.4] }],
      ['swap', 'SWAP', 2, { g: 'swap', targets: [0, 1] }]] },
    { grp: '3+ qubits', items: [
      ['ccx', 'Toffoli (CCX)', 3, { g: 'x', controls: [0, 1], targets: [2] }], ['ccz', 'CCZ', 3, { g: 'z', controls: [0, 1], targets: [2] }],
      ['cswap', 'Fredkin (CSWAP)', 3, { g: 'swap', controls: [0], targets: [1, 2] }],
      ['cch', 'Doubly-controlled H', 3, { g: 'h', controls: [0, 1], targets: [2] }],
      ['c3x', 'C³X (4-qubit Toffoli)', 4, { g: 'x', controls: [0, 1, 2], targets: [3] }]] },
  ];
  const L = { src: 'gate', gate: 'ccx', basis: 'eagle', params: null, custom: null, result: null, pathStart: 0 };
  let labBloch = null;

  function findLab(key) { for (const g of LAB_GATES) for (const it of g.items) if (it[0] === key) return it; return null; }
  function initLab() {
    $('#labGate').innerHTML = LAB_GATES.map((g) => `<optgroup label="${g.grp}">${g.items.map((it) => `<option value="${it[0]}">${esc(it[1])}</option>`).join('')}</optgroup>`).join('');
    $('#labGate').value = L.gate;
    $('#labBasis').innerHTML = Object.entries(QF.BASES).map(([k, b]) => `<option value="${k}">${esc(b.name)}</option>`).join('');
    $('#labGate').onchange = () => { L.gate = $('#labGate').value; L.params = null; drawLabParams(); runLab(); };
    $('#labBasis').onchange = () => { L.basis = $('#labBasis').value; basisInfo(); runLab(); };
    $$('#labSrc button').forEach((b) => b.onclick = () => { L.src = b.dataset.src; $$('#labSrc button').forEach((x) => x.classList.toggle('on', x === b)); $('#labGateBox').hidden = L.src !== 'gate'; $('#labCircBox').hidden = L.src !== 'circuit'; runLab(); });
    $('#labRun').onclick = runLab;
    $('#labRandom').onclick = () => {
      const t = Math.random() * PI, f = (Math.random() - 0.5) * 2 * PI, l = (Math.random() - 0.5) * 2 * PI, g = Math.random() * PI;
      const U = QF.M2.scale(QF.rot.u(t, f, l), C.expi(g));
      $$('.mat-in input').forEach((inp, k) => (inp.value = QF.fmtC(U[k >> 1][k & 1], 3).replace(/ /g, '')));
      runLab();
    };
    $$('.mat-in input').forEach((inp) => inp.onchange = runLab);
    drawLabParams(); basisInfo();
  }
  function basisInfo() {
    const b = QF.BASES[L.basis];
    const txt = { eagle: 'Rz is free (a frame change), √X is a calibrated 90° microwave pulse, CX is the entangling gate.', heron: 'IBM Heron processors (2024+) natively entangle with CZ; single-qubit gates are Rz, √X and X.', textbook: 'The Euler-angle form used in most textbooks: any rotation = Z·Y·Z.', u3: 'Every 1-qubit gate collapses into a single U(θ,φ,λ). Easiest to read.' }[L.basis];
    $('#basisInfo').innerHTML = `<div class="chips">${b.gates.map((g) => `<span class="chip">${g}</span>`).join('')}</div>${txt}`;
  }
  function drawLabParams() {
    const it = findLab(L.gate); $('#labCustom').hidden = L.gate !== 'custom';
    const box = $('#labParams'); if (!it || !it[3] || !it[3].params) { box.innerHTML = ''; return; }
    if (!L.params) L.params = it[3].params.slice();
    const names = QF.PARAM_NAMES[it[3].g] || [];
    box.innerHTML = names.map((pn, i) => `<label class="fld">${pn}<div class="prow"><input type="range" min="${-PI}" max="${PI}" step="${PI / 48}" value="${L.params[i]}" data-i="${i}" /><input class="pin" data-i="${i}" value="${QF.fmtAngle(L.params[i])}" /></div></label>`).join('');
    $$('input[type=range]', box).forEach((r) => r.oninput = () => { L.params[+r.dataset.i] = +r.value; $(`.pin[data-i="${r.dataset.i}"]`, box).value = QF.fmtAngle(+r.value); runLab(); });
    $$('.pin', box).forEach((p) => p.onchange = () => { try { L.params[+p.dataset.i] = QF.parseAngle(p.value); drawLabParams(); runLab(); } catch (e) { QF.toast(e.message, 'warn'); } });
  }
  function parseComplex(s) {
    const t = s.replace(/\s+/g, '').replace(/−/g, '-').replace(/j/g, 'i'); if (!t) throw new Error('empty');
    const m = t.match(/^([+-]?(?:\d*\.?\d+(?:e[+-]?\d+)?)?)(?:([+-])(\d*\.?\d*(?:e[+-]?\d+)?)i)?$/i);
    if (m && m[2] !== undefined) return [m[1] ? +m[1] : 0, +(m[2] + (m[3] || '1'))];
    if (/^[+-]?\d*\.?\d*i$/.test(t)) { const v = t.slice(0, -1); return [0, v === '' || v === '+' ? 1 : v === '-' ? -1 : +v]; }
    if (/^[+-]?\d*\.?\d+(e[+-]?\d+)?$/i.test(t)) return [+t, 0];
    throw new Error('Cannot read "' + s + '"');
  }
  function labInput() {
    if (L.src === 'circuit') {
      const S = QF.S, n = QF.nQ(S.c);
      return { n, ops: QF.sorted(S.c).map((o) => ({ ...o })), name: 'your circuit', labels: [...Array(n).keys()].map((q) => QF.qLabel(S.c, q)) };
    }
    const it = findLab(L.gate);
    if (L.gate === 'custom') {
      const v = $$('.mat-in input').map((i) => parseComplex(i.value));
      let U = [[v[0], v[1]], [v[2], v[3]]];
      const P = QF.M2.mul(QF.M2.dag(U), U);
      const off = C.abs(P[0][1]) + C.abs(P[1][0]) + Math.abs(P[0][0][0] - 1) + Math.abs(P[1][1][0] - 1);
      if (off > 0.02) throw new Error('That matrix is not unitary (U†U ≠ I). Quantum gates must preserve probability. Try 🎲 Random.');
      // snap to the nearest unitary (polar decomposition for 2x2): normalise columns via Gram-Schmidt
      const c0 = [U[0][0], U[1][0]], n0 = Math.hypot(C.abs(c0[0]), C.abs(c0[1])); const a = [C.scale(c0[0], 1 / n0), C.scale(c0[1], 1 / n0)];
      let c1 = [U[0][1], U[1][1]]; const d = C.add(C.mul(C.conj(a[0]), c1[0]), C.mul(C.conj(a[1]), c1[1]));
      c1 = [C.sub(c1[0], C.mul(d, a[0])), C.sub(c1[1], C.mul(d, a[1]))]; const n1 = Math.hypot(C.abs(c1[0]), C.abs(c1[1]));
      U = [[a[0], C.scale(c1[0], 1 / n1)], [a[1], C.scale(c1[1], 1 / n1)]];
      return { n: 1, ops: [{ g: 'u1', targets: [0], controls: [], m: U }], name: 'custom U', labels: ['q[0]'], oneQ: U };
    }
    const spec = it[3], n = it[2];
    const op = { g: spec.g, targets: spec.targets || [0], controls: spec.controls || [], params: spec.params ? (L.params || spec.params).slice() : [] };
    return { n, ops: [op], name: it[1], labels: [...Array(n).keys()].map((q) => `q[${q}]`), oneQ: n === 1 ? QF.gateMatrix(op) : null };
  }
  function diag(ops, n, labels, cregs) {
    const cols = QF.layoutCols(ops, n);
    return QF.circuitSVG({ n, qLabels: labels, cregs: cregs || [], ops, cols, cellW: 50, rowH: 46, labelW: 52 }).svg;
  }
  function runLab() {
    const out = $('#labOut'); let inp;
    $('#labCustomErr').textContent = '';
    try { inp = labInput(); } catch (e) { if (L.gate === 'custom') $('#labCustomErr').textContent = e.message; else out.innerHTML = `<div class="panel err">${esc(e.message)}</div>`; return; }
    if (inp.n > 5 && L.src === 'circuit') { out.innerHTML = '<div class="panel">Circuits above 5 qubits are too big to verify as a full matrix here — remove a qubit and try again.</div>'; return; }
    const res = QF.transpile(inp.n, inp.ops, L.basis); L.result = { ...res, inp };
    const cregs = L.src === 'circuit' ? QF.S.c.cregs : [];
    const U0 = QF.unitaryRows(QF.unitaryOf(inp.n, inp.ops)), U1 = QF.unitaryRows(QF.unitaryOf(inp.n, res.stages[4].ops));
    const N = 1 << inp.n, blab = [...Array(N).keys()].map((i) => QF.bitsLabel(i, inp.n));
    const first = res.stages[0].stats, last = res.stages[4].stats;
    let h = `<div class="panel lab-sum">
      <div class="lab-hero"><div><div class="muted small">high-level</div><div class="big-name">${esc(inp.name)}</div></div><div class="flow">⟶ compile ⟶</div>
      <div><div class="muted small">native for</div><div class="big-name">${esc(res.basis.name.split('—')[0])}</div><div class="chips">${res.basis.gates.map((g) => `<span class="chip">${g}</span>`).join('')}</div></div></div>
      <div class="kpis">
        <div class="kpi"><b>${last.total}</b><span>native gates</span></div>
        <div class="kpi hot"><b>${last.twoQ}</b><span>2-qubit gates (${res.basis.twoQ.toUpperCase()})</span></div>
        <div class="kpi"><b>${last.depth}</b><span>circuit depth</span></div>
        <div class="kpi ${res.verify.ok ? 'good' : 'bad'}"><b>${res.verify.ok ? '✓' : '✗'} ${res.verify.fidelity.toFixed(6)}</b><span>fidelity · same unitary up to a global phase e<sup>i·${QF.fmtNum(res.verify.phase, 3)}</sup></span></div>
      </div></div>`;
    // matrices
    h += `<div class="panel"><h3>1 · The unitary matrix <span class="muted small">— the "high-level" description</span></h3>
      <p class="muted small">Every gate or circuit is a ${N}×${N} unitary matrix. Each dot's <b>size</b> = magnitude, <b>colour</b> = phase. After compilation the matrix must be identical (up to an unobservable global phase).</p>
      <div class="mat-pair"><div><div class="cap">Original</div>${QF.matrixHTML(U0, { labels: N <= 8 ? blab : [] })}</div><div class="eq">${res.verify.ok ? '≡' : '≠'}</div><div><div class="cap">Rebuilt from native gates</div>${QF.matrixHTML(U1.map((r) => r.map((z) => C.mul(z, C.expi(-res.verify.phase)))), { labels: N <= 8 ? blab : [] })}</div></div></div>`;
    // euler math for single-qubit
    if (inp.oneQ) {
      const z = QF.zyz(inp.oneQ), f = (x) => QF.fmtAngle(QF.normAng(x));
      h += `<div class="panel"><h3>2 · Euler-angle decomposition <span class="muted small">— any 1-qubit gate = three rotations</span></h3>
        <div class="euler">U = e<sup>i·α</sup> · R<sub>z</sub>(β) · R<sub>y</sub>(γ) · R<sub>z</sub>(δ)</div>
        <div class="kpis"><div class="kpi"><b>α = ${f(z.alpha)}</b><span>global phase (unobservable)</span></div><div class="kpi"><b>β = ${f(z.beta)}</b><span>last Z-turn</span></div><div class="kpi"><b>γ = ${f(z.gamma)}</b><span>tilt (Y-turn)</span></div><div class="kpi"><b>δ = ${f(z.delta)}</b><span>first Z-turn</span></div></div>
        ${L.basis === 'eagle' || L.basis === 'heron' ? '<p class="small muted">IBM hardware has no Ry pulse, so Ry(γ) is rebuilt as √X · Rz(γ+π) · √X (two calibrated 90° X-pulses with a free Z-frame change between them).</p>' : ''}
        <div class="path"><div><canvas id="labBloch"></canvas></div><div><p class="small">Watch the qubit follow the native gate sequence on the Bloch sphere:</p>
        <div class="seg small" id="pathStart"><button data-s="0" class="${L.pathStart === 0 ? 'on' : ''}">start |0⟩</button><button data-s="1" class="${L.pathStart === 1 ? 'on' : ''}">start |+⟩</button><button data-s="2" class="${L.pathStart === 2 ? 'on' : ''}">start |+i⟩</button></div>
        <div id="pathSteps" class="path-steps"></div><button id="pathPlay" class="primary">▶ Play sequence</button></div></div></div>`;
    }
    // pipeline
    h += `<div class="panel"><h3>${inp.oneQ ? 3 : 2} · Compilation pipeline <span class="muted small">— what a transpiler does</span></h3><div class="stages">`;
    res.stages.forEach((s, i) => {
      const cnt = Object.entries(s.stats.counts).map(([k, v]) => `<span class="chip">${k} × ${v}</span>`).join('');
      h += `<div class="stage"><div class="st-h"><span class="st-n">${i + 1}</span><div><b>${esc(s.title)}</b><p class="small muted">${esc(s.desc)}</p></div>
        <div class="st-k"><span title="total gates">${s.stats.total} gates</span><span title="2-qubit gates" class="hot">${s.stats.twoQ} two-qubit</span><span title="depth">depth ${s.stats.depth}</span></div></div>
        <div class="chips">${cnt}</div><div class="st-c">${s.ops.length ? diag(s.ops, inp.n, inp.labels, cregs) : '<p class="muted small">(identity — nothing to do)</p>'}</div></div>`;
    });
    h += '</div>';
    const maxT = Math.max(...res.stages.map((s) => s.stats.total), 1);
    h += `<div class="costbars">${res.stages.map((s, i) => `<div class="cb"><div class="cbar"><i style="height:${(s.stats.total / maxT) * 100}%"></i><i class="two" style="height:${(s.stats.twoQ / maxT) * 100}%"></i></div><span>${i + 1}</span></div>`).join('')}<div class="small muted cblg"><i class="sw"></i> all gates <i class="sw two"></i> 2-qubit gates</div></div>`;
    h += `<div class="row"><button id="labToComposer" class="primary">⤴ Open native circuit in Composer</button><button id="labCopy">⧉ Copy native OpenQASM</button></div></div>`;
    out.innerHTML = h;
    $('#labToComposer').onclick = () => QF.loadOps(inp.n, res.stages[4].ops, 'Loaded the compiled (native-gate) circuit');
    $('#labCopy').onclick = () => {
      const c = QF.newCircuit(inp.n, 0); res.stages[4].ops.forEach((o) => { if (o.g !== 'measure') QF.addOp(c, o); });
      navigator.clipboard && navigator.clipboard.writeText(QF.toQasm(c)).then(() => QF.toast('Native OpenQASM copied', 'good'));
    };
    if (inp.oneQ) setupPath(res.stages[4].ops);
  }
  function setupPath(seq) {
    if (labBloch) labBloch.destroy();
    labBloch = new QF.Bloch($('#labBloch'));
    const starts = [{ x: 0, y: 0, z: 1 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }];
    const startOps = [[], [{ g: 'h', targets: [0], controls: [] }], [{ g: 'h', targets: [0], controls: [] }, { g: 's', targets: [0], controls: [] }]];
    const lbl = (o) => (o.g === 'u1' ? 'U' : QF.GATES[o.g].label) + (o.params && o.params.length ? '(' + o.params.map(QF.fmtAngle).join(', ') + ')' : '');
    const steps = $('#pathSteps');
    steps.innerHTML = `<span class="pstep on">start</span>` + seq.map((o, i) => `<span class="pstep" data-i="${i}">${esc(lbl(o))}</span>`).join('');
    labBloch.setVector(starts[L.pathStart], false);
    $$('#pathStart button').forEach((b) => b.onclick = () => { L.pathStart = +b.dataset.s; $$('#pathStart button').forEach((x) => x.classList.toggle('on', x === b)); labBloch.setVector(starts[L.pathStart], true); $$('.pstep').forEach((p, i) => p.classList.toggle('on', i === 0)); });
    let timer = null;
    $('#pathPlay').onclick = () => {
      clearInterval(timer); const st = QF.zeroState(1); startOps[L.pathStart].forEach((o) => QF.applyUnitary(st, o));
      labBloch.setVector(QF.blochVector(st, 0), false); let k = 0;
      $$('.pstep').forEach((p, i) => p.classList.toggle('on', i === 0));
      timer = setInterval(() => {
        if (k >= seq.length) { clearInterval(timer); return; }
        QF.applyUnitary(st, seq[k]); labBloch.setVector(QF.blochVector(st, 0), true); k++;
        $$('.pstep').forEach((p, i) => p.classList.toggle('on', i === k));
      }, 800);
    };
  }
  QF.openLabWithOp = (op) => {
    // map a composer gate into the lab (relabel qubits to 0..k)
    const qs = [...op.controls, ...op.targets]; const map = (q) => qs.indexOf(q);
    const key = Object.values(LAB_GATES).flatMap((g) => g.items).find((it) => it[3] && it[3].g === op.g && (it[3].controls || []).length === op.controls.length);
    if (key && !(op.params && op.params.length && key[0] === 'u' && op.g !== 'u')) { L.gate = key[0]; L.params = op.params && op.params.length ? op.params.slice() : null; }
    L.src = key ? 'gate' : 'circuit';
    if (!key && !op.controls.length && op.g !== 'swap') { // any other 1-qubit gate -> custom matrix
      const U = QF.gateMatrix(op); L.gate = 'custom'; L.src = 'gate';
      $$('.mat-in input').forEach((inp, k) => (inp.value = QF.fmtC(U[k >> 1][k & 1], 4).replace(/ /g, '')));
    } else if (!key) QF.toast('Showing your whole circuit (this gate shape is not in the gate list)');
    $$('#labSrc button').forEach((x) => x.classList.toggle('on', x.dataset.src === L.src)); $('#labGateBox').hidden = L.src !== 'gate'; $('#labCircBox').hidden = L.src !== 'circuit';
    $('#labGate').value = L.gate; drawLabParams(); QF.setMode('decompose');
    void map;
  };

  // ======================= STATE → CIRCUIT =======================
  const Y = { n: 2, amps: null };
  const PRESETS = {
    '|+⟩ all': (n) => [...Array(1 << n)].map(() => [1, 0]),
    'Bell Φ+': (n) => vecOf(n, { 0: [1, 0], [(1 << n) - 1]: [1, 0] }),
    'Ψ−': (n) => vecOf(n, { 1: [1, 0], 2: [-1, 0] }),
    'GHZ': (n) => vecOf(n, { 0: [1, 0], [(1 << n) - 1]: [1, 0] }),
    'W state': (n) => { const m = {}; for (let q = 0; q < n; q++) m[1 << q] = [1, 0]; return vecOf(n, m); },
    'Phase ramp (QFT)': (n) => [...Array(1 << n)].map((_, k) => C.expi((2 * PI * k) / (1 << n))),
    '🎲 Random': (n) => [...Array(1 << n)].map(() => C.scale(C.expi(Math.random() * 2 * PI), Math.random())),
  };
  function vecOf(n, m) { const v = [...Array(1 << n)].map(() => [0, 0]); for (const k in m) if (+k < v.length) v[+k] = m[k]; return v; }
  function initSynth() {
    $('#synN').onchange = () => { Y.n = +$('#synN').value; Y.amps = PRESETS['Bell Φ+'](Y.n); drawAmps(); runSynth(); };
    $('#synPresets').innerHTML = Object.keys(PRESETS).map((k) => `<button class="chip" data-k="${esc(k)}">${esc(k)}</button>`).join('');
    $$('#synPresets button').forEach((b) => b.onclick = () => { const k = b.dataset.k; if ((k === 'Ψ−') && Y.n < 2) return QF.toast('Needs 2+ qubits', 'warn'); Y.amps = PRESETS[k](Y.n); drawAmps(); runSynth(); });
    Y.amps = PRESETS['Bell Φ+'](Y.n); drawAmps(); runSynth();
  }
  function drawAmps() {
    const n = Y.n, box = $('#synAmps');
    box.innerHTML = `<div class="amp-h"><span>state</span><span>weight</span><span>phase</span></div>` + Y.amps.map((z, i) => {
      const m = C.abs(z), ph = ((C.arg(z) * 180) / PI + 360) % 360;
      return `<div class="amp-row" data-i="${i}"><span class="mono">|${QF.bitsLabel(i, n)}⟩</span><input type="range" class="am" min="0" max="1" step="0.01" value="${m}" /><input type="range" class="ap" min="0" max="359" step="1" value="${Math.round(ph)}" style="--c:${QF.phaseColor(C.arg(z))}" /><span class="pv mono"></span></div>`;
    }).join('');
    $$('.amp-row', box).forEach((row) => {
      const i = +row.dataset.i, am = $('.am', row), ap = $('.ap', row);
      const upd = () => { Y.amps[i] = C.scale(C.expi((+ap.value * PI) / 180), +am.value); ap.style.setProperty('--c', QF.phaseColor((+ap.value * PI) / 180)); runSynth(); };
      am.oninput = upd; ap.oninput = upd;
    });
  }
  function runSynth() {
    const out = $('#synOut'), n = Y.n;
    const tot = Y.amps.reduce((a, z) => a + C.abs2(z), 0);
    $$('#synAmps .amp-row').forEach((row, i) => ($('.pv', row).textContent = tot > 0 ? Math.round((C.abs2(Y.amps[i]) / tot) * 100) + '%' : '—'));
    let res; try { res = QF.synthesize(n, Y.amps); } catch (e) { out.innerHTML = `<div class="panel err">${esc(e.message)} Raise at least one weight slider.</div>`; return; }
    const items = res.amps.map((z, i) => ({ label: QF.bitsLabel(i, n), p: C.abs2(z), color: C.abs2(z) > 1e-9 ? QF.phaseColor(C.arg(z)) : '#8a8f9c', title: QF.fmtC(z) }));
    const st = QF.stats(res.ops, n), labels = [...Array(n).keys()].map((q) => `q[${q}]`);
    out.innerHTML = `<div class="panel"><h3>Target state</h3><div class="dirac">|ψ⟩ = ${QF.dirac({ re: Float64Array.from(res.amps.map((z) => z[0])), im: Float64Array.from(res.amps.map((z) => z[1])) }, n, 8)}</div><div class="bars-wrap">${QF.barsSVG(items)}</div></div>
      <div class="panel"><h3>Synthesised circuit <span class="muted small">${st.total} gates · depth ${st.depth} · fidelity ${res.fidelity.toFixed(6)} ${res.fidelity > 0.9999 ? '✓' : ''}</span></h3>
      <div class="st-c">${res.ops.length ? diag(res.ops, n, labels) : '<p class="muted">|0…0⟩ needs no gates!</p>'}</div>
      <h4>How it was built</h4><ol class="steps">${res.steps.map((s) => `<li>${esc(s)}</li>`).join('') || '<li>Nothing to do.</li>'}</ol>
      <p class="small muted">Method: amplitude magnitudes are set qubit-by-qubit with (multi-)controlled RY rotations — each one splits probability between 0 and 1 for a branch of the state tree (Grover–Rudolph / Möttönen). Relative phases are then added with controlled phase gates. X gates select "control-on-0" branches.</p>
      <div class="row"><button id="synSend" class="primary">⤴ Send to Composer</button><button id="synDec">⛓ Compile to hardware gates</button></div></div>`;
    $('#synSend').onclick = () => QF.loadOps(n, res.ops, 'Synthesised circuit loaded — check the views match your target');
    $('#synDec').onclick = () => { QF.loadOps(n, res.ops); L.src = 'circuit'; $$('#labSrc button').forEach((x) => x.classList.toggle('on', x.dataset.src === 'circuit')); $('#labGateBox').hidden = true; $('#labCircBox').hidden = false; QF.setMode('decompose'); };
  }

  // ======================= MISSIONS =======================
  function drawMissions() {
    let prog = {}; try { prog = JSON.parse(localStorage.getItem('qf-missions') || '{}'); } catch (e) { /* ignore */ }
    let lvl = '', h = '';
    QF.MISSIONS.forEach((m, i) => {
      if (m.lvl !== lvl) { lvl = m.lvl; h += `<h3 class="lvl">${esc(lvl)}</h3>`; }
      const s = prog[m.id] || 0;
      h += `<div class="mcard${s ? ' done' : ''}"><div class="mnum">${i + 1}</div><div class="mbody"><b>${esc(m.title)}</b><p class="small muted">${esc(m.goal)}</p>
        <div class="mfoot"><span class="chip">${esc(m.concept)}</span><span class="chip">${m.n} qubit${m.n > 1 ? 's' : ''}</span><span class="stars">${'★'.repeat(s)}${'☆'.repeat(3 - s)}</span></div></div>
        <button class="primary" data-id="${m.id}">${s ? 'Replay' : 'Start'} ▶</button></div>`;
    });
    $('#missionGrid').innerHTML = h;
    $$('#missionGrid button').forEach((b) => b.onclick = () => QF.startMission(b.dataset.id));
  }

  QF.onMode = (m) => {
    if (m === 'decompose') runLab();
    if (m === 'missions') drawMissions();
    if (m === 'synth') runSynth();
  };
  document.addEventListener('DOMContentLoaded', () => { initLab(); initSynth(); });
})(window.QF);
