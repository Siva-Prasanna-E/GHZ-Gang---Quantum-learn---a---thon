/* QuantumXplore — core math: complex numbers, gate library, statevector simulator */
window.QF = window.QF || {};
(function (QF) {
  'use strict';
  const PI = Math.PI;
  const EPS = 1e-9;

  // ---------- complex helpers: [re, im] ----------
  const C = {
    of: (re, im = 0) => [re, im],
    add: (a, b) => [a[0] + b[0], a[1] + b[1]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1]],
    mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]],
    conj: (a) => [a[0], -a[1]],
    scale: (a, s) => [a[0] * s, a[1] * s],
    abs2: (a) => a[0] * a[0] + a[1] * a[1],
    abs: (a) => Math.hypot(a[0], a[1]),
    arg: (a) => Math.atan2(a[1], a[0]),
    expi: (t) => [Math.cos(t), Math.sin(t)],
    div: (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; },
    sqrt: (a) => { const r = Math.sqrt(C.abs(a)), t = C.arg(a) / 2; return [r * Math.cos(t), r * Math.sin(t)]; },
  };

  // ---------- 2x2 matrix helpers ----------
  const M2 = {
    mul: (A, B) => [
      [C.add(C.mul(A[0][0], B[0][0]), C.mul(A[0][1], B[1][0])), C.add(C.mul(A[0][0], B[0][1]), C.mul(A[0][1], B[1][1]))],
      [C.add(C.mul(A[1][0], B[0][0]), C.mul(A[1][1], B[1][0])), C.add(C.mul(A[1][0], B[0][1]), C.mul(A[1][1], B[1][1]))],
    ],
    dag: (A) => [[C.conj(A[0][0]), C.conj(A[1][0])], [C.conj(A[0][1]), C.conj(A[1][1])]],
    det: (A) => C.sub(C.mul(A[0][0], A[1][1]), C.mul(A[0][1], A[1][0])),
    scale: (A, s) => A.map((r) => r.map((x) => C.mul(x, s))),
    eye: () => [[[1, 0], [0, 0]], [[0, 0], [1, 0]]],
    // principal square root of a 2x2 unitary (via eigen-decomposition)
    sqrt(U) {
      const a = U[0][0], b = U[0][1], c = U[1][0], d = U[1][1];
      const tr2 = C.scale(C.add(a, d), 0.5);
      const disc = C.sqrt(C.sub(C.mul(tr2, tr2), M2.det(U)));
      if (C.abs(disc) < 1e-10) { const s = C.sqrt(tr2); return [[s, [0, 0]], [[0, 0], s]]; }
      if (C.abs(b) < 1e-12 && C.abs(c) < 1e-12) return [[C.sqrt(a), [0, 0]], [[0, 0], C.sqrt(d)]];
      const l1 = C.add(tr2, disc), l2 = C.sub(tr2, disc);
      let v = C.abs(b) > 1e-12 ? [b, C.sub(l1, a)] : [C.sub(l1, d), c];
      const nv = Math.sqrt(C.abs2(v[0]) + C.abs2(v[1]));
      v = [C.scale(v[0], 1 / nv), C.scale(v[1], 1 / nv)];
      const w = [C.scale(C.conj(v[1]), -1), C.conj(v[0])];
      const s1 = C.sqrt(l1), s2 = C.sqrt(l2);
      const R = [[[0, 0], [0, 0]], [[0, 0], [0, 0]]];
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        R[i][j] = C.add(C.mul(s1, C.mul(v[i], C.conj(v[j]))), C.mul(s2, C.mul(w[i], C.conj(w[j]))));
      }
      return R;
    },
  };

  // ---------- gate library ----------
  const s2 = 1 / Math.SQRT2;
  const mat = (a, b, c, d) => [[a, b], [c, d]];
  const R = (x) => [x, 0];
  const Z0 = [0, 0];
  const rot = {
    rx: (t) => mat(R(Math.cos(t / 2)), [0, -Math.sin(t / 2)], [0, -Math.sin(t / 2)], R(Math.cos(t / 2))),
    ry: (t) => mat(R(Math.cos(t / 2)), R(-Math.sin(t / 2)), R(Math.sin(t / 2)), R(Math.cos(t / 2))),
    rz: (t) => mat(C.expi(-t / 2), Z0, Z0, C.expi(t / 2)),
    p: (t) => mat(R(1), Z0, Z0, C.expi(t)),
    u: (t, f, l) => mat(R(Math.cos(t / 2)), C.scale(C.expi(l), -Math.sin(t / 2)), C.scale(C.expi(f), Math.sin(t / 2)), C.scale(C.expi(f + l), Math.cos(t / 2))),
  };

  // family -> colour used across composer, palette and decomposition views
  const GATES = {
    id:  { label: 'I', fam: 'pauli', np: 0, m: () => M2.eye(), desc: 'Identity — does nothing. Useful as a placeholder / idle time.' },
    h:   { label: 'H', fam: 'h', np: 0, m: () => mat(R(s2), R(s2), R(s2), R(-s2)), desc: 'Hadamard — turns |0⟩ into |+⟩ (a 50/50 superposition). Rotates the Bloch vector 180° about the X+Z diagonal.' },
    x:   { label: 'X', fam: 'pauli', np: 0, m: () => mat(Z0, R(1), R(1), Z0), desc: 'Pauli-X — the quantum NOT. Swaps |0⟩ and |1⟩; 180° turn about the X axis.' },
    y:   { label: 'Y', fam: 'pauli', np: 0, m: () => mat(Z0, [0, -1], [0, 1], Z0), desc: 'Pauli-Y — bit flip AND phase flip; 180° turn about the Y axis.' },
    z:   { label: 'Z', fam: 'pauli', np: 0, m: () => mat(R(1), Z0, Z0, R(-1)), desc: 'Pauli-Z — phase flip. Leaves |0⟩ alone, multiplies |1⟩ by −1. Invisible in probabilities, visible on the Bloch sphere!' },
    s:   { label: 'S', fam: 'phase', np: 0, m: () => mat(R(1), Z0, Z0, [0, 1]), desc: 'S gate — quarter-turn phase (90° about Z). |1⟩ → i|1⟩.' },
    sdg: { label: 'S†', fam: 'phase', np: 0, m: () => mat(R(1), Z0, Z0, [0, -1]), desc: 'S-dagger — undoes S (−90° about Z).' },
    t:   { label: 'T', fam: 'phase', np: 0, m: () => mat(R(1), Z0, Z0, C.expi(PI / 4)), desc: 'T gate — eighth-turn phase (45° about Z). Key ingredient of fault-tolerant computing.' },
    tdg: { label: 'T†', fam: 'phase', np: 0, m: () => mat(R(1), Z0, Z0, C.expi(-PI / 4)), desc: 'T-dagger — undoes T (−45° about Z).' },
    sx:  { label: '√X', fam: 'pauli', np: 0, m: () => mat([0.5, 0.5], [0.5, -0.5], [0.5, -0.5], [0.5, 0.5]), desc: '√X — half of a NOT (90° about X). A NATIVE gate on IBM hardware.' },
    rx:  { label: 'RX', fam: 'rot', np: 1, m: (p) => rot.rx(p[0]), desc: 'RX(θ) — rotate the Bloch vector by θ about the X axis.' },
    ry:  { label: 'RY', fam: 'rot', np: 1, m: (p) => rot.ry(p[0]), desc: 'RY(θ) — rotate by θ about the Y axis. Moves amplitude between |0⟩ and |1⟩ with real numbers only.' },
    rz:  { label: 'RZ', fam: 'rot', np: 1, m: (p) => rot.rz(p[0]), desc: 'RZ(θ) — rotate by θ about the Z axis (changes phase only). NATIVE on IBM hardware, implemented "virtually" at zero cost.' },
    p:   { label: 'P', fam: 'phase', np: 1, m: (p) => rot.p(p[0]), desc: 'Phase P(λ) — adds phase e^{iλ} to |1⟩. Same as RZ up to global phase.' },
    u:   { label: 'U', fam: 'rot', np: 3, m: (p) => rot.u(p[0], p[1], p[2]), desc: 'U(θ,φ,λ) — the most general single-qubit gate. Any 1-qubit unitary is a U gate.' },
    swap:{ label: 'SWAP', fam: 'multi', np: 0, two: true, desc: 'SWAP — exchanges the states of two qubits. Costs 3 CNOTs on hardware.' },
    measure: { label: 'M', fam: 'meas', np: 0, nonunitary: true, desc: 'Measurement — collapses the qubit to 0 or 1 and writes the result to a classical bit.' },
    reset:   { label: '|0⟩', fam: 'meas', np: 0, nonunitary: true, desc: 'Reset — forces the qubit back to |0⟩.' },
    barrier: { label: '', fam: 'barrier', np: 0, nonunitary: true, desc: 'Barrier — a visual/compiler fence. Stops the transpiler from merging gates across it.' },
  };
  const PARAM_NAMES = { rx: ['θ'], ry: ['θ'], rz: ['θ'], p: ['λ'], u: ['θ', 'φ', 'λ'] };

  // Palette entries (what the user drags). g = base gate, nc = default number of controls.
  const PALETTE = [
    { sec: 'Superposition', items: [{ g: 'h', nc: 0 }] },
    { sec: 'Pauli', items: [{ g: 'x', nc: 0 }, { g: 'y', nc: 0 }, { g: 'z', nc: 0 }, { g: 'sx', nc: 0 }, { g: 'id', nc: 0 }] },
    { sec: 'Phase', items: [{ g: 's', nc: 0 }, { g: 'sdg', nc: 0 }, { g: 't', nc: 0 }, { g: 'tdg', nc: 0 }, { g: 'p', nc: 0, params: [PI / 2] }] },
    { sec: 'Rotation', items: [{ g: 'rx', nc: 0, params: [PI / 2] }, { g: 'ry', nc: 0, params: [PI / 2] }, { g: 'rz', nc: 0, params: [PI / 2] }, { g: 'u', nc: 0, params: [PI / 2, 0, PI] }] },
    { sec: 'Entangling', items: [{ g: 'x', nc: 1, name: 'CNOT' }, { g: 'z', nc: 1, name: 'CZ' }, { g: 'y', nc: 1, name: 'CY' }, { g: 'h', nc: 1, name: 'CH' }, { g: 'swap', nc: 0, name: 'SWAP' }, { g: 'x', nc: 2, name: 'Toffoli' }, { g: 'rz', nc: 1, name: 'CRZ', params: [PI / 2] }] },
    { sec: 'Non-unitary', items: [{ g: 'measure', nc: 0 }, { g: 'reset', nc: 0 }, { g: 'barrier', nc: 0 }] },
  ];

  function gateMatrix(op) {
    if (op.m) return op.m;
    return GATES[op.g].m(op.params || []);
  }

  // ---------- statevector ----------
  function zeroState(n) {
    const N = 1 << n; const re = new Float64Array(N), im = new Float64Array(N); re[0] = 1; return { n, re, im };
  }
  function cloneState(s) { return { n: s.n, re: s.re.slice(), im: s.im.slice() }; }
  function ctrlMask(op) { let m = 0; for (const c of op.controls || []) m |= 1 << c; return m; }

  function applyUnitary(st, op) {
    const N = st.re.length, re = st.re, im = st.im, cm = ctrlMask(op);
    if (op.g === 'swap') {
      const a = op.targets[0], b = op.targets[1];
      for (let i = 0; i < N; i++) {
        if ((i & cm) !== cm) continue;
        if (((i >> a) & 1) === 1 && ((i >> b) & 1) === 0) {
          const j = i ^ (1 << a) ^ (1 << b);
          let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t;
        }
      }
      return;
    }
    const M = gateMatrix(op), t = op.targets[0], bit = 1 << t;
    const [a, b] = M[0], [c, d] = M[1];
    for (let i = 0; i < N; i++) {
      if (i & bit) continue; if ((i & cm) !== cm) continue;
      const j = i | bit;
      const xr = re[i], xi = im[i], yr = re[j], yi = im[j];
      re[i] = a[0] * xr - a[1] * xi + b[0] * yr - b[1] * yi;
      im[i] = a[0] * xi + a[1] * xr + b[0] * yi + b[1] * yr;
      re[j] = c[0] * xr - c[1] * xi + d[0] * yr - d[1] * yi;
      im[j] = c[0] * xi + c[1] * xr + d[0] * yi + d[1] * yr;
    }
  }

  function probOne(st, q) { let p = 0; const b = 1 << q; for (let i = 0; i < st.re.length; i++) if (i & b) p += st.re[i] * st.re[i] + st.im[i] * st.im[i]; return p; }
  function collapse(st, q, val, p) {
    const b = 1 << q, norm = 1 / Math.sqrt(Math.max(p, 1e-300));
    for (let i = 0; i < st.re.length; i++) {
      if (((i & b) ? 1 : 0) !== val) { st.re[i] = 0; st.im[i] = 0; } else { st.re[i] *= norm; st.im[i] *= norm; }
    }
  }

  // Ideal simulation: unitary ops only (measure/reset/barrier skipped).
  function simulate(n, ops, upto = Infinity) {
    const st = zeroState(n);
    for (const op of ops) { if (op.col !== undefined && op.col >= upto) continue; if (GATES[op.g] && GATES[op.g].nonunitary) continue; applyUnitary(st, op); }
    return st;
  }

  // Full unitary (2^n x 2^n) by simulating basis states; returns array of columns {re,im}
  function unitaryOf(n, ops) {
    const N = 1 << n, cols = [];
    for (let k = 0; k < N; k++) {
      const st = { n, re: new Float64Array(N), im: new Float64Array(N) }; st.re[k] = 1;
      for (const op of ops) { if (GATES[op.g] && GATES[op.g].nonunitary) continue; applyUnitary(st, op); }
      cols.push(st);
    }
    return cols;
  }
  // Compare unitaries up to global phase. Returns {ok, fidelity, phase}
  function compareUnitaries(A, B) {
    const N = A.length; let tr = [0, 0];
    for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
      tr = C.add(tr, C.mul([A[k].re[i], -A[k].im[i]], [B[k].re[i], B[k].im[i]]));
    }
    const fid = C.abs(tr) / N; // |Tr(A†B)|/N
    return { ok: fid > 1 - 1e-7, fidelity: fid, phase: C.arg(tr) };
  }

  // Reduced single-qubit state -> Bloch vector
  function blochVector(st, q) {
    const b = 1 << q; let p0 = 0, p1 = 0, r01 = [0, 0];
    for (let i = 0; i < st.re.length; i++) {
      const a2 = st.re[i] * st.re[i] + st.im[i] * st.im[i];
      if (i & b) p1 += a2; else {
        p0 += a2; const j = i | b; // rho01 += a_i * conj(a_j)
        r01[0] += st.re[i] * st.re[j] + st.im[i] * st.im[j];
        r01[1] += st.im[i] * st.re[j] - st.re[i] * st.im[j];
      }
    }
    return { x: 2 * r01[0], y: -2 * r01[1], z: p0 - p1, p0, p1 };
  }

  // Seeded-free random sampling with noise & mid-circuit measurement
  function runShots(n, ops, nClbits, shots, noise) {
    const counts = {};
    const sorted = ops.slice();
    const paulis = ['x', 'y', 'z'];
    for (let s = 0; s < shots; s++) {
      const st = zeroState(n); const cb = new Array(nClbits).fill(0);
      for (const op of sorted) {
        if (op.g === 'barrier') continue;
        if (op.g === 'measure' || op.g === 'reset') {
          const q = op.targets[0], p1 = probOne(st, q); const v = Math.random() < p1 ? 1 : 0;
          collapse(st, q, v, v ? p1 : 1 - p1);
          if (op.g === 'measure') {
            let rv = v; if (noise > 0 && Math.random() < noise) rv ^= 1; // readout error
            if (op.cbit !== undefined && op.cbit < nClbits) cb[op.cbit] = rv;
          } else if (v === 1) applyUnitary(st, { g: 'x', targets: [q], controls: [] });
          continue;
        }
        applyUnitary(st, op);
        if (noise > 0) for (const q of opQubits(op)) if (Math.random() < noise) applyUnitary(st, { g: paulis[(Math.random() * 3) | 0], targets: [q], controls: [] });
      }
      const key = cb.slice().reverse().join('');
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }

  function opQubits(op) { return [...(op.controls || []), ...(op.targets || [])]; }

  // ---------- formatting ----------
  function fmtAngle(t) {
    if (Math.abs(t) < 1e-10) return '0';
    for (const d of [1, 2, 3, 4, 6, 8, 12, 16]) {
      const k = t * d / PI, r = Math.round(k);
      if (Math.abs(k - r) < 1e-8 && r !== 0) {
        const sgn = r < 0 ? '-' : ''; const a = Math.abs(r);
        return sgn + (a === 1 ? '' : a) + 'π' + (d === 1 ? '' : '/' + d);
      }
    }
    return (+t.toFixed(3)).toString();
  }
  function fmtAngleQasm(t) { return fmtAngle(t).replace(/(\d)π/, '$1*pi').replace('π', 'pi'); }
  function fmtNum(x, d = 3) { const v = +x.toFixed(d); return Object.is(v, -0) ? '0' : String(v); }
  function fmtC(c, d = 3) {
    const re = Math.abs(c[0]) < 5e-4 ? 0 : c[0], im = Math.abs(c[1]) < 5e-4 ? 0 : c[1];
    if (im === 0) return fmtNum(re, d);
    if (re === 0) return (im === 1 ? '' : im === -1 ? '-' : fmtNum(im, d)) + 'i';
    return fmtNum(re, d) + (im < 0 ? ' − ' : ' + ') + fmtNum(Math.abs(im), d) + 'i';
  }
  // Parse "pi/2", "3*pi/4", "0.5", "-π"
  function parseAngle(str) {
    const s = String(str).trim().replace(/π/g, 'pi');
    if (!/^[0-9+\-*/().\s]*(pi[0-9+\-*/().\s]*)*$/i.test(s) || !s) throw new Error('Bad angle: ' + str);
    const v = Function('"use strict";return (' + s.replace(/pi/gi, '(Math.PI)') + ')')();
    if (!isFinite(v)) throw new Error('Bad angle: ' + str);
    return v;
  }
  // hue = phase; softer saturation, lightness adapted to the light/dark theme
  function phaseColor(phi, light) { const h = ((phi * 180 / PI) % 360 + 360) % 360; return `hsl(${h},62%,${light || QF.phaseL || 64}%)`; }

  Object.assign(QF, { PI, EPS, C, M2, GATES, PARAM_NAMES, PALETTE, rot, gateMatrix, zeroState, cloneState, applyUnitary, simulate, unitaryOf, compareUnitaries, blochVector, runShots, opQubits, fmtAngle, fmtAngleQasm, fmtNum, fmtC, parseAngle, phaseColor });
})(window.QF);
