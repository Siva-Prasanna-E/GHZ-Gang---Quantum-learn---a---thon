/* QuantumXplore — decomposition / transpiler engine:
   high-level unitaries  ->  {1-qubit unitaries + CX}  ->  native hardware basis gates */
(function (QF) {
  'use strict';
  const { C, M2, GATES, rot, PI } = QF;
  const TOL = 1e-8;

  QF.GATES.u1 = { label: 'U', fam: 'rot', np: 0, desc: 'A merged single-qubit unitary.' };

  const BASES = {
    eagle:    { name: 'IBM CX basis — {rz, sx, x, cx}', oneQ: 'ibm', twoQ: 'cx', gates: ['rz', 'sx', 'x', 'cx'] },
    heron:    { name: 'IBM Heron — {rz, sx, x, cz}',     oneQ: 'ibm', twoQ: 'cz', gates: ['rz', 'sx', 'x', 'cz'] },
    textbook: { name: 'Textbook — {rz, ry, cx}',        oneQ: 'zyz', twoQ: 'cx', gates: ['rz', 'ry', 'cx'] },
    u3:       { name: 'Universal — {U(θ,φ,λ), cx}',     oneQ: 'u',   twoQ: 'cx', gates: ['u', 'cx'] },
  };

  const g1 = (g, q, params) => ({ g, targets: [q], controls: [], params: params || [] });
  const u1 = (q, m, note) => ({ g: 'u1', targets: [q], controls: [], m, note });
  const cx = (c, t) => ({ g: 'x', targets: [t], controls: [c] });
  const cz = (c, t) => ({ g: 'z', targets: [t], controls: [c] });

  const near = (a, b) => C.abs(C.sub(a, b)) < 1e-9;
  function equivPhase(A, B) { // |Tr(A†B)|/2 ≈ 1
    let tr = [0, 0];
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) tr = C.add(tr, C.mul(C.conj(A[i][j]), B[i][j]));
    return C.abs(tr) / 2 > 1 - 1e-9;
  }
  const isX = (U) => equivPhase(U, GATES.x.m());
  const isIdentity = (U) => C.abs(U[0][1]) < 1e-9 && C.abs(U[1][0]) < 1e-9 && near(U[0][0], U[1][1]);
  const normAng = (t) => { let a = ((t + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; if (Math.abs(a + PI) < 1e-12) a = PI; return Math.abs(a) < 1e-12 ? 0 : a; };

  // U = e^{iα} Rz(β) Ry(γ) Rz(δ)
  function zyz(U) {
    const det = M2.det(U), a0 = C.arg(det) / 2;
    const V = M2.scale(U, C.expi(-a0));
    const m00 = C.abs(V[0][0]), m10 = C.abs(V[1][0]);
    const gamma = 2 * Math.atan2(m10, m00);
    let beta, delta;
    if (m00 > 1e-10 && m10 > 1e-10) {
      const s = -2 * C.arg(V[0][0]), d = 2 * C.arg(V[1][0]);
      beta = (s + d) / 2; delta = (s - d) / 2;
    } else if (m10 <= 1e-10) { beta = -2 * C.arg(V[0][0]); delta = 0; }
    else { beta = 2 * C.arg(V[1][0]); delta = 0; }
    beta = normAng(beta); delta = normAng(delta);
    const W = M2.mul(rot.rz(beta), M2.mul(rot.ry(gamma), rot.rz(delta)));
    let bi = 0, bj = 0, best = -1;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) if (C.abs(W[i][j]) > best) { best = C.abs(W[i][j]); bi = i; bj = j; }
    const alpha = C.arg(C.div(U[bi][bj], W[bi][bj]));
    return { alpha, beta, gamma, delta };
  }

  // ---- controlled gate synthesis ----
  function cu(c, t, U) { // single-controlled U  (Nielsen & Chuang ABC decomposition)
    if (isIdentity(U)) { const ph = C.arg(U[0][0]); return Math.abs(ph) < 1e-12 ? [] : [u1(c, rot.p(ph), 'phase kick')]; }
    if (isX(U) && near(U[0][1], [1, 0])) return [cx(c, t)];
    if (equivPhase(U, GATES.z.m()) && near(U[0][0], [1, 0])) return [g1('h', t), cx(c, t), g1('h', t)];
    const { alpha, beta, gamma, delta } = zyz(U);
    const A = M2.mul(rot.rz(beta), rot.ry(gamma / 2));
    const B = M2.mul(rot.ry(-gamma / 2), rot.rz(-(delta + beta) / 2));
    const Cm = rot.rz((delta - beta) / 2);
    const out = [u1(t, Cm, 'C'), cx(c, t), u1(t, B, 'B'), cx(c, t), u1(t, A, 'A')];
    if (Math.abs(normAng(alpha)) > 1e-10) out.push(u1(c, rot.p(alpha), 'P(α)'));
    return out;
  }
  function toffoli(a, b, t) {
    return [g1('h', t), cx(b, t), g1('tdg', t), cx(a, t), g1('t', t), cx(b, t), g1('tdg', t), cx(a, t),
      g1('t', b), g1('t', t), g1('h', t), cx(a, b), g1('t', a), g1('tdg', b), cx(a, b)];
  }
  function mcu(controls, t, U) { // multi-controlled U, no ancillas (Barenco et al. Lemma 7.5, recursive)
    const k = controls.length;
    if (k === 0) return isIdentity(U) && near(U[0][0], [1, 0]) ? [] : [u1(t, U)];
    if (k === 1) return cu(controls[0], t, U);
    if (k === 2 && isX(U) && near(U[0][1], [1, 0])) return toffoli(controls[0], controls[1], t);
    const V = M2.sqrt(U), Vd = M2.dag(V), last = controls[k - 1], rest = controls.slice(0, k - 1), X = GATES.x.m();
    return [...cu(last, t, V), ...mcu(rest, last, X), ...cu(last, t, Vd), ...mcu(rest, last, X), ...mcu(rest, t, V)];
  }

  // Stage A: unroll any high-level op into {1q gates, cx}
  function unrollOp(op) {
    const g = op.g, ctr = op.controls || [];
    if (GATES[g] && GATES[g].nonunitary) return [op];
    if (g === 'swap') {
      const [a, b] = op.targets;
      if (!ctr.length) return [cx(a, b), cx(b, a), cx(a, b)];
      return [cx(b, a), ...mcu([...ctr, a], b, GATES.x.m()), cx(b, a)];
    }
    if (!ctr.length) return [{ ...op, controls: [] }];
    if (g === 'x' && ctr.length === 1) return [cx(ctr[0], op.targets[0])];
    return mcu(ctr, op.targets[0], QF.gateMatrix(op));
  }
  function unroll(ops) { return ops.flatMap(unrollOp); }

  // Stage B: map 2-qubit gate to native entangler
  function mapTwoQ(ops, twoQ) {
    if (twoQ !== 'cz') return ops.slice();
    const out = [];
    for (const op of ops) {
      if (op.g === 'x' && op.controls && op.controls.length === 1) { const t = op.targets[0]; out.push(g1('h', t), cz(op.controls[0], t), g1('h', t)); }
      else out.push(op);
    }
    return out;
  }

  // Stage C: merge runs of single-qubit gates (optimisation pass)
  function merge(ops, n) {
    const pend = new Array(n).fill(null), out = [];
    const flush = (q) => { if (pend[q] && !isIdentity(pend[q])) out.push(u1(q, pend[q])); pend[q] = null; };
    for (const op of ops) {
      const single = (!op.controls || !op.controls.length) && op.targets.length === 1 && !(GATES[op.g] && GATES[op.g].nonunitary);
      if (single) { const q = op.targets[0]; pend[q] = M2.mul(QF.gateMatrix(op), pend[q] || M2.eye()); continue; }
      const qs = op.g === 'barrier' ? [...Array(n).keys()] : QF.opQubits(op);
      qs.forEach(flush); out.push(op);
    }
    for (let q = 0; q < n; q++) flush(q);
    return out;
  }

  // Stage D: express each 1-qubit unitary in the basis
  function prodMat(seq) { let P = M2.eye(); for (const s of seq) P = M2.mul(QF.gateMatrix(s), P); return P; }
  function oneQToBasis(U, q, kind) {
    if (isIdentity(U)) return [];
    const { beta, gamma, delta } = zyz(U);
    const rz = (t) => g1('rz', q, [normAng(t)]);
    const clean = (seq) => seq.filter((s) => !(s.g === 'rz' && Math.abs(s.params[0]) < 1e-10) && !(s.g === 'ry' && Math.abs(normAng(s.params[0])) < 1e-10));
    let cands = [];
    if (kind === 'u') cands = [[g1('u', q, [gamma, normAng(beta), normAng(delta)])]];
    else if (kind === 'zyz') cands = [clean([rz(delta), g1('ry', q, [gamma]), rz(beta)])];
    else {
      cands = [
        clean([rz(beta + delta)]),
        [g1('x', q)], [g1('sx', q)],
        clean([g1('x', q), rz(beta + delta)]), clean([rz(beta + delta), g1('x', q)]),
        clean([rz(delta - PI / 2), g1('sx', q), rz(beta + PI / 2)]),
        clean([rz(delta), g1('sx', q), rz(gamma + PI), g1('sx', q), rz(beta + PI)]),
      ];
    }
    for (const c of cands) if (c.length && equivPhase(U, prodMat(c))) return c;
    return cands[cands.length - 1];
  }
  function toBasis(ops, basis) {
    const out = [];
    for (const op of ops) {
      const single = (!op.controls || !op.controls.length) && op.targets.length === 1 && !(GATES[op.g] && GATES[op.g].nonunitary);
      if (single) out.push(...oneQToBasis(QF.gateMatrix(op), op.targets[0], basis.oneQ));
      else out.push(op);
    }
    return out;
  }

  // ---- metrics ----
  function opName(op) {
    const k = (op.controls || []).length;
    if (op.g === 'u1') return 'u';
    if (k === 0) return op.g;
    if (k === 1 && ['x', 'y', 'z', 'h', 'rz', 'rx', 'ry', 'p', 'swap'].includes(op.g)) return 'c' + op.g;
    if (k === 2 && op.g === 'x') return 'ccx';
    return `c${k}-${op.g}`;
  }
  function stats(ops, n) {
    const counts = {}; let twoQ = 0; const lvl = new Array(n).fill(0);
    for (const op of ops) {
      if (op.g === 'barrier') continue;
      const nm = opName(op); counts[nm] = (counts[nm] || 0) + 1;
      const qs = QF.opQubits(op); if (qs.length >= 2) twoQ++;
      const L = Math.max(...qs.map((q) => lvl[q])) + 1; qs.forEach((q) => (lvl[q] = L));
    }
    return { counts, total: ops.filter((o) => o.g !== 'barrier').length, twoQ, depth: Math.max(0, ...lvl) };
  }

  function transpile(n, ops, basisKey) {
    const basis = BASES[basisKey] || BASES.eagle;
    const s0 = ops.map((o) => ({ ...o }));
    const s1 = unroll(s0);
    const s2 = mapTwoQ(s1, basis.twoQ);
    const s3 = merge(s2, n);
    const s4 = toBasis(s3, basis);
    const stages = [
      { key: 'input', title: 'High-level circuit', desc: 'Your circuit as written — gates like Toffoli, SWAP, controlled-H or arbitrary rotations that hardware cannot run directly.', ops: s0 },
      { key: 'unroll', title: 'Unroll to 1-qubit gates + CNOT', desc: 'Every multi-qubit gate is rewritten using exact identities: SWAP = 3 CNOTs, Toffoli = 6 CNOTs + T gates, controlled-U via the A·X·B·X·C trick, multi-controls via √U recursion (Barenco 1995).', ops: s1 },
      { key: 'map', title: basis.twoQ === 'cz' ? 'Map CNOT → native CZ' : 'Native entangler = CNOT', desc: basis.twoQ === 'cz' ? 'Heron chips entangle with CZ. Each CNOT becomes H · CZ · H on the target.' : 'This basis entangles with CNOT (CX) directly, nothing to change.', ops: s2 },
      { key: 'merge', title: 'Optimise: merge 1-qubit runs', desc: 'Consecutive single-qubit gates on the same wire are multiplied into ONE 2×2 matrix. Identities disappear.', ops: s3 },
      { key: 'basis', title: 'Translate to native basis', desc: basis.oneQ === 'ibm' ? 'Each 2×2 unitary is split with Euler angles U = e^{iα}·Rz(β)·Ry(γ)·Rz(δ), then Ry is rebuilt from √X pulses: U ≅ Rz(β+π)·√X·Rz(γ+π)·√X·Rz(δ). RZ is free ("virtual") on IBM hardware.' : basis.oneQ === 'zyz' ? 'Each 2×2 unitary is split with Euler angles into Rz(δ) → Ry(γ) → Rz(β).' : 'Each 2×2 unitary becomes one U(θ,φ,λ) with θ=γ, φ=β, λ=δ.', ops: s4 },
    ];
    stages.forEach((s) => (s.stats = stats(s.ops, n)));
    const cmp = QF.compareUnitaries(QF.unitaryOf(n, s0), QF.unitaryOf(n, s4));
    return { basis, stages, verify: cmp };
  }

  Object.assign(QF, { BASES, zyz, transpile, unroll, merge, stats, opName, equivPhase, normAng });
})(window.QF);
