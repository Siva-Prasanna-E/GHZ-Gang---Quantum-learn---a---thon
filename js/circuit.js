/* QuantumXplore — circuit model: registers, placement, history, OpenQASM 3 / Qiskit I/O */
(function (QF) {
  'use strict';
  const { GATES, PI } = QF;
  const MAXQ = 8, MAXC = 12;

  function newCircuit(nq = 3, nc = 3) {
    return { qregs: [{ name: 'q', size: nq }], cregs: nc ? [{ name: 'c', size: nc }] : [], ops: [], nextId: 1, leftAlign: true };
  }
  const nQ = (c) => c.qregs.reduce((a, r) => a + r.size, 0);
  const nC = (c) => c.cregs.reduce((a, r) => a + r.size, 0);
  function regOf(regs, i) { let o = 0; for (const r of regs) { if (i < o + r.size) return { reg: r, idx: i - o, off: o }; o += r.size; } return null; }
  const qLabel = (c, i) => { const r = regOf(c.qregs, i); return r ? `${r.reg.name}[${r.idx}]` : `?[${i}]`; };
  const cLabel = (c, i) => { const r = regOf(c.cregs, i); return r ? `${r.reg.name}[${r.idx}]` : `?[${i}]`; };
  const regOffset = (regs, k) => regs.slice(0, k).reduce((a, r) => a + r.size, 0);

  function span(op, n) {
    if (op.g === 'barrier') return [0, n - 1];
    if (op.g === 'measure') return [op.targets[0], n - 1]; // its wire runs down to the classical register
    const qs = QF.opQubits(op); return [Math.min(...qs), Math.max(...qs)];
  }
  const overlap = (a, b) => a[0] <= b[1] && b[0] <= a[1];
  const sorted = (c) => c.ops.slice().sort((a, b) => a.col - b.col || a.order - b.order);

  // Left-alignment "gravity": every gate slides left until it hits another gate on its wires.
  function compact(c) {
    const n = nQ(c), last = new Array(n).fill(-1);
    sorted(c).forEach((op, i) => {
      const [lo, hi] = span(op, n); let col = 0;
      for (let q = lo; q <= hi; q++) col = Math.max(col, last[q] + 1);
      op.col = col; op.order = i;
      for (let q = lo; q <= hi; q++) last[q] = col;
    });
  }
  function layoutCols(ops, n) { // for read-only diagrams (ops without columns)
    const last = new Array(n).fill(-1);
    return ops.map((op) => {
      const [lo, hi] = span(op, n); let col = 0;
      for (let q = lo; q <= hi; q++) col = Math.max(col, last[q] + 1);
      for (let q = lo; q <= hi; q++) last[q] = col; return col;
    });
  }
  function numCols(c) { return c.ops.reduce((m, o) => Math.max(m, o.col + 1), 0); }

  function place(c, op, col) {
    const n = nQ(c); op.col = col; op.order = -1;
    const sp = span(op, n);
    const clash = c.ops.some((o) => o !== op && o.col === col && overlap(span(o, n), sp));
    if (clash) c.ops.forEach((o) => { if (o !== op && o.col >= col) o.col++; });
    if (!c.ops.includes(op)) c.ops.push(op);
    c.ops.forEach((o, i) => { if (o !== op && o.order === undefined) o.order = i; });
    if (c.leftAlign) compact(c);
  }
  function addOp(c, spec, col) {
    const op = { id: c.nextId++, g: spec.g, targets: spec.targets.slice(), controls: (spec.controls || []).slice(), params: (spec.params || []).slice() };
    if (spec.cbit !== undefined) op.cbit = spec.cbit;
    place(c, op, col === undefined ? numCols(c) : col);
    return op;
  }
  function removeOp(c, id) { c.ops = c.ops.filter((o) => o.id !== id); if (c.leftAlign) compact(c); }

  // ---- register management ----
  function remapQubits(c, fn) { // fn(old) -> new or -1 (delete)
    c.ops = c.ops.filter((op) => {
      if (op.g === 'barrier') return true;
      const t = op.targets.map(fn), k = op.controls.map(fn);
      if (t.includes(-1) || k.includes(-1)) return false;
      op.targets = t; op.controls = k; return true;
    });
  }
  function addQubit(c, ri) {
    if (nQ(c) >= MAXQ) return `Max ${MAXQ} qubits (2^${MAXQ} = ${1 << MAXQ} amplitudes) to keep views readable.`;
    const pos = regOffset(c.qregs, ri) + c.qregs[ri].size;
    remapQubits(c, (q) => (q >= pos ? q + 1 : q)); c.qregs[ri].size++; compact(c); return null;
  }
  function removeQubit(c, ri) {
    if (nQ(c) <= 1) return 'A circuit needs at least one qubit.';
    const r = c.qregs[ri], pos = regOffset(c.qregs, ri) + r.size - 1;
    const before = c.ops.length;
    remapQubits(c, (q) => (q === pos ? -1 : q > pos ? q - 1 : q));
    r.size--; if (r.size === 0) c.qregs.splice(ri, 1);
    compact(c);
    const lost = before - c.ops.length; return lost ? `Removed ${lost} gate(s) that used that qubit.` : null;
  }
  function addQReg(c, name, size) {
    if (nQ(c) + size > MAXQ) return `Max ${MAXQ} qubits in total.`;
    c.qregs.push({ name, size }); return null;
  }
  function removeQReg(c, ri) {
    const r = c.qregs[ri]; if (nQ(c) - r.size < 1) return 'A circuit needs at least one qubit.';
    const off = regOffset(c.qregs, ri), sz = r.size;
    remapQubits(c, (q) => (q >= off && q < off + sz ? -1 : q >= off + sz ? q - sz : q));
    c.qregs.splice(ri, 1); compact(c); return null;
  }
  function remapCbits(c, fn) {
    c.ops = c.ops.filter((op) => { if (op.g !== 'measure') return true; const v = fn(op.cbit); if (v < 0) return false; op.cbit = v; return true; });
  }
  function addCbit(c, ri) {
    if (nC(c) >= MAXC) return `Max ${MAXC} classical bits.`;
    const pos = regOffset(c.cregs, ri) + c.cregs[ri].size;
    remapCbits(c, (b) => (b >= pos ? b + 1 : b)); c.cregs[ri].size++; return null;
  }
  function removeCbit(c, ri) {
    const r = c.cregs[ri], pos = regOffset(c.cregs, ri) + r.size - 1, before = c.ops.length;
    remapCbits(c, (b) => (b === pos ? -1 : b > pos ? b - 1 : b));
    r.size--; if (r.size === 0) c.cregs.splice(ri, 1); compact(c);
    const lost = before - c.ops.length; return lost ? `Removed ${lost} measurement(s) writing to that bit.` : null;
  }
  function addCReg(c, name, size) { if (nC(c) + size > MAXC) return `Max ${MAXC} classical bits.`; c.cregs.push({ name, size }); return null; }
  function removeCReg(c, ri) {
    const off = regOffset(c.cregs, ri), sz = c.cregs[ri].size;
    remapCbits(c, (b) => (b >= off && b < off + sz ? -1 : b >= off + sz ? b - sz : b));
    c.cregs.splice(ri, 1); compact(c); return null;
  }
  function validName(c, name, except) {
    if (!/^[a-zA-Z_][a-zA-Z0-9_]{0,11}$/.test(name)) return 'Use letters, digits, _ (start with a letter).';
    if (['pi', 'measure', 'reset', 'barrier', 'qubit', 'bit', 'ctrl', 'gate', 'include'].includes(name) || GATES[name]) return 'That name is reserved.';
    if ([...c.qregs, ...c.cregs].some((r) => r.name === name && r !== except)) return 'Name already used.';
    return null;
  }
  function freshName(c, base) { let i = 0; while ([...c.qregs, ...c.cregs].some((r) => r.name === base + (i || ''))) i++; return base + (i || ''); }

  // ---- OpenQASM 3 export ----
  const SIMPLE_C1 = ['x', 'y', 'z', 'h', 'p', 'rx', 'ry', 'rz', 'swap'];
  function qasmName(op) {
    const k = op.controls.length, base = op.g === 'u' ? 'U' : op.g;
    if (k === 0) return base;
    if (k === 1 && SIMPLE_C1.includes(op.g)) return 'c' + op.g;
    if (k === 2 && op.g === 'x') return 'ccx';
    return (k === 1 ? 'ctrl' : `ctrl(${k})`) + ' @ ' + base;
  }
  function toQasm(c) {
    const L = ['OPENQASM 3.0;', 'include "stdgates.inc";', ''];
    c.qregs.forEach((r) => L.push(`qubit[${r.size}] ${r.name};`));
    c.cregs.forEach((r) => L.push(`bit[${r.size}] ${r.name};`));
    L.push('');
    const n = nQ(c);
    for (const op of sorted(c)) {
      if (op.g === 'barrier') { L.push('barrier ' + [...Array(n).keys()].map((q) => qLabel(c, q)).join(', ') + ';'); continue; }
      if (op.g === 'measure') { L.push(`${cLabel(c, op.cbit)} = measure ${qLabel(c, op.targets[0])};`); continue; }
      if (op.g === 'reset') { L.push(`reset ${qLabel(c, op.targets[0])};`); continue; }
      const ps = op.params && op.params.length ? '(' + op.params.map(QF.fmtAngleQasm).join(', ') + ')' : '';
      L.push(`${qasmName(op)}${ps} ${[...op.controls, ...op.targets].map((q) => qLabel(c, q)).join(', ')};`);
    }
    return L.join('\n');
  }

  // ---- OpenQASM 2/3 import (practical subset) ----
  const ALIAS = {
    h: ['h', 0], x: ['x', 0], y: ['y', 0], z: ['z', 0], s: ['s', 0], sdg: ['sdg', 0], t: ['t', 0], tdg: ['tdg', 0], sx: ['sx', 0], id: ['id', 0],
    rx: ['rx', 0], ry: ['ry', 0], rz: ['rz', 0], p: ['p', 0], phase: ['p', 0], u1: ['p', 0], u: ['u', 0], U: ['u', 0], u3: ['u', 0], u2: ['u2', 0],
    swap: ['swap', 0], cx: ['x', 1], CX: ['x', 1], cy: ['y', 1], cz: ['z', 1], ch: ['h', 1], crx: ['rx', 1], cry: ['ry', 1], crz: ['rz', 1],
    cp: ['p', 1], cphase: ['p', 1], cu1: ['p', 1], ccx: ['x', 2], cswap: ['swap', 1],
  };
  function splitTop(s) { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { out.push(cur); cur = ''; } else cur += ch; } if (cur.trim()) out.push(cur); return out.map((x) => x.trim()); }
  function fromQasm(text) {
    const src = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    const c = { qregs: [], cregs: [], ops: [], nextId: 1, leftAlign: true };
    const stmts = src.split(';').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const ref = (regs, s, kind) => {
      const m = s.match(/^([a-zA-Z_]\w*)(?:\s*\[\s*(\d+)\s*\])?$/); if (!m) throw new Error(`Can't read ${kind} "${s}"`);
      const k = regs.findIndex((r) => r.name === m[1]); if (k < 0) throw new Error(`Unknown ${kind} register "${m[1]}"`);
      const idx = m[2] === undefined ? 0 : +m[2];
      if (m[2] === undefined && regs[k].size !== 1) throw new Error(`Use an index, e.g. ${m[1]}[0]`);
      if (idx >= regs[k].size) throw new Error(`${s} is out of range`);
      return regOffset(regs, k) + idx;
    };
    const seq = [];
    for (const st of stmts) {
      let m;
      if (/^OPENQASM\b/.test(st) || /^include\b/.test(st)) continue;
      if ((m = st.match(/^qubit\s*\[\s*(\d+)\s*\]\s*([a-zA-Z_]\w*)$/))) { c.qregs.push({ name: m[2], size: +m[1] }); continue; }
      if ((m = st.match(/^qubit\s+([a-zA-Z_]\w*)$/))) { c.qregs.push({ name: m[1], size: 1 }); continue; }
      if ((m = st.match(/^qreg\s+([a-zA-Z_]\w*)\s*\[\s*(\d+)\s*\]$/))) { c.qregs.push({ name: m[1], size: +m[2] }); continue; }
      if ((m = st.match(/^bit\s*\[\s*(\d+)\s*\]\s*([a-zA-Z_]\w*)$/))) { c.cregs.push({ name: m[2], size: +m[1] }); continue; }
      if ((m = st.match(/^bit\s+([a-zA-Z_]\w*)$/))) { c.cregs.push({ name: m[1], size: 1 }); continue; }
      if ((m = st.match(/^creg\s+([a-zA-Z_]\w*)\s*\[\s*(\d+)\s*\]$/))) { c.cregs.push({ name: m[1], size: +m[2] }); continue; }
      if ((m = st.match(/^(.+?)\s*=\s*measure\s+(.+)$/))) { seq.push({ g: 'measure', targets: [ref(c.qregs, m[2], 'qubit')], controls: [], cbit: ref(c.cregs, m[1], 'bit') }); continue; }
      if ((m = st.match(/^measure\s+(.+?)\s*->\s*(.+)$/))) { seq.push({ g: 'measure', targets: [ref(c.qregs, m[1], 'qubit')], controls: [], cbit: ref(c.cregs, m[2], 'bit') }); continue; }
      if ((m = st.match(/^reset\s+(.+)$/))) { seq.push({ g: 'reset', targets: [ref(c.qregs, m[1], 'qubit')], controls: [] }); continue; }
      if (/^barrier\b/.test(st)) { seq.push({ g: 'barrier', targets: [0], controls: [] }); continue; }
      // gate call with optional ctrl modifiers
      let rest = st, nctrl = 0;
      while ((m = rest.match(/^ctrl\s*(?:\(\s*(\d+)\s*\))?\s*@\s*/))) { nctrl += m[1] ? +m[1] : 1; rest = rest.slice(m[0].length); }
      if (/^(negctrl|inv|pow)\b/.test(rest)) throw new Error('negctrl / inv / pow modifiers are not supported yet');
      m = rest.match(/^([a-zA-Z_]\w*)/); if (!m) throw new Error(`Can't parse "${st}"`);
      const name = m[1]; rest = rest.slice(name.length).trim();
      let params = [];
      if (rest.startsWith('(')) {
        let d = 0, i = 0; for (; i < rest.length; i++) { if (rest[i] === '(') d++; if (rest[i] === ')') { d--; if (!d) break; } }
        params = splitTop(rest.slice(1, i)).map(QF.parseAngle); rest = rest.slice(i + 1).trim();
      }
      const al = ALIAS[name]; if (!al) throw new Error(`Unknown gate "${name}"`);
      let [g, k] = al; k += nctrl;
      if (g === 'u2') { g = 'u'; params = [PI / 2, params[0] || 0, params[1] || 0]; }
      const np = GATES[g].np; if (params.length !== np) throw new Error(`${name} needs ${np} parameter(s)`);
      const qs = splitTop(rest).map((s) => ref(c.qregs, s, 'qubit'));
      const nt = g === 'swap' ? 2 : 1;
      if (qs.length !== k + nt) throw new Error(`${name} expects ${k + nt} qubit(s)`);
      if (new Set(qs).size !== qs.length) throw new Error(`${name}: qubits must be different`);
      seq.push({ g, controls: qs.slice(0, k), targets: qs.slice(k), params });
    }
    if (!c.qregs.length) throw new Error('Declare a register, e.g. qubit[2] q;');
    if (nQ(c) > MAXQ) throw new Error(`Max ${MAXQ} qubits`);
    for (const s of seq) addOp(c, s);
    return c;
  }

  // ---- Qiskit export ----
  const QK_CLASS = { h: 'HGate()', x: 'XGate()', y: 'YGate()', z: 'ZGate()', s: 'SGate()', sdg: 'SdgGate()', t: 'TGate()', tdg: 'TdgGate()', sx: 'SXGate()', id: 'IGate()', swap: 'SwapGate()', rx: 'RXGate', ry: 'RYGate', rz: 'RZGate', p: 'PhaseGate', u: 'UGate' };
  function toQiskit(c) {
    const pa = (op) => op.params.map((v) => QF.fmtAngleQasm(v)).join(', ');
    const qa = (q) => { const r = regOf(c.qregs, q); return `${r.reg.name}[${r.idx}]`; };
    const L = ['from qiskit import QuantumCircuit, QuantumRegister, ClassicalRegister', 'from qiskit.circuit.library import *', 'from numpy import pi', ''];
    c.qregs.forEach((r) => L.push(`${r.name} = QuantumRegister(${r.size}, '${r.name}')`));
    c.cregs.forEach((r) => L.push(`${r.name} = ClassicalRegister(${r.size}, '${r.name}')`));
    L.push(`qc = QuantumCircuit(${[...c.qregs, ...c.cregs].map((r) => r.name).join(', ')})`, '');
    for (const op of sorted(c)) {
      if (op.g === 'barrier') { L.push('qc.barrier()'); continue; }
      if (op.g === 'measure') { const r = regOf(c.cregs, op.cbit); L.push(`qc.measure(${qa(op.targets[0])}, ${r.reg.name}[${r.idx}])`); continue; }
      if (op.g === 'reset') { L.push(`qc.reset(${qa(op.targets[0])})`); continue; }
      const k = op.controls.length, args = [...op.controls, ...op.targets].map(qa).join(', ');
      const nm = qasmName(op);
      if (!nm.includes('@')) { const p = op.params.length ? pa(op) + ', ' : ''; L.push(`qc.${nm === 'U' ? 'u' : nm}(${p}${args})`); }
      else { const cls = QK_CLASS[op.g]; const g = cls.endsWith(')') ? cls : `${cls}(${pa(op)})`; L.push(`qc.append(${g}.control(${k}), [${args}])`); }
    }
    L.push('', 'print(qc.draw())', '', '# Run on real IBM hardware:', '# from qiskit_ibm_runtime import QiskitRuntimeService, SamplerV2', '# from qiskit.transpiler import generate_preset_pass_manager', '# backend = QiskitRuntimeService().least_busy(operational=True, simulator=False)', '# isa = generate_preset_pass_manager(backend=backend, optimization_level=1).run(qc)', '# print(SamplerV2(backend).run([isa]).result()[0].data)');
    return L.join('\n');
  }

  // ---- serialisation / history ----
  const snapshot = (c) => JSON.stringify({ qregs: c.qregs, cregs: c.cregs, ops: c.ops.map(({ id, g, targets, controls, params, cbit, col, order }) => ({ id, g, targets, controls, params, cbit, col, order })), nextId: c.nextId, leftAlign: c.leftAlign });
  const restore = (s) => JSON.parse(s);
  const toHash = (c) => btoa(unescape(encodeURIComponent(snapshot(c))));
  const fromHash = (h) => restore(decodeURIComponent(escape(atob(h))));

  Object.assign(QF, { MAXQ, MAXC, newCircuit, nQ, nC, regOf, qLabel, cLabel, regOffset, span, sorted, compact, layoutCols, numCols, place, addOp, removeOp,
    addQubit, removeQubit, addQReg, removeQReg, addCbit, removeCbit, addCReg, removeCReg, validName, freshName, toQasm, fromQasm, toQiskit, qasmName, snapshot, restore, toHash, fromHash });
})(window.QF);
