/* QuantumXplore — examples gallery + guided demo tour (presenter mode) */
(function (QF) {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => QF.esc(s);
  const H = 'OPENQASM 3.0;\ninclude "stdgates.inc";\n';

  // ---------------- examples gallery ----------------
  const EXAMPLES = [
    { title: 'Superposition', tag: 'Basics', desc: 'One Hadamard: the arrow moves from the north pole to the equator. 50/50 bars.',
      q: 'qubit[1] q;\nbit[1] c;\nh q[0];' },
    { title: 'Phase is real', tag: 'Basics', desc: 'H, then S and Z. The bars never change, but their colour (phase) and the Bloch arrow do.',
      q: 'qubit[1] q;\nbit[1] c;\nh q[0];\ns q[0];\nz q[0];' },
    { title: 'Bell state', tag: 'Entanglement', desc: 'H + CNOT. Both Bloch arrows collapse to the centre: neither qubit has a state of its own.',
      q: 'qubit[2] q;\nbit[2] c;\nh q[0];\ncx q[0], q[1];' },
    { title: 'GHZ state', tag: 'Entanglement', desc: 'Three qubits that always agree: (|000⟩ + |111⟩)/√2.',
      q: 'qubit[3] q;\nbit[3] c;\nh q[0];\ncx q[0], q[1];\ncx q[1], q[2];' },
    { title: 'Quantum teleportation', tag: 'Protocol', desc: 'q[0]\'s state is moved to q[2] using a Bell pair. Compare the q[0] Bloch sphere at step 1 with q[2] at the end (deferred-measurement version).',
      q: 'qubit[3] q;\nbit[3] c;\nU(1.1, 0.6, 0) q[0];\nh q[1];\ncx q[1], q[2];\ncx q[0], q[1];\nh q[0];\ncx q[1], q[2];\ncz q[0], q[2];' },
    { title: 'Deutsch–Jozsa', tag: 'Algorithm', desc: 'One query decides whether f is constant or balanced. Inputs read 11 ≠ 00 → balanced.',
      q: 'qubit[3] q;\nbit[2] c;\nx q[2];\nh q[0];\nh q[1];\nh q[2];\ncx q[0], q[2];\ncx q[1], q[2];\nh q[0];\nh q[1];\nc[0] = measure q[0];\nc[1] = measure q[1];' },
    { title: 'Grover search (2 qubits)', tag: 'Algorithm', desc: 'Finds the marked item |11⟩ in a single iteration with 100% probability. Use ▶ to watch the amplitude get amplified.',
      q: 'qubit[2] q;\nbit[2] c;\nh q[0];\nh q[1];\ncz q[0], q[1];\nh q[0];\nh q[1];\nx q[0];\nx q[1];\ncz q[0], q[1];\nx q[0];\nx q[1];\nh q[0];\nh q[1];' },
    { title: 'Quantum Fourier Transform', tag: 'Algorithm', desc: 'QFT of |101⟩: equal bars, rainbow phases. The colour ramp IS the Fourier frequency.',
      q: 'qubit[3] q;\nbit[3] c;\nx q[0];\nx q[2];\nbarrier q[0], q[1], q[2];\nh q[2];\ncp(pi/2) q[1], q[2];\ncp(pi/4) q[0], q[2];\nh q[1];\ncp(pi/2) q[0], q[1];\nh q[0];\nswap q[0], q[2];' },
    { title: 'Phase kickback', tag: 'Concept', desc: 'A CNOT whose target is |−⟩ flips the CONTROL\'s phase: the secret behind most quantum algorithms.',
      q: 'qubit[2] q;\nbit[2] c;\nx q[1];\nh q[1];\nh q[0];\ncx q[0], q[1];' },
    { title: 'Half adder (1 + 1)', tag: 'ECE · Arithmetic', desc: 'CNOT = XOR (sum), Toffoli = AND (carry). Measures carry=1, sum=0 → binary 10 = 2.',
      q: 'qubit[3] q;\nbit[2] c;\nx q[0];\nx q[1];\nbarrier q[0], q[1], q[2];\nccx q[0], q[1], q[2];\ncx q[0], q[1];\nc[0] = measure q[1];\nc[1] = measure q[2];' },
    { title: 'Full adder (1 + 1 + 1)', tag: 'ECE · Arithmetic', desc: 'Reversible full adder: sum lands on the carry-in wire, b is restored. Result cout,sum = 11 = 3.',
      q: 'qubit[4] q;\nbit[2] c;\nx q[0];\nx q[1];\nx q[2];\nbarrier q[0], q[1], q[2], q[3];\nccx q[0], q[1], q[3];\ncx q[0], q[1];\nccx q[1], q[2], q[3];\ncx q[1], q[2];\ncx q[0], q[1];\nc[0] = measure q[2];\nc[1] = measure q[3];' },
    { title: 'Half subtractor (0 − 1)', tag: 'ECE · Arithmetic', desc: 'diff = a⊕b, borrow = ¬a·b. 0 − 1 gives diff 1 with borrow 1.',
      q: 'qubit[3] q;\nbit[2] c;\nx q[1];\nbarrier q[0], q[1], q[2];\nx q[0];\nccx q[0], q[1], q[2];\nx q[0];\ncx q[0], q[1];\nc[0] = measure q[1];\nc[1] = measure q[2];' },
    { title: '2×2-bit multiplier (3 × 2)', tag: 'ECE · Arithmetic', desc: '8 qubits: Toffolis build partial products, 4-controlled X gates handle the carry. Output p3..p0 = 0110 = 6.',
      q: 'qubit[8] q;\nbit[4] c;\nx q[0];\nx q[1];\nx q[3];\nbarrier q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7];\nccx q[0], q[2], q[4];\nccx q[1], q[2], q[5];\nccx q[0], q[3], q[5];\nccx q[1], q[3], q[6];\nctrl(4) @ x q[0], q[1], q[2], q[3], q[6];\nctrl(4) @ x q[0], q[1], q[2], q[3], q[7];\nc[0] = measure q[4];\nc[1] = measure q[5];\nc[2] = measure q[6];\nc[3] = measure q[7];' },
    { title: 'Quantum parallel adder', tag: 'ECE · Arithmetic', desc: 'Half adder with H on both inputs: all four additions (0+0, 0+1, 1+0, 1+1) are computed in ONE run.',
      q: 'qubit[3] q;\nbit[3] c;\nh q[0];\nh q[1];\nbarrier q[0], q[1], q[2];\nccx q[0], q[1], q[2];\ncx q[0], q[1];' },
  ];
  function openExamples() {
    QF.openModal(`<h2>📚 Example circuits</h2><p class="muted small">Famous circuits, ready to explore. Loading one replaces the current circuit (Ctrl+Z brings it back).</p>
      <div class="ex-grid">${EXAMPLES.map((e, i) => `<button class="ex" data-i="${i}"><span class="chip">${esc(e.tag)}</span><b>${esc(e.title)}</b><span class="small muted">${esc(e.desc)}</span></button>`).join('')}</div>`);
    $$('.ex').forEach((b) => b.onclick = () => loadExample(+b.dataset.i));
  }
  function loadExample(i) {
    const e = EXAMPLES[i];
    QF.loadCircuit(QF.fromQasm(H + e.q), `Loaded "${e.title}"`);
    $('#circName').value = e.title; $('#modal').hidden = true; QF.setMode('composer');
  }

  // ---------------- guided demo tour ----------------
  const qasm = (body) => QF.loadCircuit(QF.fromQasm(H + body));
  const lastOpId = () => QF.S.c.ops.reduce((m, o) => Math.max(m, o.id), 0);
  const STEPS = [
    { t: 'Meet the qubit', spot: '#blochGrid', x: 'A qubit starts in |0⟩, the north pole of its Bloch sphere. The probability chart says it will read 0 every time.',
      run: () => { QF.setMode('composer'); qasm('qubit[1] q;\nbit[1] c;'); } },
    { t: 'Superposition', spot: '#blochGrid', x: 'We drop a Hadamard (H). The arrow swings down to the equator: now 0 and 1 are equally likely. Watch the bars split 50/50.',
      run: () => qasm('qubit[1] q;\nbit[1] c;\nh q[0];') },
    { t: 'Phase: the invisible part', spot: '#probIdeal', x: 'Add a Z gate. The probabilities do NOT change, but the bar for |1⟩ turns cyan (phase 180°) and the arrow flips to |−⟩. Phase is real, it just hides from measurement.',
      run: () => qasm('qubit[1] q;\nbit[1] c;\nh q[0];\nz q[0];') },
    { t: 'The maths, live', spot: '#svTable', x: 'Every view comes from one statevector. Here it is: amplitudes, probabilities and phases, updated with every gate you drag.',
      run: () => {} },
    { t: 'Entanglement', spot: '#blochGrid', x: 'Two qubits: H then CNOT. Both arrows shrink to the centre (pink glow) because neither qubit has a state of its own. The entanglement meter goes to 1.',
      run: () => qasm('qubit[2] q;\nbit[2] c;\nh q[0];\ncx q[0], q[1];') },
    { t: 'Control & target, like IBM Composer', spot: '#editPanel', x: 'Click any gate to edit it. Pick which qubit is the control ● and which is the target ⊕, flip them with ⇅, or add more controls to make a Toffoli.',
      run: () => { QF.S.sel = lastOpId(); QF.render(); } },
    { t: 'Registers', spot: '#modal .modal-card', x: 'Quantum and classical registers can be added, renamed, resized or removed, just like "Manage registers" in IBM Composer.',
      run: () => { QF.S.sel = null; QF.render(); $('#btnRegs').click(); } },
    { t: 'Measure & run shots', spot: '#probShots', x: 'Measure both qubits and run 1024 shots. Only 00 and 11 ever appear: the qubits are perfectly correlated. Try the noise slider to see real-hardware errors.',
      run: () => { $('#modal').hidden = true; $('#measureAll').click(); $('#probTabs [data-p=shots]').click(); $('#runShots').click(); } },
    { t: 'Execute one step at a time', spot: '.scrubber', x: 'Like IBM Composer\'s Inspect mode: ⏮ goes back to the start, and each click of ▶ executes exactly one step. All views and the "executed" line show what that gate did. We are now at step 1: only the H has run.',
      run: () => { $('#probTabs [data-p=ideal]').click(); QF.stepTo(1); } },
    { t: 'Circuit ⇄ code', spot: '.right', x: 'The circuit is also OpenQASM 3 (editable both ways) and Qiskit. Copy it and run it on real IBM quantum hardware.',
      run: () => {} },
    { t: 'Decompose: what the hardware actually runs', spot: '#labOut', x: 'IBM chips only run rz, √X, X and CNOT/CZ. A Toffoli becomes 6 CNOTs + rotations. Each stage shows gate count and depth, and the rebuilt matrix is verified identical (fidelity 1.000000).',
      run: () => { const s = $('#labGate'); s.value = 'ccx'; s.dispatchEvent(new Event('change')); $('#labSrc [data-src=gate]').click(); QF.setMode('decompose'); } },
    { t: 'Any gate = three rotations', spot: '#labOut', x: 'For one qubit, every gate is e^{iα}·Rz(β)·Ry(γ)·Rz(δ). The lab finds the Euler angles and plays the native pulse sequence on the Bloch sphere.',
      run: () => { const s = $('#labGate'); s.value = 'u'; s.dispatchEvent(new Event('change')); setTimeout(() => { const p = $('#pathPlay'); if (p) p.click(); }, 300); } },
    { t: 'Automated circuit synthesis', spot: '#synOut', x: 'Describe the state you want, here the W state, and QuantumXplore designs the circuit automatically, then checks it with fidelity 1.',
      run: () => { QF.setMode('synth'); const n = $('#synN'); n.value = '3'; n.dispatchEvent(new Event('change')); [...$$('#synPresets button')].find((b) => b.textContent === 'W state').click(); } },
    { t: 'Noise Lab: real hardware is noisy', spot: '#nlOut', x: 'A density-matrix simulator with 7 physical noise types (depolarizing, bit/phase flip, T₁ amplitude damping, T₂ dephasing, 2-qubit gate and readout errors). Here is a Bell pair on a "noisy NISQ" chip: fidelity drops, the bars leak into 01/10, and the chart shows which noise hurts this circuit most.',
      run: () => { QF.setMode('noise'); const s = $('#nlSrc'); s.value = '2'; s.dispatchEvent(new Event('change')); [...$$('#nlPresets button')].find((b) => b.textContent === 'Noisy NISQ').click(); } },
    { t: 'ECE: quantum arithmetic', spot: '#arithBox', x: 'The Academy has a track for every department. ECE students flip input bits on reversible adders, subtractors and multipliers, check them against the truth table, and can even feed in superposition to add every input at once.',
      run: () => QF.openTrack('ece') },
    { t: 'MECH, CSE, AI/ML, EEE…', spot: '#cryoBox', x: 'MECH: why a quantum computer is a 10 mK refrigerator (slide the temperature and watch the qubit melt). CSE: BB84 key distribution with an eavesdropper. AI/ML: train a quantum neuron. EEE: noise & error correction. Each track ends with a quiz and official IBM/Qiskit links.',
      run: () => QF.openTrack('mech') },
    { t: 'Learn by doing: Missions', spot: '#missionGrid', x: '12 guided challenges, from flipping a bit to building the W state, with live match % and stars. That\'s QuantumXplore: from zero to circuit, for every department.',
      run: () => QF.setMode('missions') },
  ];
  const T = { i: -1, saved: null, auto: null };
  function spot(sel) {
    $$('.spot').forEach((e) => e.classList.remove('spot'));
    const el = sel && $(sel); if (!el) return;
    el.classList.add('spot');
    setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
  }
  function show(i) {
    T.i = Math.max(0, Math.min(STEPS.length - 1, i)); const s = STEPS[T.i];
    try { s.run(); } catch (e) { console.warn(e); }
    setTimeout(() => spot(s.spot), 60);
    const card = $('#tour'); card.hidden = false;
    card.innerHTML = `<div class="tour-prog"><i style="width:${((T.i + 1) / STEPS.length) * 100}%"></i></div>
      <div class="tour-h"><span class="tour-n">${T.i + 1}/${STEPS.length}</span><b>${esc(s.t)}</b><button class="x" id="tourX" title="Exit demo (Esc)">✕</button></div>
      <p>${esc(s.x)}</p>
      <div class="row"><button id="tourPrev" ${T.i ? '' : 'disabled'}>◀ Back</button><button id="tourAuto">${T.auto ? '⏸ Pause' : '⏵ Auto-play'}</button><button id="tourNext" class="primary">${T.i === STEPS.length - 1 ? 'Finish ✓' : 'Next ▶'}</button></div>`;
    $('#tourPrev').onclick = () => show(T.i - 1);
    $('#tourNext').onclick = () => (T.i === STEPS.length - 1 ? end() : show(T.i + 1));
    $('#tourX').onclick = end;
    $('#tourAuto').onclick = () => { if (T.auto) { clearInterval(T.auto); T.auto = null; } else T.auto = setInterval(() => (T.i >= STEPS.length - 1 ? (clearInterval(T.auto), T.auto = null, show(T.i)) : show(T.i + 1)), 7000); show(T.i); };
  }
  function start() {
    T.saved = QF.snapshot(QF.S.c); $('#modal').hidden = true; document.body.classList.add('touring'); show(0);
  }
  function end() {
    clearInterval(T.auto); T.auto = null; $('#tour').hidden = true; $('#modal').hidden = true; spot(null); document.body.classList.remove('touring');
    if (T.saved) { QF.loadCircuit(QF.restore(T.saved)); T.saved = null; }
    QF.setMode('composer'); T.i = -1;
  }
  QF.startTour = start;
  document.addEventListener('keydown', (e) => {
    if (T.i < 0 || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (e.key === 'Escape') end();
    else if (e.key === 'PageDown' || (e.key === ' ' && !e.target.closest('button'))) { e.preventDefault(); T.i === STEPS.length - 1 ? end() : show(T.i + 1); }
    else if (e.key === 'PageUp') show(T.i - 1);
  }, true);
  document.addEventListener('DOMContentLoaded', () => {
    $('#btnExamples').onclick = openExamples;
    $('#btnDemo').onclick = start;
  });
  QF.EXAMPLES = EXAMPLES;
})(window.QF);
