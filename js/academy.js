/* QuantumXplore Academy — interdepartmental learning tracks, interactive widgets, quizzes, resource links */
(function (QF) {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => QF.esc(s);
  const HDR = 'OPENQASM 3.0;\ninclude "stdgates.inc";\n';
  const PI = Math.PI;

  // ---------------- links (verified) ----------------
  const LINKS = {
    learning: ['IBM Quantum Learning — free courses', 'https://quantum.cloud.ibm.com/learning'],
    basics: ['Course: Basics of quantum information (IBM)', 'https://quantum.cloud.ibm.com/learning/en/courses/basics-of-quantum-information'],
    docs: ['Qiskit & IBM Quantum documentation', 'https://quantum.cloud.ibm.com/docs/en/guides'],
    api: ['Qiskit SDK API reference', 'https://quantum.cloud.ibm.com/docs/en/api/qiskit'],
    qiskit: ['Qiskit home page', 'https://www.ibm.com/quantum/qiskit'],
    transpile: ['Guide: Introduction to transpilation', 'https://quantum.cloud.ibm.com/docs/en/guides/transpile'],
    qasm: ['OpenQASM 3 live specification', 'https://openqasm.com/'],
    noise: ['Guide: Build noise models (Qiskit)', 'https://quantum.cloud.ibm.com/docs/en/guides/build-noise-models'],
    aer: ['Qiskit Aer simulator documentation', 'https://qiskit.github.io/qiskit-aer/'],
    aerNoise: ['Tutorial: Building noise models in Aer', 'https://qiskit.github.io/qiskit-aer/tutorials/3_building_noise_models.html'],
    qml: ['Course: Quantum machine learning (IBM)', 'https://quantum.cloud.ibm.com/learning/en/courses/quantum-machine-learning'],
    qmlLib: ['Qiskit Machine Learning library', 'https://stfc.github.io/qiskit-machine-learning/'],
    pqc: ['NIST Post-Quantum Cryptography project', 'https://csrc.nist.gov/projects/post-quantum-cryptography'],
    bb84: ['BB84 protocol (Wikipedia)', 'https://en.wikipedia.org/wiki/BB84'],
    shor: ["Shor's algorithm (Wikipedia)", 'https://en.wikipedia.org/wiki/Shor%27s_algorithm'],
    dilution: ['Dilution refrigerator (Wikipedia)', 'https://en.wikipedia.org/wiki/Dilution_refrigerator'],
    toffoli: ['Toffoli gate & reversible logic (Wikipedia)', 'https://en.wikipedia.org/wiki/Toffoli_gate'],
    qec: ['Quantum error correction (Wikipedia)', 'https://en.wikipedia.org/wiki/Quantum_error_correction'],
  };
  const link = (k) => `<a class="rlink" href="${LINKS[k][1]}" target="_blank" rel="noopener">↗ ${esc(LINKS[k][0])}</a>`;
  const links = (...ks) => `<div class="rlinks">${ks.map(link).join('')}</div>`;
  const tryBtn = (label, qasm, name) => `<button class="try" data-q="${esc(qasm)}" data-name="${esc(name || label)}">▶ ${esc(label)}</button>`;
  const modeBtn = (label, mode) => `<button class="try" data-mode="${mode}">↗ ${esc(label)}</button>`;

  // ---------------- arithmetic workbench (ECE) ----------------
  const ARITH = [
    { k: 'ha', name: 'Half adder', n: 3, ins: [['a', [0]], ['b', [1]]], outs: [['carry', [2]], ['sum', [1]]],
      body: 'ccx q[0], q[1], q[2];\ncx q[0], q[1];', expl: 'sum = a XOR b (a CNOT), carry = a AND b (a Toffoli). b is overwritten with the sum: quantum circuits must be reversible, so nothing is ever erased.',
      math: (v) => [v.a & v.b, v.a ^ v.b] },
    { k: 'fa', name: 'Full adder', n: 4, ins: [['a', [0]], ['b', [1]], ['cin', [2]]], outs: [['cout', [3]], ['sum', [2]]],
      body: 'ccx q[0], q[1], q[3];\ncx q[0], q[1];\nccx q[1], q[2], q[3];\ncx q[1], q[2];\ncx q[0], q[1];',
      expl: 'Two Toffolis compute the carry (majority of a, b, cin); CNOTs compute sum = a⊕b⊕cin into the cin wire; the last CNOT restores b, ready for the next stage of a ripple-carry adder.',
      math: (v) => { const t = v.a + v.b + v.cin; return [t >> 1, t & 1]; } },
    { k: 'rca', name: '2-bit ripple-carry adder', n: 6, ins: [['a', [1, 0]], ['b', [3, 2]]], outs: [['sum', [5, 4, 2]]], anc: 'q[4] is the internal carry wire; it ends up holding sum bit 1',
      body: 'ccx q[0], q[2], q[4];\ncx q[0], q[2];\nccx q[1], q[3], q[5];\ncx q[1], q[3];\nccx q[3], q[4], q[5];\ncx q[3], q[4];\ncx q[1], q[3];',
      expl: 'Stage 1 is a half adder on the low bits (carry into q[4]); stage 2 is a full adder on the high bits using that carry. Exactly how a ripple-carry adder is built in digital logic, but every gate is reversible.',
      math: (v) => [v.a + v.b] },
    { k: 'hs', name: 'Half subtractor (a − b)', n: 3, ins: [['a', [0]], ['b', [1]]], outs: [['borrow', [2]], ['diff', [1]]],
      body: 'x q[0];\nccx q[0], q[1], q[2];\nx q[0];\ncx q[0], q[1];', expl: 'diff = a XOR b, borrow = (NOT a) AND b. The X gates temporarily invert a so a Toffoli can compute ¬a·b: a "control-on-0" trick used everywhere.',
      math: (v) => [(!v.a && v.b) ? 1 : 0, v.a ^ v.b] },
    { k: 'fs', name: 'Full subtractor (a − b − bin)', n: 4, ins: [['a', [0]], ['b', [1]], ['bin', [2]]], outs: [['bout', [3]], ['diff', [2]]],
      body: 'x q[0];\nccx q[0], q[1], q[3];\nx q[0];\ncx q[0], q[1];\nx q[1];\nccx q[1], q[2], q[3];\nx q[1];\ncx q[1], q[2];\ncx q[0], q[1];',
      expl: 'bout = ¬a·b + ¬(a⊕b)·bin. The two terms never overlap, so XOR-ing them with two Toffolis equals OR-ing them.',
      math: (v) => { const d = v.a - v.b - v.bin; return [d < 0 ? 1 : 0, ((d % 2) + 2) % 2]; } },
    { k: 'm21', name: '2-bit × 1-bit multiplier', n: 5, ins: [['a', [1, 0]], ['b', [2]]], outs: [['product', [4, 3]]],
      body: 'ccx q[0], q[2], q[3];\nccx q[1], q[2], q[4];', expl: 'Binary multiplication by one bit is just AND: each product bit = aᵢ·b, one Toffoli per bit.',
      math: (v) => [v.a * v.b] },
    { k: 'm22', name: '2-bit × 2-bit multiplier', n: 8, ins: [['a', [1, 0]], ['b', [3, 2]]], outs: [['product', [7, 6, 5, 4]]],
      body: 'ccx q[0], q[2], q[4];\nccx q[1], q[2], q[5];\nccx q[0], q[3], q[5];\nccx q[1], q[3], q[6];\nctrl(4) @ x q[0], q[1], q[2], q[3], q[6];\nctrl(4) @ x q[0], q[1], q[2], q[3], q[7];',
      expl: 'Partial products a₀b₀, a₁b₀ ⊕ a₀b₁, a₁b₁ via Toffolis. The only carry happens when all four inputs are 1 (3×3 = 9), handled by 4-controlled X gates. Open it in the Decompose Lab to see what a C⁴X costs in CNOTs!',
      math: (v) => [v.a * v.b] },
  ];
  const AW = { k: 'fa', v: {}, sup: false };
  function inputBits(spec) { return spec[1].length; }
  function arithQasm(def, v, sup, measure) {
    let pre = '';
    def.ins.forEach(([name, qs]) => qs.forEach((q, i) => {
      if (sup) pre += `h q[${q}];\n`;
      else if ((v[name] >> (qs.length - 1 - i)) & 1) pre += `x q[${q}];\n`;
    }));
    const outsQ = def.outs.flatMap((o) => o[1]);
    let m = ''; if (measure) outsQ.slice().reverse().forEach((q, i) => (m += `c[${i}] = measure q[${q}];\n`));
    return `qubit[${def.n}] q;\nbit[${outsQ.length}] c;\n${pre}barrier q[0]${[...Array(def.n - 1).keys()].map((i) => `, q[${i + 1}]`).join('')};\n${def.body}\n${m}`;
  }
  function decode(def, idx) { return def.outs.map(([name, qs]) => [name, qs.reduce((a, q) => a * 2 + ((idx >> q) & 1), 0), qs.length]); }
  function runArith(def, v) {
    const c = QF.fromQasm(HDR + arithQasm(def, v, false, false)); const st = QF.simulate(def.n, QF.sorted(c));
    let best = 0, bp = 0; for (let i = 0; i < st.re.length; i++) { const p = st.re[i] ** 2 + st.im[i] ** 2; if (p > bp) { bp = p; best = i; } }
    return { idx: best, p: bp, out: decode(def, best) };
  }
  function drawArith() {
    const box = $('#arithBox'); if (!box) return;
    const def = ARITH.find((a) => a.k === AW.k);
    def.ins.forEach(([nm, qs]) => { if (AW.v[nm] === undefined || AW.v[nm] >= 1 << qs.length) AW.v[nm] = 1; });
    const res = runArith(def, AW.v), expect = def.math(AW.v);
    const c = QF.fromQasm(HDR + arithQasm(def, AW.v, AW.sup, true)); const n = def.n;
    const circ = QF.circuitSVG({ n, qLabels: [...Array(n).keys()].map((q) => `q[${q}]`), cregs: c.cregs, ops: QF.sorted(c), cellW: 46, rowH: 40, labelW: 46 }).svg;
    const inUI = def.ins.map(([nm, qs]) => `<div class="abit"><span>${nm}</span>${qs.length === 1
      ? `<button class="bitbtn ${AW.v[nm] ? 'on' : ''}" data-in="${nm}">${AW.v[nm]}</button>`
      : `<select data-in="${nm}">${[...Array(1 << qs.length).keys()].map((x) => `<option value="${x}" ${x === AW.v[nm] ? 'selected' : ''}>${x} (${x.toString(2).padStart(qs.length, '0')})</option>`).join('')}</select>`}</div>`).join('');
    const outUI = res.out.map(([nm, val, w], i) => `<div class="aout"><span>${nm}</span><b>${val.toString(2).padStart(w, '0')}</b><small>= ${val}</small>${expect[i] === val ? '<em class="ok">✓ matches classical</em>' : '<em class="bad">✗</em>'}</div>`).join('');
    // truth table for small circuits
    let tt = '';
    const totalIn = def.ins.reduce((a, s2) => a + inputBits(s2), 0);
    if (totalIn <= 3) {
      const combos = [...Array(1 << totalIn).keys()];
      tt = `<table class="tt"><tr>${def.ins.map((s2) => `<th>${s2[0]}</th>`).join('')}${def.outs.map((o) => `<th class="o">${o[0]}</th>`).join('')}</tr>` + combos.map((cmb) => {
        const v = {}; let sh = totalIn; def.ins.forEach(([nm, qs]) => { sh -= qs.length; v[nm] = (cmb >> sh) & ((1 << qs.length) - 1); });
        const r = runArith(def, v); const cur = def.ins.every(([nm]) => v[nm] === AW.v[nm]);
        return `<tr class="${cur ? 'cur' : ''}">${def.ins.map(([nm]) => `<td>${v[nm]}</td>`).join('')}${r.out.map((o) => `<td class="o">${o[1]}</td>`).join('')}</tr>`;
      }).join('') + '</table>';
    }
    let supBars = '';
    if (AW.sup) {
      const cs = QF.fromQasm(HDR + arithQasm(def, AW.v, true, false)), st = QF.simulate(n, QF.sorted(cs));
      const rows = []; for (let i = 0; i < st.re.length; i++) { const p = st.re[i] ** 2 + st.im[i] ** 2; if (p > 1e-6) rows.push(`<tr><td>${def.ins.map(([nm, qs]) => `${nm}=${qs.reduce((a, q) => a * 2 + ((i >> q) & 1), 0)}`).join(', ')}</td><td>→</td><td>${decode(def, i).map(([nm, val]) => `${nm}=${val}`).join(', ')}</td><td class="muted">${(p * 100).toFixed(1)}%</td></tr>`); }
      supBars = `<div class="sup-box"><b>All ${rows.length} inputs computed at once (superposition):</b><table class="tt wide">${rows.join('')}</table><p class="small muted">One run of the circuit holds every answer, but a measurement returns only ONE of them at random. Quantum algorithms (like Grover) are clever ways to make the answer you want the likely one.</p></div>`;
    }
    box.innerHTML = `<div class="arith-top"><select id="arithSel">${ARITH.map((a) => `<option value="${a.k}" ${a.k === AW.k ? 'selected' : ''}>${esc(a.name)} · ${a.n} qubits</option>`).join('')}</select>
      <label class="toggle"><input type="checkbox" id="arithSup" ${AW.sup ? 'checked' : ''}/><span></span>Superposition inputs (H instead of X)</label></div>
      <div class="arith-grid"><div><div class="etitle">Inputs</div><div class="arow">${inUI}</div><div class="etitle">Quantum output ${AW.sup ? '(see below)' : `<span class="muted small">P = ${(res.p * 100).toFixed(0)}%</span>`}</div><div class="arow">${AW.sup ? '' : outUI}</div>
      <p class="small">${esc(def.expl)}</p>${def.anc ? `<p class="small muted">${esc(def.anc)}</p>` : ''}</div><div>${tt}</div></div>
      <div class="st-c">${circ}</div>${supBars}
      <div class="row"><button class="primary" id="arithOpen">⤴ Open in Composer</button><button id="arithDec">⛓ See its hardware cost</button></div>`;
    $('#arithSel').onchange = (e) => { AW.k = e.target.value; AW.v = {}; drawArith(); };
    $('#arithSup').onchange = (e) => { AW.sup = e.target.checked; drawArith(); };
    $$('[data-in]', box).forEach((el) => { if (el.tagName === 'BUTTON') el.onclick = () => { AW.v[el.dataset.in] ^= 1; drawArith(); }; else el.onchange = () => { AW.v[el.dataset.in] = +el.value; drawArith(); }; });
    $('#arithOpen').onclick = () => { QF.loadCircuit(QF.fromQasm(HDR + arithQasm(def, AW.v, AW.sup, true)), `Loaded ${def.name}`); $('#circName').value = def.name; QF.setMode('composer'); };
    $('#arithDec').onclick = () => { QF.loadCircuit(QF.fromQasm(HDR + arithQasm(def, AW.v, false, false))); if (def.n > 5) QF.toast('The 8-qubit multiplier is too big for the full-matrix check: try the 2×1 multiplier or an adder', 'warn'); $('#labSrc [data-src=circuit]').click(); QF.setMode('decompose'); };
  }

  // ---------------- BB84 (CSE) ----------------
  const BB = { n: 24, eve: false, run: null };
  function bb84() {
    const rnd = () => (Math.random() < 0.5 ? 0 : 1), rows = [];
    for (let i = 0; i < BB.n; i++) {
      const a = rnd(), ab = rnd(); let bit = a, basis = ab; let eb = null, er = null;
      if (BB.eve) { eb = rnd(); er = eb === basis ? bit : rnd(); bit = er; basis = eb; }
      const bb = rnd(), br = bb === basis ? bit : rnd();
      rows.push({ a, ab, eb, er, bb, br, keep: ab === bb });
    }
    const kept = rows.filter((r) => r.keep), err = kept.filter((r) => r.a !== r.br).length;
    BB.run = { rows, kept: kept.length, err, qber: kept.length ? err / kept.length : 0 };
  }
  const sym = (bit, basis) => (basis === 0 ? (bit ? '→' : '↑') : (bit ? '↘' : '↗'));
  function drawBB() {
    const box = $('#bbBox'); if (!box) return; if (!BB.run) bb84(); const r = BB.run;
    const row = (label, f, cls = '') => `<tr class="${cls}"><th>${label}</th>${r.rows.map((x) => `<td class="${x.keep ? '' : 'drop'}">${f(x)}</td>`).join('')}</tr>`;
    box.innerHTML = `<div class="row"><label>Photons <input type="range" id="bbN" min="8" max="64" step="4" value="${BB.n}"/> ${BB.n}</label>
      <label class="toggle"><input type="checkbox" id="bbEve" ${BB.eve ? 'checked' : ''}/><span></span>🕵 Eve intercepts</label><button id="bbRun" class="primary">🎲 Send new photons</button></div>
      <div class="bb-scroll"><table class="bb">${row('Alice bit', (x) => x.a)}${row('Alice basis', (x) => (x.ab ? '×' : '+'))}${row('Photon sent', (x) => sym(x.a, x.ab), 'ph')}
      ${BB.eve ? row('Eve basis', (x) => (x.eb ? '×' : '+'), 'eve') + row('Eve resends', (x) => sym(x.er, x.eb), 'ph eve') : ''}
      ${row('Bob basis', (x) => (x.bb ? '×' : '+'))}${row('Bob reads', (x) => x.br)}${row('Same basis?', (x) => (x.keep ? '✓' : '·'))}${row('Key bit OK?', (x) => (x.keep ? (x.a === x.br ? '✓' : '<b class="bad">✗</b>') : ''))}</table></div>
      <div class="kpis"><div class="kpi"><b>${r.kept}</b><span>sifted key bits (≈ half survive)</span></div><div class="kpi ${r.qber > 0.11 ? 'bad' : 'good'}"><b>${(r.qber * 100).toFixed(1)}%</b><span>error rate (QBER) in the sifted key</span></div>
      <div class="kpi"><b>${r.qber > 0.11 ? '🚨 ABORT' : '🔐 SECURE'}</b><span>${r.qber > 0.11 ? 'Errors reveal an eavesdropper (~25% expected with Eve)' : 'No sign of eavesdropping: use the key'}</span></div></div>`;
    $('#bbN').onchange = (e) => { BB.n = +e.target.value; bb84(); drawBB(); };
    $('#bbEve').onchange = (e) => { BB.eve = e.target.checked; bb84(); drawBB(); };
    $('#bbRun').onclick = () => { bb84(); drawBB(); };
  }

  // ---------------- quantum neuron trainer (AI/ML) ----------------
  const QN = { data: 'threshold', w: 0.4, b: -0.3, loss: [], timer: null, pts: [] };
  const p1 = (x, w, b) => Math.sin((w * x + b) / 2) ** 2;
  function makeData() {
    QN.pts = [...Array(26)].map((_, i) => { const x = (i / 25) * PI; let y = QN.data === 'threshold' ? (x > 1.6 ? 1 : 0) : (x > 0.9 && x < 2.2 ? 1 : 0); return [x, y]; });
    QN.loss = []; QN.w = 0.4; QN.b = -0.3;
  }
  function lossOf() { return QN.pts.reduce((a, [x, y]) => a + (p1(x, QN.w, QN.b) - y) ** 2, 0) / QN.pts.length; }
  function trainStep() { // parameter-shift rule: dp/dθ = [p(θ+π/2) − p(θ−π/2)] / 2
    let gw = 0, gb = 0;
    for (const [x, y] of QN.pts) {
      const th = QN.w * x + QN.b, dp = (Math.sin((th + PI / 2) / 2) ** 2 - Math.sin((th - PI / 2) / 2) ** 2) / 2, e = 2 * (p1(x, QN.w, QN.b) - y);
      gw += e * dp * x; gb += e * dp;
    }
    QN.w -= 0.6 * gw / QN.pts.length; QN.b -= 0.6 * gb / QN.pts.length; QN.loss.push(lossOf());
  }
  function drawQN() {
    const box = $('#qnBox'); if (!box) return; if (!QN.pts.length) makeData();
    const W = 360, H = 200, X = (x) => 30 + (x / PI) * (W - 40), Y = (y) => 15 + (1 - y) * (H - 40);
    let curve = ''; for (let i = 0; i <= 80; i++) { const x = (i / 80) * PI; curve += `${X(x)},${Y(p1(x, QN.w, QN.b))} `; }
    const acc = QN.pts.filter(([x, y]) => (p1(x, QN.w, QN.b) > 0.5 ? 1 : 0) === y).length / QN.pts.length;
    const plot = `<svg viewBox="0 0 ${W} ${H}" class="lchart"><line class="grid" x1="30" x2="${W - 10}" y1="${Y(0.5)}" y2="${Y(0.5)}" stroke-dasharray="4 3"/>
      <polyline points="${curve}" fill="none" stroke="#a99be0" stroke-width="2.5"/>${QN.pts.map(([x, y]) => `<circle cx="${X(x)}" cy="${Y(y)}" r="4.5" fill="${y ? '#d98aa8' : '#6fb3a5'}" stroke="${(p1(x, QN.w, QN.b) > 0.5 ? 1 : 0) === y ? 'none' : '#fff'}" stroke-width="2"/>`).join('')}
      <text class="ax" x="${W / 2}" y="${H - 4}" text-anchor="middle">feature x (0 … π)</text><text class="ax" x="4" y="12">P(1)</text></svg>`;
    const lw = 360, lh = 120, lm = Math.max(0.3, ...QN.loss);
    const lossSvg = `<svg viewBox="0 0 ${lw} ${lh}" class="lchart"><polyline fill="none" stroke="#6fb3a5" stroke-width="2" points="${QN.loss.map((l, i) => `${20 + (i / 80) * (lw - 30)},${10 + (1 - l / lm) * (lh - 30)}`).join(' ')}"/><text class="ax" x="${lw / 2}" y="${lh - 4}" text-anchor="middle">training epoch → loss</text></svg>`;
    box.innerHTML = `<div class="qn"><div><div class="qn-circ mono">|0⟩ ─[ RY(w·x) ]─[ RY(b) ]─ 📏 → P(class 1)</div>${plot}</div>
      <div><div class="kpis"><div class="kpi"><b>${QN.w.toFixed(2)}</b><span>weight w</span></div><div class="kpi"><b>${QN.b.toFixed(2)}</b><span>bias b</span></div><div class="kpi ${acc > 0.9 ? 'good' : ''}"><b>${(acc * 100).toFixed(0)}%</b><span>accuracy</span></div></div>${lossSvg}
      <div class="row"><select id="qnData"><option value="threshold" ${QN.data === 'threshold' ? 'selected' : ''}>Dataset: threshold</option><option value="band" ${QN.data === 'band' ? 'selected' : ''}>Dataset: band (harder)</option></select>
      <button class="primary" id="qnTrain">${QN.timer ? '⏸ Pause' : '▶ Train (parameter-shift)'}</button><button id="qnReset">↺ Reset</button></div></div></div>`;
    $('#qnData').onchange = (e) => { QN.data = e.target.value; clearInterval(QN.timer); QN.timer = null; makeData(); drawQN(); };
    $('#qnReset').onclick = () => { clearInterval(QN.timer); QN.timer = null; makeData(); drawQN(); };
    $('#qnTrain').onclick = () => {
      if (QN.timer) { clearInterval(QN.timer); QN.timer = null; drawQN(); return; }
      if (QN.loss.length >= 80) makeData();
      QN.timer = setInterval(() => { trainStep(); if (QN.loss.length >= 80) { clearInterval(QN.timer); QN.timer = null; } drawQN(); }, 60);
      drawQN();
    };
  }

  // ---------------- cryogenics explorer (MECH) ----------------
  const STAGES = [
    { t: '300 K', name: 'Room-temperature top plate', d: 'Vacuum can flange, pumps, gas-handling and all control electronics (microwave generators, AWGs, amplifiers). Signals enter through hermetic feedthroughs.' },
    { t: '≈ 50 K', name: 'First pulse-tube stage', d: 'A pulse-tube cryocooler (no liquid cryogens) removes the bulk of the heat from radiation and wiring. Radiation shields wrap every colder stage.' },
    { t: '≈ 4 K', name: 'Second pulse-tube stage', d: 'Cold enough for helium-4 to liquefy. HEMT amplifiers that boost the faint qubit readout signals often sit here. Niobium (Tc ≈ 9.2 K) becomes superconducting.' },
    { t: '≈ 0.8 K', name: 'Still', d: 'Helium-3 is evaporated ("distilled") out of the ³He/⁴He mixture here. This pumping drives the dilution cycle.' },
    { t: '≈ 100 mK', name: 'Cold plate', d: 'Intermediate stage. Attenuators thermalise the coaxial lines so room-temperature noise does not travel down to the chip.' },
    { t: '≈ 10 mK', name: 'Mixing chamber + qubit chip', d: 'Where ³He crosses into the ⁴He-rich phase and absorbs heat: the coldest point, colder than outer space (2.7 K). The quantum processor sits here inside magnetic shielding, with only microwatts of cooling power available.' },
  ];
  const CR = { logT: Math.log10(0.015), f: 5, stage: 5 };
  function cryoVals() {
    const T = 10 ** CR.logT, hfk = (6.62607e-34 * CR.f * 1e9) / 1.380649e-23, pe = 1 / (1 + Math.exp(hfk / T));
    const fmtT = T < 1 ? (T * 1000).toFixed(T < 0.1 ? 1 : 0) + ' mK' : T.toFixed(T < 10 ? 2 : 0) + ' K';
    const sc = T < 1.2 ? '✓ aluminium (Tc 1.2 K) is superconducting: the Josephson-junction qubit exists' : T < 9.2 ? '⚠ only niobium wiring is superconducting: aluminium qubits do not work' : '✗ nothing is superconducting: no qubit at all';
    return { T, hfk, pe, fmtT, sc, peTxt: pe < 1e-4 ? pe.toExponential(1) : (pe * 100).toFixed(2) + '%', cls: 'kpi ' + (pe < 0.001 ? 'good' : pe < 0.05 ? '' : 'bad') };
  }
  function updateCryo() { // live update without rebuilding the sliders being dragged
    const v = cryoVals();
    $('#crTv').textContent = v.fmtT; $('#crFv').textContent = CR.f.toFixed(1) + ' GHz';
    $('#crPe').textContent = v.peTxt; $('#crPe').parentElement.className = v.cls;
    $('#crHf').textContent = (v.hfk * 1000).toFixed(0) + ' mK'; $('#crSc').textContent = v.sc;
    if (CR.bloch) CR.bloch.setVector({ x: 0, y: 0, z: 1 - 2 * v.pe }, false);
  }
  function drawCryo() {
    const box = $('#cryoBox'); if (!box) return;
    const { hfk, pe, fmtT, sc } = cryoVals();
    const fr = STAGES.map((s2, i) => {
      const y = 14 + i * 44, w = 210 - i * 22, x = 130 - w / 2;
      return `<g class="stg ${i === CR.stage ? 'on' : ''}" data-i="${i}"><rect x="${x}" y="${y}" width="${w}" height="14" rx="4"/><text x="${x + w + 8}" y="${y + 11}">${s2.t}</text>${i < 5 ? `<line x1="${130 - w / 2 + 14}" x2="${130 - w / 2 + 14}" y1="${y + 14}" y2="${y + 44}"/><line x1="${130 + w / 2 - 14}" x2="${130 + w / 2 - 14}" y1="${y + 14}" y2="${y + 44}"/>` : '<rect class="chip" x="112" y="' + (y + 20) + '" width="36" height="16" rx="3"/>'}</g>`;
    }).join('');
    const s2 = STAGES[CR.stage];
    box.innerHTML = `<div class="cryo"><div><svg viewBox="0 0 300 290" class="fridge">${fr}</svg><p class="small muted">The "chandelier": click a plate</p></div>
      <div><div class="stage-info"><b>${esc(s2.name)} · ${s2.t}</b><p class="small">${esc(s2.d)}</p></div>
      <div class="etitle">Why so cold? Try it</div>
      <label class="fld">Chip temperature: <b id="crTv">${fmtT}</b><input type="range" id="crT" min="${Math.log10(0.005)}" max="${Math.log10(300)}" step="0.01" value="${CR.logT}"/></label>
      <label class="fld">Qubit frequency: <b id="crFv">${CR.f.toFixed(1)} GHz</b><input type="range" id="crF" min="3" max="8" step="0.1" value="${CR.f}"/></label>
      <div class="kpis"><div class="kpi ${pe < 0.001 ? 'good' : pe < 0.05 ? '' : 'bad'}"><b id="crPe">${pe < 1e-4 ? pe.toExponential(1) : (pe * 100).toFixed(2) + '%'}</b><span>chance heat alone flips the qubit to |1⟩ (Boltzmann)</span></div>
      <div class="kpi"><b id="crHf">${(hfk * 1000).toFixed(0)} mK</b><span>qubit energy hf/k: must be ≫ T</span></div></div>
      <p class="small" id="crSc">${sc}</p></div>
      <div><canvas id="crBloch"></canvas><p class="small muted center">Thermal qubit state: the arrow shrinks as heat randomises it</p></div></div>`;
    if (CR.bloch) CR.bloch.destroy(); CR.bloch = new QF.Bloch($('#crBloch')); CR.bloch.setVector({ x: 0, y: 0, z: 1 - 2 * pe }, false);
    $('#crT').oninput = (e) => { CR.logT = +e.target.value; updateCryo(); };
    $('#crF').oninput = (e) => { CR.f = +e.target.value; updateCryo(); };
    $$('.stg', box).forEach((g) => g.onclick = () => { CR.stage = +g.dataset.i; drawCryo(); });
  }

  // ---------------- error-correction demo (EEE) ----------------
  function bitflipCode(err) {
    return `qubit[5] q;\nbit[3] c;\nry(pi/3) q[0];\nbarrier q[0], q[1], q[2], q[3], q[4];\ncx q[0], q[1];\ncx q[0], q[2];\nbarrier q[0], q[1], q[2], q[3], q[4];\n${err >= 0 ? `x q[${err}];\n` : ''}barrier q[0], q[1], q[2], q[3], q[4];\ncx q[0], q[3];\ncx q[1], q[3];\ncx q[1], q[4];\ncx q[2], q[4];\nccx q[3], q[4], q[1];\nx q[4];\nccx q[3], q[4], q[0];\nx q[4];\nx q[3];\nccx q[3], q[4], q[2];\nx q[3];\nbarrier q[0], q[1], q[2], q[3], q[4];\ncx q[0], q[2];\ncx q[0], q[1];`;
  }

  // ---------------- tracks ----------------
  const QUIZ = {
    start: [
      ['A qubit is in (|0⟩ + |1⟩)/√2. What does measuring it give?', ['Always 0.5', '0 or 1, each with 50% chance', 'Both 0 and 1 at once'], 1, 'Measurement always returns a definite bit; the amplitudes only set the odds.'],
      ['Which gate creates entanglement when combined with H?', ['Z', 'CNOT', 'T'], 1, 'H puts the control in superposition; CNOT then correlates the target with it.'],
      ['Z changes |+⟩ into |−⟩. Do the probability bars change?', ['Yes', 'No: only the phase (colour) changes'], 1, 'Both have 50/50 probabilities; they differ only in relative phase.'],
    ],
    ece: [
      ['Which quantum gate is the reversible version of XOR?', ['Toffoli', 'CNOT', 'SWAP'], 1, 'CNOT: target ← target ⊕ control.'],
      ['Why can\'t a quantum circuit use a plain AND gate?', ['AND is too slow', 'AND is not reversible: two inputs, one output, information is lost', 'AND needs a clock'], 1, 'Quantum evolution is unitary, so it must be reversible. Toffoli computes AND into a spare wire.'],
      ['How many CNOTs does one Toffoli cost on IBM hardware (no ancillas)?', ['1', '3', '6'], 2, 'Open the Decompose Lab: Toffoli → 6 CNOTs + single-qubit gates.'],
    ],
    cse: [
      ['In BB84, an eavesdropper measuring in random bases causes roughly what error rate?', ['0%', '≈ 25%', '≈ 50%'], 1, 'Half the time Eve picks the wrong basis, and then half of those cause errors: 1/2 × 1/2 = 25%.'],
      ['Grover\'s search on N items needs about…', ['N queries', '√N queries', 'log N queries'], 1, 'A quadratic speed-up: √N.'],
      ['Which problem does Shor\'s algorithm solve efficiently, threatening RSA?', ['Sorting', 'Integer factoring', 'Shortest path'], 1, 'Factoring via period finding with the Quantum Fourier Transform.'],
    ],
    ml: [
      ['How are gradients of a quantum circuit computed on real hardware?', ['Back-propagation through the chip', 'Parameter-shift rule: run the circuit at θ ± π/2', 'They cannot be computed'], 1, 'Two extra circuit runs per parameter give the exact gradient.'],
      ['"Angle encoding" means…', ['Storing data in classical registers', 'Feeding a feature x in as a rotation angle, e.g. RY(x)', 'Encrypting the data'], 1, 'The simplest way to load classical data into a qubit.'],
      ['A "barren plateau" is…', ['A flat region where gradients vanish, making training hard', 'A type of qubit', 'A cooling stage'], 0, 'Deep random circuits often have exponentially small gradients.'],
    ],
    mech: [
      ['Typical operating temperature of a superconducting quantum chip?', ['≈ 4 K', '≈ 10–20 mK', '≈ 77 K'], 1, 'Mixing-chamber temperature of a dilution refrigerator.'],
      ['Why does a 5 GHz qubit need such low temperature?', ['To make wires shorter', 'So thermal energy kT ≪ hf and heat cannot excite |1⟩', 'To slow down electrons'], 1, 'hf/k ≈ 240 mK for 5 GHz, so T must be far below that.'],
      ['What provides the final cooling step to millikelvin?', ['Liquid nitrogen', 'Mixing ³He into ⁴He (dilution)', 'Peltier elements'], 1, 'Moving ³He atoms across the phase boundary absorbs heat.'],
    ],
    eee: [
      ['T₁ describes…', ['Energy relaxation: |1⟩ decaying to |0⟩', 'Gate speed', 'Readout time'], 0, 'Amplitude damping in the Noise Lab.'],
      ['The 3-qubit bit-flip code can correct…', ['Any single X error', 'Any error', 'Only phase errors'], 0, 'It detects which qubit flipped from two parity checks (the syndrome).'],
      ['Which error has no classical counterpart?', ['Bit flip', 'Phase flip', 'Readout error'], 1, 'A phase flip changes interference without changing 0/1 counts.'],
    ],
  };
  function quizHTML(k) {
    return `<div class="quiz" data-k="${k}"><div class="etitle">🧠 Quick quiz</div>${QUIZ[k].map(([q, opts], i) => `<div class="qq" data-i="${i}"><p>${i + 1}. ${esc(q)}</p>${opts.map((o, j) => `<button class="qo" data-j="${j}">${esc(o)}</button>`).join('')}<p class="qwhy"></p></div>`).join('')}</div>`;
  }
  const lesson = (title, html, open) => `<details class="lesson" ${open ? 'open' : ''}><summary>${title}</summary><div>${html}</div></details>`;
  const ex = (i) => QF.EXAMPLES[i];
  const exBtn = (i, label) => tryBtn(label || ex(i).title, ex(i).q, ex(i).title);

  const TRACKS = [
    { k: 'start', ic: '🚀', dept: 'Everyone', title: 'Start here: quantum in 15 minutes', intro: 'No physics background needed. Each idea has a button that builds it in the Composer so you can see it.',
      body: () => lesson('1 · Qubit & superposition', '<p>A bit is 0 or 1. A <b>qubit</b> is a vector α|0⟩ + β|1⟩ of complex amplitudes with |α|² + |β|² = 1. Measuring gives 0 with probability |α|², 1 with |β|². The Bloch sphere draws this vector as an arrow.</p>' + exBtn(0), true) +
        lesson('2 · Phase', '<p>Amplitudes are complex numbers, so they have a <b>phase</b>. Phase is invisible in a single measurement but controls <b>interference</b>, the engine of every quantum algorithm. In QuantumXplore, colour = phase.</p>' + exBtn(1)) +
        lesson('3 · Entanglement', '<p>Two qubits can share a state that cannot be split into "qubit A\'s state × qubit B\'s state". Measure one and you instantly know the other. Watch the Bloch arrows shrink to the centre.</p>' + exBtn(2) + exBtn(3)) +
        lesson('4 · Gates are matrices', '<p>Every gate is a unitary matrix acting on the statevector. Click any gate in the Composer to see its matrix and the "before → after" maths.</p>' + modeBtn('Open the Composer', 'composer')) +
        lesson('5 · Real hardware', '<p>Real chips have a small set of native gates and they are noisy. See how circuits get compiled, and how noise destroys them.</p>' + modeBtn('Decompose Lab', 'decompose') + modeBtn('Noise Lab', 'noise')) +
        quizHTML('start') + links('learning', 'basics', 'docs') },
    { k: 'ece', ic: '🔌', dept: 'ECE', title: 'Quantum logic & arithmetic circuits', intro: 'Map what you know from digital design (gates, truth tables, adders, multipliers) onto quantum circuits. The key new rule: every operation must be reversible.',
      body: () => lesson('Classical gate → quantum gate', `<table class="tt wide"><tr><th>Digital logic</th><th>Quantum equivalent</th><th>Note</th></tr>
        <tr><td>NOT</td><td>X</td><td>already reversible</td></tr><tr><td>XOR</td><td>CNOT</td><td>target ← target ⊕ control</td></tr>
        <tr><td>AND</td><td>Toffoli (CCX) into a |0⟩ wire</td><td>keeps the inputs → reversible</td></tr><tr><td>NAND</td><td>Toffoli into a |1⟩ wire</td><td>universal for classical logic</td></tr>
        <tr><td>Fan-out (copy a bit)</td><td>CNOT onto |0⟩</td><td>works for 0/1, but NOT for unknown quantum states (no-cloning!)</td></tr>
        <tr><td>MUX</td><td>Fredkin (controlled-SWAP)</td><td>conserves the number of 1s</td></tr></table>`, true) +
        `<div class="panel inset"><h3>🧮 Arithmetic workbench</h3><p class="small muted">Pick a circuit, flip the input bits and watch the quantum output match the classical result. Turn on superposition to compute every input combination at once.</p><div id="arithBox"></div></div>` +
        lesson('From pulses to gates (electronics view)', '<p>On superconducting chips every gate is a shaped <b>microwave pulse</b> (≈ 4–6 GHz, tens of nanoseconds) produced by arbitrary waveform generators and IQ mixers. √X is a calibrated π/2 pulse; RZ is free (a software phase shift of later pulses); CNOT/CZ use a carefully tuned two-qubit interaction (≈ 100s of ns). Readout sends a microwave tone to a resonator and amplifies the reflected signal with cryogenic amplifiers.</p>' + modeBtn('See native gates in the Decompose Lab', 'decompose')) +
        quizHTML('ece') + links('toffoli', 'transpile', 'qasm') },
    { k: 'cse', ic: '💻', dept: 'CSE / IT', title: 'Algorithms & cryptography', intro: 'Where quantum computers beat classical ones, and why it matters for security.',
      body: () => lesson('Algorithms you can run now', `<p>Each loads into the Composer. Use ⏮ ▶ to execute step by step.</p>${exBtn(5)}${exBtn(6)}${exBtn(7)}${exBtn(4)}
        <table class="tt wide"><tr><th>Algorithm</th><th>Problem</th><th>Speed-up</th></tr><tr><td>Deutsch–Jozsa</td><td>constant vs balanced function</td><td>exponential (in queries)</td></tr><tr><td>Grover</td><td>unstructured search</td><td>quadratic: √N</td></tr><tr><td>QFT / phase estimation</td><td>finding periods & eigenvalues</td><td>exponential (the core of Shor)</td></tr><tr><td>Shor</td><td>factoring integers</td><td>super-polynomial</td></tr></table>`, true) +
        `<div class="panel inset"><h3>🔐 BB84 quantum key distribution</h3><p class="small muted">Alice sends single photons in random bases. Bob measures in random bases. They keep only the bits where the bases matched. Turn on Eve and watch the error rate betray her: measuring a quantum state disturbs it.</p><div id="bbBox"></div></div>` +
        lesson("Shor's algorithm & RSA", '<p>RSA security rests on factoring being hard. Shor\'s algorithm turns factoring into <b>period finding</b> (find r with aʳ ≡ 1 mod N), which the Quantum Fourier Transform solves efficiently. Breaking RSA-2048 is estimated to need on the order of a million noisy physical qubits running error-corrected logic. Not possible today, but "harvest now, decrypt later" attacks make it a present concern.</p>' + exBtn(7, 'See the QFT (heart of Shor)')) +
        lesson('Post-quantum cryptography', '<p>The fix is classical: new math problems believed hard even for quantum computers (mostly lattices). NIST standardised ML-KEM (FIPS 203) for key exchange, and ML-DSA (FIPS 204) and SLH-DSA (FIPS 205) for signatures, in 2024. QKD (like BB84) is the physics-based alternative.</p>') +
        quizHTML('cse') + links('shor', 'bb84', 'pqc', 'basics') },
    { k: 'ml', ic: '🤖', dept: 'AI & Data Science', title: 'Quantum machine learning', intro: 'Variational circuits are trainable models: a circuit with tunable angles, optimised by a classical computer. That makes them the quantum cousin of a neural network.',
      body: () => lesson('The QML recipe', '<ol><li><b>Encode</b> data into qubits (e.g. angle encoding: RY(x)).</li><li>Apply a <b>trainable ansatz</b>: rotation angles θ are the weights.</li><li><b>Measure</b> to get a prediction (probability of |1⟩).</li><li>A <b>classical optimiser</b> updates θ using gradients from the <b>parameter-shift rule</b>: ∂f/∂θ = [f(θ+π/2) − f(θ−π/2)]/2.</li></ol><p>This hybrid quantum-classical loop is how VQE (chemistry) and QAOA (optimisation) work too.</p>', true) +
        `<div class="panel inset"><h3>🧠 Train a single-qubit "quantum neuron"</h3><p class="small muted">Binary classifier P(1) = sin²((w·x + b)/2). Press Train and watch gradient descent with exact parameter-shift gradients. Points with a white ring are misclassified.</p><div id="qnBox"></div></div>` +
        lesson('Beyond one qubit', '<p><b>Quantum kernels</b> map data into huge Hilbert spaces and measure similarity there. <b>Challenges:</b> loading big datasets is slow, deep random circuits suffer <b>barren plateaus</b> (vanishing gradients), and noise limits depth. Proven practical advantage for ML is still an open research question, which makes it a great area for student research.</p>' + tryBtn('Try a 2-qubit variational circuit', 'qubit[2] q;\nbit[2] c;\nry(0.8) q[0];\nry(1.9) q[1];\ncx q[0], q[1];\nry(0.4) q[0];\nry(-0.7) q[1];', 'Variational ansatz')) +
        quizHTML('ml') + links('qml', 'qmlLib', 'docs') },
    { k: 'mech', ic: '❄️', dept: 'MECH', title: 'Cryogenics & quantum hardware engineering', intro: 'A quantum computer is mostly a refrigerator. Superconducting qubits live at about 10 mK, colder than deep space, inside a dilution refrigerator.',
      body: () => `<div class="panel inset"><h3>🧊 Dilution refrigerator explorer</h3><div id="cryoBox"></div></div>` +
        lesson('Engineering challenges', '<ul><li><b>Heat load:</b> only microwatts of cooling at 10 mK. Every coax line must be thermally anchored and attenuated at each stage.</li><li><b>Vibration:</b> pulse-tube coolers vibrate; mechanical decoupling protects the chip.</li><li><b>Magnetic shielding:</b> mu-metal and superconducting shields keep stray fields out.</li><li><b>Materials:</b> high-purity copper for thermal links, superconducting NbTi lines for low heat conduction.</li><li><b>Scaling:</b> thousands of qubits need thousands of lines. Cryo-CMOS and flex cabling are active research areas.</li></ul>', true) +
        lesson('Qubit technologies compared', '<table class="tt wide"><tr><th>Platform</th><th>Operating temperature</th><th>Who</th></tr><tr><td>Superconducting circuits</td><td>≈ 10–20 mK (dilution fridge)</td><td>IBM, Google</td></tr><tr><td>Trapped ions</td><td>ions laser-cooled in ultra-high vacuum; chamber can be near room temperature or cryogenic</td><td>Quantinuum, IonQ</td></tr><tr><td>Neutral atoms</td><td>laser-cooled atoms (µK) in optical tweezers</td><td>QuEra, Pasqal</td></tr><tr><td>Photonics</td><td>mostly room temperature; single-photon detectors often cryogenic</td><td>Xanadu, PsiQuantum</td></tr><tr><td>Spin qubits in silicon</td><td>≈ 0.1–1 K</td><td>Intel, research labs</td></tr></table>') +
        quizHTML('mech') + links('dilution', 'learning') },
    { k: 'eee', ic: '⚡', dept: 'EEE / Physics', title: 'Noise, decoherence & error correction', intro: 'Qubits leak information to their environment. Understanding noise and correcting it is the central engineering problem of quantum computing.',
      body: () => lesson('T₁, T₂ and gate errors', '<p><b>T₁</b> (energy relaxation): |1⟩ decays to |0⟩, like a capacitor discharging. <b>T₂</b> (dephasing): the phase randomises. Gates and readout add their own errors. The Noise Lab lets you dial each one in and watch the fidelity fall.</p>' + modeBtn('Open the Noise Lab', 'noise'), true) +
        lesson('3-qubit bit-flip code (with syndrome & correction)', '<p>Copy the data qubit\'s <i>parity</i> onto 3 qubits: α|000⟩ + β|111⟩. Two ancilla qubits measure parities q0⊕q1 and q1⊕q2 (the <b>syndrome</b>) without revealing α or β. Toffolis fix the flipped qubit. Pick where the error strikes, then compare q[0]\'s Bloch sphere at the end with the start (RY(π/3)).</p>' +
          [-1, 0, 1, 2].map((e) => tryBtn(e < 0 ? 'No error' : `X error on q[${e}]`, bitflipCode(e), 'Bit-flip code')).join('') +
          '<p class="small muted">Real machines use the <b>surface code</b>, which corrects bit AND phase flips with many physical qubits per logical qubit.</p>') +
        quizHTML('eee') + links('noise', 'aerNoise', 'aer', 'qec') },
    { k: 'res', ic: '📚', dept: 'All', title: 'Resource library', intro: 'Hand-picked official documentation and courses for going further. All links open in a new tab.',
      body: () => `<div class="res-grid">
        <div class="panel inset"><h3>🐍 Qiskit programming</h3>${links('qiskit', 'docs', 'api', 'transpile')}</div>
        <div class="panel inset"><h3>📜 OpenQASM</h3>${links('qasm')}<p class="small muted">Every circuit in QuantumXplore is live OpenQASM 3: edit it in the Composer's code panel.</p></div>
        <div class="panel inset"><h3>🌫 Noise & simulation</h3>${links('noise', 'aer', 'aerNoise')}</div>
        <div class="panel inset"><h3>🎓 Courses</h3>${links('learning', 'basics', 'qml')}</div>
        <div class="panel inset"><h3>🔐 Cryptography</h3>${links('pqc', 'bb84', 'shor')}</div>
        <div class="panel inset"><h3>🔧 Hardware & theory</h3>${links('dilution', 'toffoli', 'qec')}</div></div>` },
  ];
  const AC = { k: 'start' };
  function drawNav() {
    $('#learnNav').innerHTML = TRACKS.map((t) => `<button class="tnav ${t.k === AC.k ? 'on' : ''}" data-k="${t.k}"><span class="tic">${t.ic}</span><span><small>${esc(t.dept)}</small>${esc(t.title)}</span></button>`).join('');
    $$('#learnNav .tnav').forEach((b) => b.onclick = () => { AC.k = b.dataset.k; drawNav(); drawTrack(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }
  function drawTrack() {
    const t = TRACKS.find((x) => x.k === AC.k);
    $('#learnBody').innerHTML = `<div class="track-hero"><span class="tic big">${t.ic}</span><div><small class="muted">${esc(t.dept)} track</small><h2>${esc(t.title)}</h2><p class="muted">${esc(t.intro)}</p></div></div>${t.body()}`;
    $$('#learnBody .try').forEach((b) => b.onclick = () => {
      if (b.dataset.mode) { QF.setMode(b.dataset.mode); return; }
      QF.loadCircuit(QF.fromQasm(HDR + b.dataset.q), `Loaded "${b.dataset.name}"`); $('#circName').value = b.dataset.name; QF.setMode('composer');
    });
    $$('#learnBody .quiz').forEach((qz) => $$('.qq', qz).forEach((qq) => $$('.qo', qq).forEach((o) => o.onclick = () => {
      const [, , ans, why] = QUIZ[qz.dataset.k][+qq.dataset.i], ok = +o.dataset.j === ans;
      $$('.qo', qq).forEach((x) => x.classList.toggle('right', +x.dataset.j === ans && ok));
      o.classList.toggle('wrong', !ok);
      $('.qwhy', qq).innerHTML = (ok ? '✅ Correct! ' : '❌ Not quite. ') + esc(why);
    })));
    drawArith(); drawBB(); drawQN(); drawCryo();
  }
  QF.openTrack = (k) => { AC.k = k; drawNav(); drawTrack(); QF.setMode('learn'); };
  document.addEventListener('DOMContentLoaded', () => { drawNav(); drawTrack(); });
  const prev = QF.onMode;
  QF.onMode = (m) => { if (prev) prev(m); if (m === 'learn') { drawTrack(); } };
  QF.ARITH = ARITH; QF.arithQasm = arithQasm; QF.runArith = runArith; QF.bitflipCode = bitflipCode;
})(window.QF);
