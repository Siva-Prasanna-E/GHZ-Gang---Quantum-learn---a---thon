/* QuantumXplore — automated state synthesis (target state -> circuit) and guided missions */
(function (QF) {
  'use strict';
  const { C, PI } = QF;

  // Grover–Rudolph style state preparation with exact phases.
  function synthesize(n, ampsIn) {
    let norm = Math.sqrt(ampsIn.reduce((a, z) => a + C.abs2(z), 0));
    if (norm < 1e-12) throw new Error('All amplitudes are zero.');
    const amps = ampsIn.map((z) => C.scale(z, 1 / norm));
    const ops = [], steps = [];
    const lastOn = (q) => { for (let i = ops.length - 1; i >= 0; i--) if (QF.opQubits(ops[i]).includes(q)) return i; return -1; };
    const pushX = (q) => { const i = lastOn(q); if (i >= 0 && ops[i].g === 'x' && !ops[i].controls.length && ops[i].targets[0] === q) ops.splice(i, 1); else ops.push({ g: 'x', targets: [q], controls: [] }); };
    const bits = (v, w) => v.toString(2).padStart(w, '0');

    for (let j = n - 1; j >= 0; j--) {
      const hi = n - 1 - j; // number of already-prepared qubits above j
      for (let p = 0; p < (1 << hi); p++) {
        let m0 = 0, m1 = 0;
        for (let i = 0; i < amps.length; i++) {
          if ((i >> (j + 1)) !== p) continue;
          if ((i >> j) & 1) m1 += C.abs2(amps[i]); else m0 += C.abs2(amps[i]);
        }
        if (m0 + m1 < 1e-12) continue;
        const th = 2 * Math.atan2(Math.sqrt(m1), Math.sqrt(m0));
        if (th < 1e-9) continue;
        const ctr = [], zeros = [];
        for (let b = 0; b < hi; b++) { const q = j + 1 + b; ctr.push(q); if (!((p >> b) & 1)) zeros.push(q); }
        zeros.forEach(pushX);
        ops.push({ g: 'ry', targets: [j], controls: ctr, params: [th] });
        zeros.forEach(pushX);
        steps.push(hi ? `When ${hi === 1 ? `q[${n - 1}]` : `q[${n - 1}..${j + 1}]`} = ${bits(p, hi)}: split q[${j}] with RY(${QF.fmtAngle(th)}) → P(1) = ${QF.fmtNum(m1 / (m0 + m1))}`
          : `Split q[${j}] with RY(${QF.fmtAngle(th)}) → P(q[${j}]=1) = ${QF.fmtNum(m1)}`);
      }
    }
    // phases
    let ref = null;
    for (let k = 0; k < amps.length; k++) {
      if (C.abs(amps[k]) < 1e-9) continue;
      const ph = C.arg(amps[k]); if (ref === null) { ref = ph; continue; }
      const d = QF.normAng(ph - ref); if (Math.abs(d) < 1e-9) continue;
      const zeros = []; for (let q = 0; q < n; q++) if (!((k >> q) & 1)) zeros.push(q);
      zeros.forEach(pushX);
      ops.push({ g: 'p', targets: [0], controls: [...Array(n).keys()].slice(1), params: [d] });
      zeros.forEach(pushX);
      steps.push(`Give |${bits(k, n)}⟩ a phase of ${QF.fmtAngle(d)} using a ${n > 1 ? 'multi-controlled ' : ''}phase gate`);
    }
    const st = QF.simulate(n, ops);
    let ov = [0, 0]; for (let i = 0; i < amps.length; i++) ov = C.add(ov, C.mul(C.conj(amps[i]), [st.re[i], st.im[i]]));
    return { ops, steps, fidelity: C.abs2(ov), amps };
  }

  function fidelity(st, target) {
    let ov = [0, 0]; const nrm = Math.sqrt(target.reduce((a, z) => a + C.abs2(z), 0));
    for (let i = 0; i < target.length; i++) ov = C.add(ov, C.mul(C.conj(target[i]), [st.re[i], st.im[i]]));
    return C.abs2(ov) / (nrm * nrm);
  }

  const r = (x) => [x, 0], s2 = Math.SQRT1_2;
  const vec = (n, map) => { const v = [...Array(1 << n)].map(() => [0, 0]); for (const k in map) v[parseInt(k, 2)] = map[k]; return v; };
  const MISSIONS = [
    { id: 'flip', lvl: 'Basics', title: 'Flip the bit', n: 1, par: 1, target: vec(1, { 1: r(1) }), goal: 'Turn |0⟩ into |1⟩.', hint: 'The quantum NOT gate is X. Watch the Bloch arrow flip from north pole to south pole.', concept: 'Bit flip' },
    { id: 'coin', lvl: 'Basics', title: 'Quantum coin', n: 1, par: 1, target: vec(1, { 0: r(s2), 1: r(s2) }), goal: 'Make a perfect 50/50 superposition |+⟩.', hint: 'Hadamard (H) moves the arrow from the pole to the equator.', concept: 'Superposition' },
    { id: 'minus', lvl: 'Basics', title: 'The hidden minus', n: 1, par: 2, target: vec(1, { 0: r(s2), 1: r(-s2) }), goal: 'Make |−⟩ = (|0⟩ − |1⟩)/√2. Same probabilities as |+⟩ — different phase!', hint: 'Try H then Z. Notice the probability bars don\'t change but the colour (phase) does.', concept: 'Phase' },
    { id: 'imag', lvl: 'Basics', title: 'Into the imaginary', n: 1, par: 2, target: vec(1, { 0: r(s2), 1: [0, s2] }), goal: 'Make |+i⟩ = (|0⟩ + i|1⟩)/√2.', hint: 'H then S. The S gate rotates the arrow 90° around the equator.', concept: 'Complex phase' },
    { id: 'tilt', lvl: 'Basics', title: '75 / 25 split', n: 1, par: 1, target: vec(1, { 0: r(Math.sqrt(0.75)), 1: r(0.5) }), goal: 'Make a qubit that reads 0 with 75% and 1 with 25%.', hint: 'Use RY(θ). P(1) = sin²(θ/2) = 0.25 → θ = π/3.', concept: 'Rotations' },
    { id: 'bell', lvl: 'Entanglement', title: 'Bell pair', n: 2, par: 2, target: vec(2, { '00': r(s2), '11': r(s2) }), goal: 'Create (|00⟩ + |11⟩)/√2 — two qubits that always agree.', hint: 'H on q[0], then CNOT with control q[0] and target q[1]. Watch both Bloch arrows shrink to the centre: that is entanglement!', concept: 'Entanglement' },
    { id: 'psi', lvl: 'Entanglement', title: 'Always disagree', n: 2, par: 3, target: vec(2, { '01': r(s2), '10': r(s2) }), goal: 'Create (|01⟩ + |10⟩)/√2.', hint: 'Make a Bell pair, then flip one qubit with X.', concept: 'Entanglement' },
    { id: 'singlet', lvl: 'Entanglement', title: 'The singlet', n: 2, par: 4, target: vec(2, { '01': r(s2), '10': r(-s2) }), goal: 'Create (|01⟩ − |10⟩)/√2.', hint: 'Start from X on q[0] and X on q[1]... or build Ψ+ and add a Z in the right place.', concept: 'Entanglement + phase' },
    { id: 'ghz', lvl: 'Entanglement', title: 'GHZ — three-way link', n: 3, par: 3, target: vec(3, { '000': r(s2), '111': r(s2) }), goal: 'Create (|000⟩ + |111⟩)/√2.', hint: 'H on q[0], then a chain of CNOTs: q[0]→q[1], q[1]→q[2].', concept: 'Multi-qubit entanglement' },
    { id: 'uniform', lvl: 'Algorithms', title: 'Every answer at once', n: 3, par: 3, target: vec(3, { '000': r(Math.sqrt(1 / 8)), '001': r(Math.sqrt(1 / 8)), '010': r(Math.sqrt(1 / 8)), '011': r(Math.sqrt(1 / 8)), '100': r(Math.sqrt(1 / 8)), '101': r(Math.sqrt(1 / 8)), '110': r(Math.sqrt(1 / 8)), '111': r(Math.sqrt(1 / 8)) }), goal: 'Put 3 qubits in an equal superposition of all 8 states — the first step of most quantum algorithms.', hint: 'One H on every qubit.', concept: 'Quantum parallelism' },
    { id: 'kick', lvl: 'Algorithms', title: 'Phase kickback', n: 2, par: 4, target: vec(2, { '00': r(0.5), '01': r(-0.5), '10': r(-0.5), '11': r(0.5) }), goal: 'Make (|0⟩ − |1⟩)/√2 on q[0] using a CNOT whose TARGET is |−⟩.', hint: 'X then H on q[1] makes |−⟩. H on q[0]. CNOT q[0]→q[1] "kicks" the minus sign back onto the control!', concept: 'Kickback (Deutsch–Jozsa)' },
    { id: 'w', lvl: 'Challenge', title: 'The W state', n: 3, par: 6, target: vec(3, { '001': r(Math.sqrt(1 / 3)), '010': r(Math.sqrt(1 / 3)), '100': r(Math.sqrt(1 / 3)) }), goal: 'Create (|001⟩ + |010⟩ + |100⟩)/√3. Hard! Try the State → Circuit tool for inspiration.', hint: 'RY(2·acos(1/√3)) on q[0]; controlled-H style splits; CNOTs to tidy up. Or let the synthesiser show you one answer.', concept: 'Synthesis' },
  ];

  Object.assign(QF, { synthesize, fidelity, MISSIONS });
})(window.QF);
