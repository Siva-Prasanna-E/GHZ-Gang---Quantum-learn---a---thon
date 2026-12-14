/* QuantumXplore — Noise Lab: density-matrix simulator with Kraus channels + interactive playground */
(function (QF) {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const { C, GATES, esc } = QF;

  // ---------- density matrix ρ (N×N, row-major) ----------
  function rhoZero(n) { const N = 1 << n; const re = new Float64Array(N * N), im = new Float64Array(N * N); re[0] = 1; return { n, N, re, im }; }
  const conjM = (M) => M.map((r) => r.map((z) => [z[0], -z[1]]));
  // apply op to every column (ket side), then conj(op) to every row (bra side):  ρ -> U ρ U†
  function sideApply(R, op, ket) {
    const N = R.N, v = { n: R.n, re: new Float64Array(N), im: new Float64Array(N) };
    for (let k = 0; k < N; k++) {
      for (let i = 0; i < N; i++) { const idx = ket ? i * N + k : k * N + i; v.re[i] = R.re[idx]; v.im[i] = R.im[idx]; }
      QF.applyUnitary(v, op);
      for (let i = 0; i < N; i++) { const idx = ket ? i * N + k : k * N + i; R.re[idx] = v.re[i]; R.im[idx] = v.im[i]; }
    }
  }
  function applyOpRho(R, op) {
    sideApply(R, op, true);
    const c = op.g === 'swap' ? op : { ...op, m: conjM(QF.gateMatrix(op)) };
    sideApply(R, c, false);
  }
  function applyKraus(R, q, Ks) {
    const out = { n: R.n, N: R.N, re: new Float64Array(R.re.length), im: new Float64Array(R.im.length) };
    for (const K of Ks) {
      const T = { n: R.n, N: R.N, re: R.re.slice(), im: R.im.slice() };
      sideApply(T, { g: 'u1', targets: [q], controls: [], m: K }, true);
      sideApply(T, { g: 'u1', targets: [q], controls: [], m: conjM(K) }, false);
      for (let i = 0; i < out.re.length; i++) { out.re[i] += T.re[i]; out.im[i] += T.im[i]; }
    }
    R.re = out.re; R.im = out.im;
  }
  const s = Math.sqrt, M = (a, b, c, d) => [[a, b], [c, d]], r0 = [0, 0], R1 = (x) => [x, 0];
  const KRAUS = {
    depol: (p) => [M(R1(s(1 - 3 * p / 4)), r0, r0, R1(s(1 - 3 * p / 4))), M(r0, R1(s(p / 4)), R1(s(p / 4)), r0), M(r0, [0, -s(p / 4)], [0, s(p / 4)], r0), M(R1(s(p / 4)), r0, r0, R1(-s(p / 4)))],
    bitflip: (p) => [M(R1(s(1 - p)), r0, r0, R1(s(1 - p))), M(r0, R1(s(p)), R1(s(p)), r0)],
    phaseflip: (p) => [M(R1(s(1 - p)), r0, r0, R1(s(1 - p))), M(R1(s(p)), r0, r0, R1(-s(p)))],
    amp: (g) => [M(R1(1), r0, r0, R1(s(1 - g))), M(r0, R1(s(g)), r0, r0)],
    phase: (l) => [M(R1(1), r0, r0, R1(s(1 - l))), M(r0, r0, r0, R1(s(l)))],
  };

  const NOISES = [
    { k: 'depol', name: 'Depolarizing (1-qubit gates)', max: 0.2, color: '#d98aa8', kind: 'gate',
      what: 'After each gate the qubit is replaced by a completely random state with probability p. The most common "catch-all" error model.',
      bloch: 'The whole Bloch sphere shrinks uniformly towards its centre.', hw: 'IBM 1-qubit gate error ≈ 0.02–0.05 %',
      math: 'ρ → (1−p)ρ + p·I/2' },
    { k: 'depol2', name: 'Depolarizing (2-qubit gates)', max: 0.2, color: '#e0897e', kind: 'gate2',
      what: 'Same idea, but only after CNOT/CZ-type gates. These are 10–100× noisier than single-qubit gates on real chips.',
      bloch: 'Entangled states lose their correlations first.', hw: 'IBM 2-qubit gate error ≈ 0.2–1 %',
      math: 'ρ → (1−p)ρ + p·I/2 on each involved qubit' },
    { k: 'bitflip', name: 'Bit flip (X error)', max: 0.2, color: '#7fa7d9', kind: 'gate',
      what: 'With probability p an unwanted X gate happens: 0 ↔ 1. The quantum version of a classical bit error.',
      bloch: 'Squashes the sphere towards the X axis (Y and Z shrink).', hw: 'Pedagogical model, used in error-correction lectures',
      math: 'ρ → (1−p)ρ + p·XρX' },
    { k: 'phaseflip', name: 'Phase flip (Z error)', max: 0.2, color: '#6fb9c4', kind: 'gate',
      what: 'With probability p an unwanted Z gate happens: |1⟩ gets a minus sign. Has NO classical analogue: it destroys superposition without changing 0/1 counts.',
      bloch: 'Squashes the sphere towards the Z axis (equator collapses).', hw: 'Dominant error in many superconducting qubits',
      math: 'ρ → (1−p)ρ + p·ZρZ' },
    { k: 'amp', name: 'Amplitude damping (T₁ relaxation)', max: 0.3, color: '#d9ae62', kind: 'idle',
      what: 'Energy leaks out: |1⟩ decays to |0⟩ with probability γ per time step. Applied to EVERY qubit at every step, even idle ones.',
      bloch: 'The sphere shrinks AND slides towards the north pole |0⟩.', hw: 'IBM T₁ ≈ 100–300 µs → γ ≈ 0.1–0.3 % per layer',
      math: 'K₀ = [[1,0],[0,√(1−γ)]], K₁ = [[0,√γ],[0,0]]' },
    { k: 'phase', name: 'Phase damping (T₂ dephasing)', max: 0.3, color: '#a99be0', kind: 'idle',
      what: 'The qubit slowly "forgets" its phase because of tiny environmental fluctuations. Applied to every qubit at every step.',
      bloch: 'The equator shrinks; north/south poles are untouched.', hw: 'IBM T₂ ≈ 50–300 µs',
      math: 'K₀ = [[1,0],[0,√(1−λ)]], K₁ = [[0,0],[0,√λ]]' },
    { k: 'readout', name: 'Readout (measurement) error', max: 0.2, color: '#82b98c', kind: 'read',
      what: 'The state is fine, but the detector reports the wrong bit with probability e. A purely classical error at the very end.',
      bloch: 'Does not affect the quantum state, only the measured histogram.', hw: 'IBM readout error ≈ 0.5–3 %',
      math: 'P(read 1 | is 0) = P(read 0 | is 1) = e' },
  ];
  const PRESETS = {
    'Ideal': {},
    'IBM-like today': { depol: 0.0004, depol2: 0.006, amp: 0.002, phase: 0.003, readout: 0.015 },
    'Noisy NISQ': { depol: 0.01, depol2: 0.04, amp: 0.02, phase: 0.03, readout: 0.04 },
    'Very noisy': { depol: 0.05, depol2: 0.12, amp: 0.08, phase: 0.1, readout: 0.1 },
    'Only phase noise': { phaseflip: 0.08 },
    'Only bit flips': { bitflip: 0.08 },
  };

  // run the circuit, layer by layer; returns final ρ and per-step fidelity
  function runNoisy(n, ops, cfg, wantSteps) {
    const R = rhoZero(n), ideal = QF.zeroState(n);
    const cols = [...new Set(ops.map((o) => o.col))].sort((a, b) => a - b);
    const steps = [{ step: 0, F: 1 }];
    cols.forEach((col, si) => {
      for (const op of ops.filter((o) => o.col === col)) {
        if (GATES[op.g] && GATES[op.g].nonunitary) continue;
        applyOpRho(R, op); QF.applyUnitary(ideal, op);
        const qs = QF.opQubits(op), two = qs.length >= 2;
        for (const q of qs) {
          if (cfg.depol > 0 && !two) applyKraus(R, q, KRAUS.depol(cfg.depol));
          if (cfg.depol2 > 0 && two) applyKraus(R, q, KRAUS.depol(cfg.depol2));
          if (cfg.bitflip > 0) applyKraus(R, q, KRAUS.bitflip(cfg.bitflip));
          if (cfg.phaseflip > 0) applyKraus(R, q, KRAUS.phaseflip(cfg.phaseflip));
        }
      }
      for (let q = 0; q < n; q++) {
        if (cfg.amp > 0) applyKraus(R, q, KRAUS.amp(cfg.amp));
        if (cfg.phase > 0) applyKraus(R, q, KRAUS.phase(cfg.phase));
      }
      if (wantSteps) steps.push({ step: si + 1, F: fidelity(R, ideal) });
    });
    return { R, ideal, steps };
  }
  function fidelity(R, psi) { // <ψ|ρ|ψ>
    const N = R.N; let f = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const a = [psi.re[i], -psi.im[i]], b = [psi.re[j], psi.im[j]], r = [R.re[i * N + j], R.im[i * N + j]];
      f += C.mul(C.mul(a, r), b)[0];
    }
    return Math.max(0, Math.min(1, f));
  }
  function purity(R) { let p = 0; for (let i = 0; i < R.re.length; i++) p += R.re[i] * R.re[i] + R.im[i] * R.im[i]; return p; }
  function probsRho(R, readout, n) {
    let p = [...Array(R.N)].map((_, i) => Math.max(0, R.re[i * R.N + i]));
    if (readout > 0) for (let q = 0; q < n; q++) { const b = 1 << q; p = p.map((v, i) => (1 - readout) * v + readout * p[i ^ b]); }
    return p;
  }
  function blochRho(R, q) {
    const N = R.N, b = 1 << q; let p0 = 0, re01 = 0, im01 = 0;
    for (let i = 0; i < N; i++) { if (i & b) continue; p0 += R.re[i * N + i]; re01 += R.re[i * N + (i | b)]; im01 += R.im[i * N + (i | b)]; }
    return { x: 2 * re01, y: -2 * im01, z: 2 * p0 - 1 };
  }
  QF.noisy = { runNoisy, fidelity, purity, probsRho, blochRho, KRAUS, NOISES };

  // ---------- UI ----------
  const NL = { cfg: { depol: 0, depol2: 0, bitflip: 0, phaseflip: 0, amp: 0, phase: 0, readout: 0 }, src: 'composer', blochs: [], sweepT: null };
  const SOURCES = { composer: 'My Composer circuit', 2: 'Bell state', 3: 'GHZ state', 6: 'Grover search', 7: 'Quantum Fourier Transform', 4: 'Quantum teleportation' };

  function getCircuit() {
    if (NL.src === 'composer') return QF.S.c;
    return QF.fromQasm('OPENQASM 3.0;\ninclude "stdgates.inc";\n' + QF.EXAMPLES[+NL.src].q);
  }
  function initNoise() {
    $('#nlSrc').innerHTML = Object.entries(SOURCES).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
    $('#nlSrc').onchange = () => { NL.src = $('#nlSrc').value; runNoise(); };
    $('#nlPresets').innerHTML = Object.keys(PRESETS).map((k) => `<button class="chip" data-k="${esc(k)}">${esc(k)}</button>`).join('');
    $$('#nlPresets button').forEach((b) => b.onclick = () => { NOISES.forEach((nz) => (NL.cfg[nz.k] = PRESETS[b.dataset.k][nz.k] || 0)); drawSliders(); runNoise(); });
    drawSliders();
    $('#nlCards').innerHTML = NOISES.map((nz) => `<div class="ncard" style="--nc:${nz.color}"><b>${esc(nz.name)}</b><p class="small">${esc(nz.what)}</p>
      <p class="small"><span class="muted">On the Bloch sphere:</span> ${esc(nz.bloch)}</p><p class="small mono">${esc(nz.math)}</p><p class="small muted">Real hardware: ${esc(nz.hw)}</p></div>`).join('');
  }
  function drawSliders() {
    $('#nlSliders').innerHTML = NOISES.map((nz) => `<div class="nsl" style="--nc:${nz.color}"><div class="nsl-h"><span class="dotc"></span>${esc(nz.name)}<b class="mono" data-v="${nz.k}">${(NL.cfg[nz.k] * 100).toFixed(1)}%</b></div>
      <input type="range" min="0" max="${nz.max}" step="0.002" value="${NL.cfg[nz.k]}" data-k="${nz.k}" /></div>`).join('');
    $$('#nlSliders input').forEach((inp) => inp.oninput = () => { NL.cfg[inp.dataset.k] = +inp.value; $(`[data-v="${inp.dataset.k}"]`).textContent = (inp.value * 100).toFixed(1) + '%'; runNoise(true); });
  }
  function lineChart(series, o) {
    const W = 520, H = 220, L = 40, B = 30, T = 12, Rr = 12;
    const xmax = o.xmax, X = (x) => L + (x / (xmax || 1)) * (W - L - Rr), Y = (y) => T + (1 - y) * (H - T - B);
    let h = `<svg class="lchart" viewBox="0 0 ${W} ${H}">`;
    for (const g of [0, 0.25, 0.5, 0.75, 1]) h += `<line class="grid" x1="${L}" x2="${W - Rr}" y1="${Y(g)}" y2="${Y(g)}"/><text class="ax" x="${L - 6}" y="${Y(g) + 4}" text-anchor="end">${g}</text>`;
    for (let i = 0; i <= 4; i++) { const xv = (xmax * i) / 4; h += `<text class="ax" x="${X(xv)}" y="${H - 10}" text-anchor="middle">${o.fmtX ? o.fmtX(xv) : +xv.toFixed(2)}</text>`; }
    h += `<text class="ax" x="${(W + L) / 2}" y="${H}" text-anchor="middle">${esc(o.xlabel)}</text><text class="ax" x="10" y="${T + 4}">${esc(o.ylabel)}</text>`;
    for (const s2 of series) {
      h += `<polyline fill="none" stroke="${s2.color}" stroke-width="2.4" points="${s2.pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')}"/>`;
      if (s2.dots) s2.pts.forEach(([x, y]) => (h += `<circle cx="${X(x)}" cy="${Y(y)}" r="3.5" fill="${s2.color}"/>`));
      if (s2.mark !== undefined) { const p = s2.pts.reduce((a, b) => (Math.abs(b[0] - s2.mark) < Math.abs(a[0] - s2.mark) ? b : a)); h += `<circle cx="${X(s2.mark)}" cy="${Y(p[1])}" r="5" fill="none" stroke="${s2.color}" stroke-width="2"/>`; }
    }
    return h + '</svg>';
  }
  function groupedBars(ideal, noisy, n) {
    const keep = ideal.map((p, i) => i).filter((i) => n <= 4 || ideal[i] > 1e-6 || noisy[i] > 0.01);
    const W = Math.max(300, keep.length * 44), H = 190, T = 16, B = 28, bw = (W - 10) / keep.length;
    let h = `<svg class="bars" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`;
    keep.forEach((i, k) => {
      const x = 5 + k * bw, ih = (H - T - B) * ideal[i], nh = (H - T - B) * noisy[i];
      h += `<g><title>|${QF.bitsLabel(i, n)}⟩ ideal ${(ideal[i] * 100).toFixed(1)}% · noisy ${(noisy[i] * 100).toFixed(1)}%</title>
        <rect x="${x + 3}" y="${T + (H - T - B) - ih}" width="${bw / 2 - 4}" height="${ih}" rx="2" class="gb-ideal"/>
        <rect x="${x + bw / 2}" y="${T + (H - T - B) - nh}" width="${bw / 2 - 4}" height="${nh}" rx="2" class="gb-noisy"/>
        <text class="blab2" x="${x + bw / 2}" y="${H - B + 14}" text-anchor="middle">${QF.bitsLabel(i, n)}</text></g>`;
    });
    return h + '</svg>';
  }
  function runNoise(fromSlider) {
    const out = $('#nlOut'); const c = getCircuit(); const n = QF.nQ(c); const ops = QF.sorted(c);
    if (n > 6) { out.innerHTML = '<div class="panel">The Noise Lab tracks a full density matrix (4ⁿ numbers), so it supports up to 6 qubits.</div>'; return; }
    const { R, ideal, steps } = runNoisy(n, ops, NL.cfg, true);
    const F = fidelity(R, ideal), P = purity(R);
    const pid = [...Array(1 << n)].map((_, i) => ideal.re[i] ** 2 + ideal.im[i] ** 2), pno = probsRho(R, NL.cfg.readout, n);
    const tvd = 0.5 * pid.reduce((a, v, i) => a + Math.abs(v - pno[i]), 0);
    const best = pid.indexOf(Math.max(...pid));
    const grade = F > 0.99 ? 'good' : F > 0.85 ? 'warnk' : 'bad';
    const verdict = F > 0.99 ? 'Excellent: the result is trustworthy.' : F > 0.85 ? 'Usable, but errors are visible. Error mitigation would help.' : F > 0.6 ? 'Heavily degraded: answers are unreliable.' : 'Mostly noise: this is why we need quantum error correction.';
    if (!fromSlider || !$('#nlKpis')) {
      out.innerHTML = `<div class="panel"><div class="kpis" id="nlKpis"></div><p id="nlVerdict" class="verdict"></p></div>
        <div class="nl-grid"><div class="panel"><h3>Ideal vs noisy probabilities</h3><div class="legend-row"><i class="sw ideal"></i> ideal <i class="sw noisy"></i> noisy (incl. readout error)</div><div id="nlBars" class="bars-wrap"></div></div>
        <div class="panel"><h3>Noisy Bloch spheres <span class="muted small">arrows shrink as information leaks</span></h3><div id="nlBloch" class="bloch-grid"></div></div></div>
        <div class="nl-grid"><div class="panel"><h3>Fidelity through the circuit</h3><p class="small muted">How close the noisy state is to the ideal one after each step. Deeper circuits = more time for errors.</p><div id="nlSteps"></div></div>
        <div class="panel"><h3>Which noise hurts THIS circuit most?</h3><p class="small muted">Each curve sweeps one noise type alone from 0 to its maximum. The circle marks your current slider.</p><div id="nlSweep"></div></div></div>`;
      NL.blochs.forEach((b) => b.destroy()); NL.blochs = [];
      const g = $('#nlBloch'); g.style.setProperty('--cols', Math.min(n, 3));
      for (let q = 0; q < n; q++) { const d = document.createElement('div'); d.className = 'bcard'; d.innerHTML = `<div class="blab">q[${q}]</div><canvas></canvas><div class="binfo"></div>`; g.appendChild(d); NL.blochs.push(new QF.Bloch($('canvas', d))); }
      requestAnimationFrame(() => NL.blochs.forEach((b) => b.resize()));
    }
    $('#nlKpis').innerHTML = `<div class="kpi ${grade}"><b>${(F * 100).toFixed(2)}%</b><span>state fidelity ⟨ψ|ρ|ψ⟩</span><div class="ebar"><i style="width:${F * 100}%"></i></div></div>
      <div class="kpi"><b>${P.toFixed(3)}</b><span>purity Tr(ρ²) · 1 = pure, ${(1 / (1 << n)).toFixed(3)} = fully random</span></div>
      <div class="kpi"><b>${(pno[best] * 100).toFixed(1)}%</b><span>chance of the ideal top answer |${QF.bitsLabel(best, n)}⟩ (ideal ${(pid[best] * 100).toFixed(0)}%)</span></div>
      <div class="kpi"><b>${(tvd * 100).toFixed(1)}%</b><span>histogram distance from ideal (TVD)</span></div>`;
    $('#nlVerdict').innerHTML = `<b>${esc(verdict)}</b> <span class="muted small">${ops.filter((o) => !GATES[o.g].nonunitary).length} gates · ${steps.length - 1} steps · ${n} qubit(s)</span>`;
    $('#nlBars').innerHTML = groupedBars(pid, pno, n);
    NL.blochs.forEach((b, q) => { const v = blochRho(R, q); b.setVector(v, !fromSlider); b.cv.parentElement.querySelector('.binfo').textContent = '|r| = ' + Math.hypot(v.x, v.y, v.z).toFixed(3); });
    $('#nlSteps').innerHTML = lineChart([{ color: '#6fb3a5', pts: steps.map((s2) => [s2.step, s2.F]), dots: true }], { xmax: Math.max(1, steps.length - 1), xlabel: 'step', ylabel: 'fidelity', fmtX: (x) => Math.round(x) });
    clearTimeout(NL.sweepT);
    NL.sweepT = setTimeout(() => {
      if (n > 4) { $('#nlSweep').innerHTML = '<p class="muted small">Sweep chart is limited to ≤ 4 qubits to keep it fast.</p>'; return; }
      const series = NOISES.filter((nz) => nz.k !== 'readout').map((nz) => {
        const pts = []; for (let k = 0; k <= 10; k++) { const v = (nz.max * k) / 10; const cfg = { [nz.k]: v }; const r = runNoisy(n, ops, cfg, false); pts.push([v, fidelity(r.R, r.ideal)]); }
        return { color: nz.color, pts, mark: NL.cfg[nz.k] };
      });
      $('#nlSweep').innerHTML = lineChart(series, { xmax: 0.3, xlabel: 'noise strength', ylabel: 'fidelity', fmtX: (x) => (x * 100).toFixed(0) + '%' }) +
        `<div class="legend-row">${NOISES.filter((nz) => nz.k !== 'readout').map((nz) => `<span><i class="sw" style="background:${nz.color}"></i>${esc(nz.name.split(' (')[0])}${nz.k === 'depol2' ? ' 2q' : ''}</span>`).join('')}</div>`;
    }, fromSlider ? 250 : 0);
  }
  document.addEventListener('DOMContentLoaded', initNoise);
  const prev = QF.onMode;
  QF.onMode = (m) => { if (prev) prev(m); if (m === 'noise') runNoise(); };
})(window.QF);
