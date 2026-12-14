/* QuantumXplore — Composer UI: palette, drag & drop, gate editor, registers, synced views, code panel */
(function (QF) {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const { GATES, esc } = QF;

  const S = {
    c: QF.newCircuit(2, 2), sel: null, upto: null, undo: [], redo: [], codeTab: 'qasm', probTab: 'ideal',
    blochs: [], mission: null, lastShots: null,
  };
  QF.S = S;

  // ---------- utils ----------
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } } };
  function toast(msg, kind = '') {
    const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = msg; $('#toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3100);
  }
  QF.toast = toast;
  function commit(fn) { // record history, mutate, rerender
    const before = QF.snapshot(S.c);
    const msg = fn(S.c);
    if (QF.snapshot(S.c) !== before) { S.undo.push(before); if (S.undo.length > 200) S.undo.shift(); S.redo = []; }
    if (typeof msg === 'string' && msg) toast(msg, 'warn');
    render();
  }
  QF.commit = commit;
  function undo() { if (!S.undo.length) return; S.redo.push(QF.snapshot(S.c)); S.c = QF.restore(S.undo.pop()); S.sel = null; render(); }
  function redo() { if (!S.redo.length) return; S.undo.push(QF.snapshot(S.c)); S.c = QF.restore(S.redo.pop()); S.sel = null; render(); }
  function loadCircuit(c, msg) { commit(() => { S.c.qregs = c.qregs; S.c.cregs = c.cregs; S.c.ops = c.ops; S.c.nextId = c.nextId; QF.compact(S.c); }); S.sel = null; S.upto = null; render(); if (msg) toast(msg); }
  QF.loadCircuit = loadCircuit;
  QF.loadOps = (n, ops, msg) => { // load an op list (e.g. from decomposition / synthesis) into composer
    const c = QF.newCircuit(n, S.c.cregs.length ? QF.nC(S.c) : 0);
    c.cregs = JSON.parse(JSON.stringify(S.c.cregs.length ? S.c.cregs : []));
    ops.forEach((op) => {
      if (op.g === 'measure' && !(op.cbit < QF.nC(c))) return;
      const spec = op.g === 'u1' ? { g: 'u', targets: op.targets, controls: [], params: (() => { const z = QF.zyz(op.m); return [z.gamma, z.beta, z.delta]; })() } : op;
      QF.addOp(c, spec);
    });
    loadCircuit(c, msg); setMode('composer');
  };

  // ---------- palette ----------
  function paletteItemName(it) { return it.name || (GATES[it.g].label || it.g); }
  function renderPalette() {
    const pal = $('#palette'); let h = '<h3 class="ph">Operations</h3>';
    QF.PALETTE.forEach((sec, si) => {
      h += `<div class="psec"><div class="pst">${sec.sec}</div><div class="pitems">`;
      sec.items.forEach((it, ii) => {
        const fam = it.g === 'x' && it.nc ? 'cnot' : GATES[it.g].fam;
        const lab = it.nc ? (it.name || GATES[it.g].label) : GATES[it.g].label;
        let icon = esc(lab);
        if (it.g === 'measure') icon = '<svg viewBox="0 0 24 24" class="mi"><path d="M4 16A8 8 0 0 1 20 16M12 17L17 8"/></svg>';
        if (it.g === 'barrier') icon = '┆┆';
        h += `<div class="pitem fam-${fam}${lab.length > 3 ? ' wide' : ''}" data-s="${si}" data-i="${ii}" tabindex="0">${icon}</div>`;
      });
      h += '</div></div>';
    });
    pal.innerHTML = h;
    $$('.pitem', pal).forEach((el) => {
      const it = QF.PALETTE[el.dataset.s].items[el.dataset.i];
      el.addEventListener('pointerdown', (e) => startDrag(e, { kind: 'new', it }));
      el.addEventListener('mouseenter', () => showTip(el, gateTipHTML(it)));
      el.addEventListener('mouseleave', hideTip);
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter') dropNew(it, 0, QF.numCols(S.c)); });
    });
  }
  function gateTipHTML(it) {
    const g = GATES[it.g]; const name = it.nc ? paletteItemName(it) : g.label;
    let h = `<b>${esc(name)}</b><p>${esc(g.desc)}</p>`;
    if (it.nc) h += `<p class="small">Controlled version: acts only when ${it.nc > 1 ? 'all controls are' : 'the control is'} |1⟩. ${it.g === 'x' ? '' : ''}</p>`;
    if (!g.nonunitary && it.g !== 'swap') h += QF.matrixHTML(QF.gateMatrix({ g: it.g, params: it.params || [] }));
    if (it.g === 'swap') h += QF.matrixHTML([[[1, 0], [0, 0], [0, 0], [0, 0]], [[0, 0], [0, 0], [1, 0], [0, 0]], [[0, 0], [1, 0], [0, 0], [0, 0]], [[0, 0], [0, 0], [0, 0], [1, 0]]]);
    return h;
  }
  function showTip(el, html) {
    const t = $('#tip'); t.innerHTML = html; t.hidden = false;
    const r = el.getBoundingClientRect(); t.style.left = Math.min(window.innerWidth - 300, r.right + 10) + 'px'; t.style.top = Math.max(8, Math.min(window.innerHeight - t.offsetHeight - 8, r.top - 10)) + 'px';
  }
  function hideTip() { $('#tip').hidden = true; }

  // ---------- drag & drop ----------
  let drag = null;
  function startDrag(e, d) {
    if (e.button !== 0) return; e.preventDefault(); hideTip();
    drag = { ...d, x0: e.clientX, y0: e.clientY, moved: false };
    window.addEventListener('pointermove', onDragMove); window.addEventListener('pointerup', onDragEnd);
  }
  function cellAt(x, y) {
    const svg = $('#composer svg'); if (!svg) return null;
    const r = svg.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top - 10 || y > r.bottom + 10) return null;
    const lw = +svg.dataset.labelw, cw = +svg.dataset.cellw, rh = +svg.dataset.rowh, top = +svg.dataset.top;
    const col = Math.floor((x - r.left - lw) / cw), row = Math.floor((y - r.top - top) / rh);
    const n = QF.nQ(S.c);
    return { col: Math.max(0, col), row: Math.max(0, Math.min(n - 1, row)), inside: row >= -1 && row <= n + S.c.cregs.length };
  }
  function onDragMove(e) {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 5) return;
    if (!drag.moved) {
      drag.moved = true; const g = $('#ghost'); g.hidden = false;
      const it = drag.kind === 'new' ? drag.it : { g: drag.op.g, nc: drag.op.controls.length };
      const fam = it.g === 'x' && it.nc ? 'cnot' : GATES[it.g].fam;
      g.className = 'ghost pitem fam-' + fam; g.textContent = it.nc ? (it.name || 'C' + GATES[it.g].label) : (GATES[it.g].label || '┆');
      document.body.classList.add('dragging');
    }
    const g = $('#ghost'); g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px';
    const cell = cellAt(e.clientX, e.clientY), hl = $('#dropHL');
    if (hl) {
      if (cell) {
        const svg = $('#composer svg'), lw = +svg.dataset.labelw, cw = +svg.dataset.cellw, rh = +svg.dataset.rowh, top = +svg.dataset.top;
        hl.setAttribute('x', lw + cell.col * cw + 3); hl.setAttribute('y', top + cell.row * rh + 3); hl.style.display = '';
      } else hl.style.display = 'none';
    }
    g.classList.toggle('trash', drag.kind === 'move' && !cell);
  }
  function onDragEnd(e) {
    window.removeEventListener('pointermove', onDragMove); window.removeEventListener('pointerup', onDragEnd);
    document.body.classList.remove('dragging'); $('#ghost').hidden = true;
    const d = drag; drag = null; if (!d) return;
    if (!d.moved) { if (d.kind === 'move') { S.sel = d.op.id; render(); } return; }
    const cell = cellAt(e.clientX, e.clientY);
    if (d.kind === 'new') { if (cell) dropNew(d.it, cell.row, cell.col); return; }
    if (!cell) { commit((c) => QF.removeOp(c, d.op.id)); if (S.sel === d.op.id) S.sel = null; render(); toast('Gate removed — Ctrl+Z to undo'); return; }
    commit((c) => {
      const op = c.ops.find((o) => o.id === d.op.id); if (!op) return;
      const n = QF.nQ(c);
      if (op.g !== 'barrier') {
        const qs = QF.opQubits(op); let delta = cell.row - d.grabRow;
        delta = Math.max(-Math.min(...qs), Math.min(n - 1 - Math.max(...qs), delta));
        op.targets = op.targets.map((q) => q + delta); op.controls = op.controls.map((q) => q + delta);
      }
      QF.place(c, op, cell.col);
    });
    S.sel = d.op.id; render();
  }
  function dropNew(it, row, col) {
    const n = QF.nQ(S.c), nc = it.nc || 0;
    const need = it.g === 'swap' ? 2 : nc + 1;
    if (n < need) { toast(`${paletteItemName(it)} needs ${need} qubits — add a qubit first`, 'warn'); return; }
    let msg = '';
    commit((c) => {
      const spec = { g: it.g, controls: [], targets: [row], params: (it.params || []).slice() };
      if (it.g === 'swap') { const a = Math.min(row, n - 2); spec.targets = [a, a + 1]; }
      else if (nc) { const s = Math.min(row, n - 1 - nc); const blk = [...Array(nc + 1)].map((_, i) => s + i); spec.controls = blk.slice(0, nc); spec.targets = [blk[nc]]; }
      if (it.g === 'barrier') spec.targets = [0];
      if (it.g === 'measure') {
        if (QF.nC(c) === 0) { c.cregs.push({ name: QF.freshName(c, 'c'), size: n }); msg = 'Added a classical register to hold measurement results'; }
        spec.cbit = Math.min(row, QF.nC(c) - 1);
      }
      const op = QF.addOp(c, spec, col); S.sel = op.id; S.pop = op.id;
    });
    if (msg) toast(msg);
  }

  // ---------- composer render ----------
  function sortedOps() { return QF.sorted(S.c); }
  // IBM-Inspect-style stepping: S.upto = number of executed columns (null = final state)
  function curStep() { return S.upto === null ? QF.numCols(S.c) : S.upto; }
  function stepTo(u) {
    const N = QF.numCols(S.c);
    S.upto = u >= N ? null : Math.max(0, u);
    renderComposer(); renderViews(true);
  }
  QF.stepTo = stepTo;
  function renderComposer() {
    const n = QF.nQ(S.c), ops = sortedOps();
    const qLabels = [...Array(n).keys()].map((q) => QF.qLabel(S.c, q));
    const ncols = QF.numCols(S.c);
    const { svg } = QF.circuitSVG({ n, qLabels, cregs: S.c.cregs, ops, selectedId: S.sel, upto: S.upto === null ? undefined : S.upto, interactive: true, minCols: Math.max(10, ncols + 2) });
    const host = $('#composer'); const sl = host.scrollLeft;
    host.innerHTML = svg + (S.c.ops.length ? '' : '<div class="empty-hint">⟵ Drag a gate onto a wire to begin. Try <b>H</b> on q[0], or open 📚 Examples</div>');
    host.scrollLeft = sl;
    if (S.pop) { const g = host.querySelector(`.op[data-id="${S.pop}"]`); if (g) g.classList.add('pop'); S.pop = null; }
    $$('.op', host).forEach((g) => {
      const op = S.c.ops.find((o) => o.id === +g.dataset.id);
      g.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        const cell = cellAt(e.clientX, e.clientY);
        startDrag(e, { kind: 'move', op, grabRow: cell ? cell.row : op.targets[0] });
      });
    });
    host.onpointerdown = (e) => { if (e.target.closest('.op')) return; if (S.sel !== null) { S.sel = null; render(); } };
    // scrubber
    const sc = $('#scrub'); sc.max = ncols; sc.value = S.upto === null ? ncols : S.upto;
    const u = S.upto === null ? ncols : S.upto;
    $('#scrubLbl').textContent = S.upto === null ? `Final · ${ncols} step${ncols === 1 ? '' : 's'}` : `Step ${u} / ${ncols}`;
    $('#stFirst').disabled = $('#stPrev').disabled = u === 0;
    $('#stLast').disabled = S.upto === null;
    $('#stNext').title = u >= ncols ? 'Restart stepping from step 1 (→)' : `Execute step ${u + 1} (→)`;
    let info;
    if (!ncols) info = '';
    else if (S.upto === null) info = '<span class="muted">Showing the final state. Press <b>⏮</b> then <b>▶</b> to execute the circuit one step at a time (← → keys also work).</span>';
    else if (u === 0) info = '<b>Step 0:</b> before any gate. Every qubit is |0⟩. Press <b>▶</b> to execute step 1.';
    else {
      const done = ops.filter((o) => o.col === u - 1).map((o) => `<span class="chip">${esc(opDisplayName(o))} ${o.g === 'barrier' ? '' : esc([...o.controls, ...o.targets].map((q) => QF.qLabel(S.c, q)).join(o.controls.length ? ' → ' : ', '))}</span>`).join(' ');
      info = `<b>Step ${u}:</b> executed ${done}`;
    }
    $('#stepInfo').innerHTML = info;
    $('#leftAlign').checked = S.c.leftAlign;
  }

  // ---------- gate editor (control / target selection) ----------
  function qOptions(sel, exclude = []) {
    const n = QF.nQ(S.c); let h = '';
    for (let q = 0; q < n; q++) h += `<option value="${q}"${q === sel ? ' selected' : ''}${exclude.includes(q) && q !== sel ? ' class="used"' : ''}>${esc(QF.qLabel(S.c, q))}</option>`;
    return h;
  }
  function opDisplayName(op) {
    const k = op.controls.length, base = GATES[op.g].label;
    if (op.g === 'x' && k === 1) return 'CNOT (CX)'; if (op.g === 'x' && k === 2) return 'Toffoli (CCX)';
    if (op.g === 'swap' && k === 1) return 'Fredkin (CSWAP)';
    return (k ? 'C'.repeat(Math.min(k, 3)) + (k > 3 ? `(${k})` : '') : '') + (op.g === 'swap' ? 'SWAP' : base);
  }
  function renderEdit() {
    const box = $('#editPanel'), pal = $('#palette');
    const op = S.c.ops.find((o) => o.id === S.sel);
    if (!op) { box.hidden = true; pal.hidden = false; return; }
    box.hidden = false; pal.hidden = true;
    const g = GATES[op.g], used = QF.opQubits(op), n = QF.nQ(S.c);
    let h = `<div class="ehead"><h3>Edit ${esc(opDisplayName(op))} gate</h3><button class="x" id="eClose" title="Close (Esc)">✕</button></div>`;
    h += `<p class="muted small">${esc(g.desc)}</p>`;
    if (op.g === 'barrier') { h += `<div class="ebtns"><button id="eDel" class="warn">🗑 Delete</button></div>`; box.innerHTML = h; wireEdit(op); return; }
    h += '<div class="esec"><div class="etitle">Connections</div>';
    if (op.g === 'measure') {
      h += `<label class="fld">Qubit<select data-role="t0">${qOptions(op.targets[0])}</select></label>`;
      let co = ''; for (let b = 0; b < QF.nC(S.c); b++) co += `<option value="${b}"${b === op.cbit ? ' selected' : ''}>${esc(QF.cLabel(S.c, b))}</option>`;
      h += `<label class="fld">Classical bit<select data-role="cbit">${co}</select></label>`;
    } else {
      op.targets.forEach((t, i) => { h += `<label class="fld tgt">${op.g === 'swap' ? 'Swap qubit ' + (i + 1) : 'Target'} <span class="badge t">⊕ target</span><select data-role="t${i}">${qOptions(t, used)}</select></label>`; });
    }
    h += '</div>';
    if (!g.nonunitary) {
      h += '<div class="esec"><div class="etitle">Modifiers <span class="muted small">(controls)</span></div>';
      op.controls.forEach((cq, i) => {
        h += `<div class="ctrl-row"><label class="fld">Control (ctrl) <span class="badge c">● control</span><select data-role="c${i}">${qOptions(cq, used)}</select></label>`;
        h += `<button class="icon" data-mk="${i}" title="Make this qubit the target (swap roles)">⇅</button><button class="icon" data-delc="${i}" title="Remove this control">🗑</button></div>`;
      });
      const free = n - used.length;
      h += `<button id="eAddC" ${free ? '' : 'disabled'} title="${free ? 'Add a control qubit' : 'No free qubit — add one first'}">+ Add control</button>`;
      if (op.controls.length) h += ` <button id="eFlip" title="Swap the first control with the target">⇅ Flip control ↔ target</button>`;
      h += '</div>';
    }
    if (g.np) {
      h += '<div class="esec"><div class="etitle">Parameters</div>';
      (QF.PARAM_NAMES[op.g] || []).forEach((pn, i) => {
        const v = op.params[i] || 0;
        h += `<div class="param"><label>${pn} = <input class="pin" data-pi="${i}" value="${QF.fmtAngle(v)}" /></label>
          <input type="range" class="prange" data-pi="${i}" min="${-2 * Math.PI}" max="${2 * Math.PI}" step="${Math.PI / 48}" value="${v}" />
          <div class="chips">${['π/4', 'π/2', 'π', '-π/2', '0'].map((x) => `<button class="chip" data-pi="${i}" data-v="${x}">${x}</button>`).join('')}</div></div>`;
      });
      h += '</div>';
    }
    if (!g.nonunitary) {
      h += `<details class="esec" open><summary class="etitle">Matrix${op.controls.length ? ' (applied when every control is |1⟩)' : ''}</summary>${op.g === 'swap' ? '<p class="small muted">Swaps |01⟩ ↔ |10⟩.</p>' : QF.matrixHTML(QF.gateMatrix(op))}</details>`;
      h += `<details class="esec" open><summary class="etitle">What this gate did</summary>${stepMath(op)}</details>`;
    }
    h += `<div class="ebtns"><button id="eDup">⧉ Duplicate</button>${!g.nonunitary ? '<button id="eDec">⛓ Decompose</button>' : ''}<button id="eDel" class="warn">🗑 Delete</button></div>`;
    box.innerHTML = h; wireEdit(op);
  }
  function dirac(st, n, max = 6) {
    const terms = [];
    for (let i = 0; i < st.re.length; i++) { const z = [st.re[i], st.im[i]]; if (QF.C.abs2(z) > 1e-6) terms.push([i, z]); }
    terms.sort((a, b) => QF.C.abs2(b[1]) - QF.C.abs2(a[1]));
    const show = terms.slice(0, max).sort((a, b) => a[0] - b[0]);
    let s = show.map(([i, z], k) => {
      let c = QF.fmtC(z, 3); const neg = c.startsWith('-') && !c.includes(' ');
      if (c === '1') c = ''; if (c.includes(' ')) c = '(' + c + ')';
      return (k === 0 ? (neg ? '−' + c.slice(1) : c) : (neg ? ' − ' + c.slice(1) : ' + ' + c)) + `<span class="ket">|${i.toString(2).padStart(n, '0')}⟩</span>`;
    }).join('');
    if (terms.length > max) s += ` + … (${terms.length - max} more)`;
    return s || '0';
  }
  function stepMath(op) {
    const ops = sortedOps(), idx = ops.indexOf(op), n = QF.nQ(S.c);
    const before = QF.zeroState(n); ops.slice(0, idx).forEach((o) => { if (!GATES[o.g].nonunitary) QF.applyUnitary(before, o); });
    const after = QF.cloneState(before); QF.applyUnitary(after, op);
    return `<div class="math"><div><span class="muted">before</span> ${dirac(before, n)}</div><div class="arrow">↓ ${esc(opDisplayName(op))} on ${esc(QF.qLabel(S.c, op.targets[0]))}${op.controls.length ? ' (if ' + op.controls.map((q) => esc(QF.qLabel(S.c, q))).join(', ') + ' = 1)' : ''}</div><div><span class="muted">after</span> ${dirac(after, n)}</div></div>`;
  }
  function wireEdit(op) {
    const box = $('#editPanel');
    const mut = (fn) => commit((c) => { const o = c.ops.find((x) => x.id === op.id); if (o) { fn(o, c); QF.place(c, o, o.col); } });
    $('#eClose', box).onclick = () => { S.sel = null; render(); };
    const del = $('#eDel', box); if (del) del.onclick = () => { commit((c) => QF.removeOp(c, op.id)); S.sel = null; render(); };
    const dup = $('#eDup', box); if (dup) dup.onclick = () => commit((c) => { const o = c.ops.find((x) => x.id === op.id); const nw = QF.addOp(c, o, o.col + 1); S.sel = nw.id; });
    const dec = $('#eDec', box); if (dec) dec.onclick = () => QF.openLabWithOp && QF.openLabWithOp(op);
    $$('select[data-role]', box).forEach((sel) => sel.onchange = () => {
      const role = sel.dataset.role, v = +sel.value;
      mut((o) => {
        if (role === 'cbit') { o.cbit = v; return; }
        const list = role[0] === 't' ? o.targets : o.controls, i = +role.slice(1), old = list[i];
        // if the chosen qubit is already used by this gate, swap the two roles
        const ti = o.targets.indexOf(v), ci = o.controls.indexOf(v);
        if (ti >= 0) o.targets[ti] = old; else if (ci >= 0) o.controls[ci] = old;
        list[i] = v;
      });
    });
    $$('[data-delc]', box).forEach((b) => b.onclick = () => mut((o) => o.controls.splice(+b.dataset.delc, 1)));
    $$('[data-mk]', box).forEach((b) => b.onclick = () => mut((o) => { const i = +b.dataset.mk, t = o.targets[0]; o.targets[0] = o.controls[i]; o.controls[i] = t; }));
    const flip = $('#eFlip', box); if (flip) flip.onclick = () => mut((o) => { const t = o.targets[0]; o.targets[0] = o.controls[0]; o.controls[0] = t; });
    const add = $('#eAddC', box); if (add) add.onclick = () => mut((o, c) => {
      const used = QF.opQubits(o), n = QF.nQ(c), t = o.targets[0];
      const free = [...Array(n).keys()].filter((q) => !used.includes(q)).sort((a, b) => Math.abs(a - t) - Math.abs(b - t));
      if (free.length) o.controls.push(free[0]);
    });
    const setP = (i, v) => mut((o) => { o.params[i] = v; });
    $$('.pin', box).forEach((inp) => inp.onchange = () => { try { setP(+inp.dataset.pi, QF.parseAngle(inp.value)); } catch (e) { toast(e.message, 'warn'); } });
    $$('.prange', box).forEach((rg) => rg.onpointerdown = () => { const o = S.c.ops.find((x) => x.id === op.id); S._pBefore = o.params[+rg.dataset.pi]; });
    $$('.prange', box).forEach((rg) => rg.oninput = () => { const o = S.c.ops.find((x) => x.id === op.id); o.params[+rg.dataset.pi] = +rg.value; liveParam(); });
    $$('.prange', box).forEach((rg) => rg.onchange = () => { const v = +rg.value; const o = S.c.ops.find((x) => x.id === op.id); o.params[+rg.dataset.pi] = S._pBefore ?? v; S._pBefore = undefined; setP(+rg.dataset.pi, v); });
    $$('.chip[data-pi]', box).forEach((b) => b.onclick = () => setP(+b.dataset.pi, QF.parseAngle(b.dataset.v)));
  }
  // slider drag: update views live without flooding history
  let liveTimer = null;
  function liveParam() { if (liveTimer) return; liveTimer = requestAnimationFrame(() => { liveTimer = null; renderComposer(); renderViews(false); $$('.pin').forEach((inp) => { const o = S.c.ops.find((x) => x.id === S.sel); if (o) inp.value = QF.fmtAngle(o.params[+inp.dataset.pi]); }); }); }

  // ---------- views ----------
  function currentState() { return QF.simulate(QF.nQ(S.c), sortedOps(), S.upto === null ? Infinity : S.upto); }
  function renderBloch(st, animate) {
    const n = st.n, grid = $('#blochGrid');
    if (S.blochs.length !== n || grid.children.length !== n) {
      S.blochs.forEach((b) => b.destroy()); grid.innerHTML = ''; S.blochs = [];
      for (let q = 0; q < n; q++) {
        const card = document.createElement('div'); card.className = 'bcard';
        card.innerHTML = `<div class="blab"></div><canvas></canvas><div class="binfo"></div>`; grid.appendChild(card);
        S.blochs.push(new QF.Bloch($('canvas', card)));
      }
      grid.style.setProperty('--cols', Math.min(n, n > 4 ? 3 : n === 4 ? 2 : n));
      requestAnimationFrame(() => S.blochs.forEach((b) => b.resize()));
      animate = false;
    }
    [...grid.children].forEach((card, q) => {
      const v = QF.blochVector(st, q), r = Math.hypot(v.x, v.y, v.z);
      S.blochs[q].setVector(v, animate);
      $('.blab', card).textContent = QF.qLabel(S.c, q);
      const th = Math.acos(Math.max(-1, Math.min(1, v.z / (r || 1)))), ph = Math.atan2(v.y, v.x);
      $('.binfo', card).innerHTML = r > 0.98
        ? `<span>θ ${QF.fmtAngle(th)}</span><span>φ ${r * Math.hypot(v.x, v.y) > 1e-3 ? QF.fmtAngle(ph) : '—'}</span><span>P(1) ${Math.round(v.p1 * 100)}%</span>`
        : `<span class="ent-tag" title="Arrow shorter than 1 → this qubit is entangled with others">🔗 entangled · |r| = ${QF.fmtNum(r, 2)}</span>`;
      card.classList.toggle('entangled', r <= 0.98);
    });
  }
  function bitsLabel(i, n) { return i.toString(2).padStart(n, '0'); }
  function barsSVG(items, opts = {}) { // items [{label, p, color, title}]
    const W = Math.max(280, items.length * (items.length > 32 ? 14 : 34)), H = 170, b = 26, t = 18;
    const bw = (W - 10) / items.length;
    let s = `<svg class="bars" viewBox="0 0 ${W} ${H + 24}" width="${W}" height="${H + 24}">`;
    for (const f of [0.25, 0.5, 0.75, 1]) s += `<line class="grid" x1="0" x2="${W}" y1="${t + (H - t - b) * (1 - f)}" y2="${t + (H - t - b) * (1 - f)}"/>`;
    items.forEach((it, i) => {
      const x = 5 + i * bw, h = (H - t - b) * it.p, y = t + (H - t - b) - h;
      s += `<g class="bar"><title>${esc(it.title || '')}</title><rect class="bbg" x="${x + 2}" y="${t}" width="${bw - 4}" height="${H - t - b}" rx="3"/>`;
      s += `<rect x="${x + 2}" y="${y}" width="${bw - 4}" height="${Math.max(h, 0)}" rx="3" fill="${it.color}" class="bfill"/>`;
      if (it.p > 0.005 && bw > 22) s += `<text class="bval" x="${x + bw / 2}" y="${y - 4}" text-anchor="middle">${Math.round(it.p * 1000) / 10}%</text>`;
      if (bw > 10) s += `<text class="blab2" x="${x + bw / 2}" y="${H - b + 14}" text-anchor="middle" ${it.label.length > 4 && bw < 40 ? `transform="rotate(-50 ${x + bw / 2} ${H - b + 14})"` : ''}>${esc(it.label)}</text>`;
      s += '</g>';
    });
    return s + '</svg>';
  }
  function renderProbs(st) {
    const n = st.n, N = 1 << n, items = [];
    const hideZero = n >= 5;
    for (let i = 0; i < N; i++) {
      const z = [st.re[i], st.im[i]], p = QF.C.abs2(z);
      if (hideZero && p < 1e-6) continue;
      items.push({ label: bitsLabel(i, n), p, color: p > 1e-9 ? QF.phaseColor(QF.C.arg(z)) : '#8a8f9c', title: `|${bitsLabel(i, n)}⟩  P = ${QF.fmtNum(p * 100, 2)}%  amplitude ${QF.fmtC(z)}  phase ${QF.fmtNum(QF.C.arg(z) * 180 / Math.PI, 1)}°` });
    }
    $('#probIdeal').innerHTML = `<div class="bars-wrap">${barsSVG(items)}</div><div class="cap">Bit order: ${[...Array(n).keys()].reverse().map((q) => esc(QF.qLabel(S.c, q))).join(' ')} ${hideZero ? '· zero-probability states hidden' : ''} · colour = phase</div>`;
  }
  function renderSV(st) {
    const n = st.n, N = 1 << n;
    $('#dirac').innerHTML = '|ψ⟩ = ' + dirac(st, n, 6);
    let h = '<table><tr><th>basis</th><th>amplitude</th><th>prob.</th><th>phase</th></tr>';
    for (let i = 0; i < N; i++) {
      const z = [st.re[i], st.im[i]], p = QF.C.abs2(z); if (n > 3 && p < 1e-6) continue;
      const ph = QF.C.arg(z), col = p > 1e-9 ? QF.phaseColor(ph) : '#8a8f9c';
      h += `<tr class="${p < 1e-9 ? 'zero' : ''}"><td class="mono">|${bitsLabel(i, n)}⟩</td><td class="mono">${QF.fmtC(z)}</td><td><div class="pbar"><i style="width:${p * 100}%;background:${col}"></i></div>${QF.fmtNum(p * 100, 1)}%</td>
        <td><svg class="phw" viewBox="-10 -10 20 20"><circle r="8"/>${p > 1e-9 ? `<line x2="${8 * Math.cos(ph)}" y2="${-8 * Math.sin(ph)}" stroke="${col}"/>` : ''}</svg>${p > 1e-9 ? QF.fmtNum(ph * 180 / Math.PI, 0) + '°' : ''}</td></tr>`;
    }
    $('#svTable').innerHTML = h + '</table>';
    // entanglement: entropy of each qubit's reduced state
    let anyEnt = false, eh = '<div class="etitle">Entanglement with the rest <span class="muted small">(entropy of each qubit)</span></div>';
    for (let q = 0; q < n; q++) {
      const v = QF.blochVector(st, q), r = Math.min(1, Math.hypot(v.x, v.y, v.z));
      const l1 = (1 + r) / 2, l2 = (1 - r) / 2; const Hs = -(l1 > 1e-12 ? l1 * Math.log2(l1) : 0) - (l2 > 1e-12 ? l2 * Math.log2(l2) : 0);
      if (Hs > 0.01) anyEnt = true;
      eh += `<div class="erow"><span class="mono">${esc(QF.qLabel(S.c, q))}</span><div class="ebar"><i style="width:${Hs * 100}%"></i></div><span class="mono">${QF.fmtNum(Hs, 2)}</span></div>`;
    }
    $('#entMeter').innerHTML = n > 1 ? eh : '<p class="muted small">Add a second qubit and a CNOT to see entanglement.</p>';
    const chip = $('#entChip'); chip.textContent = n < 2 ? 'single qubit' : anyEnt ? '🔗 Entangled' : '✓ Product state'; chip.className = 'chip ' + (anyEnt ? 'hot' : '');
  }
  function renderShots() {
    const out = $('#shotOut');
    const hasM = S.c.ops.some((o) => o.g === 'measure');
    if (!hasM) { out.innerHTML = '<p class="muted">No measurements yet. Shots only report what you measure.</p><button id="shotMeasureAll">⏱ Measure all qubits</button>'; $('#shotMeasureAll').onclick = measureAll; return; }
    if (!S.lastShots) { out.innerHTML = '<p class="muted">Press <b>Run</b> to sample the circuit like real hardware does.</p>'; return; }
    const { counts, shots, noise } = S.lastShots, keys = Object.keys(counts).sort();
    const items = keys.map((k) => ({ label: k, p: counts[k] / shots, color: 'var(--accent)', title: `${k}: ${counts[k]} / ${shots}` }));
    out.innerHTML = `<div class="bars-wrap">${barsSVG(items)}</div><div class="cap">${shots} shots${noise ? ' · noise ' + (noise * 100).toFixed(1) + '%' : ''} · classical bits ${S.c.cregs.slice().reverse().map((r) => esc(r.name)).join(' ')} (highest bit left)</div>`;
  }
  function renderViews(animate = true) {
    const st = currentState();
    renderBloch(st, animate); renderProbs(st); renderSV(st);
    if (S.probTab === 'shots') renderShots();
    if (S.mission) renderMissionBar(st);
  }

  // ---------- code panel ----------
  let codeFocus = false;
  function renderCode(force) {
    if (codeFocus && !force) return;
    $('#code').value = S.codeTab === 'qasm' ? QF.toQasm(S.c) : QF.toQiskit(S.c);
    $('#code').readOnly = S.codeTab !== 'qasm';
    const st = $('#codeStatus'); st.className = 'code-status ok';
    st.textContent = S.codeTab === 'qasm' ? '✓ In sync — edit the code and the circuit redraws' : 'Read-only · paste into a Jupyter notebook with qiskit installed';
  }
  let parseT = null;
  function onCodeInput() {
    clearTimeout(parseT);
    parseT = setTimeout(() => {
      const st = $('#codeStatus');
      try {
        const c = QF.fromQasm($('#code').value);
        const before = QF.snapshot(S.c);
        c.leftAlign = S.c.leftAlign;
        if (JSON.stringify({ q: c.qregs, c: c.cregs }) === JSON.stringify({ q: S.c.qregs, c: S.c.cregs }) && QF.toQasm(c) === QF.toQasm(S.c)) { st.className = 'code-status ok'; st.textContent = '✓ In sync'; return; }
        S.undo.push(before); S.redo = [];
        S.c = c; S.sel = null; S.upto = null; render(false);
        st.className = 'code-status ok'; st.textContent = '✓ Parsed — circuit updated';
      } catch (e) { st.className = 'code-status bad'; st.textContent = '⚠ ' + e.message; }
    }, 450);
  }

  // ---------- registers modal ----------
  function openRegs() {
    const body = $('#modalBody');
    const draw = () => {
      const row = (r, i, kind) => `<div class="reg-row"><input class="rname" data-k="${kind}" data-i="${i}" value="${esc(r.name)}" />
        <div class="stepper"><button data-act="${kind}-" data-i="${i}">−</button><span>${r.size}</span><button data-act="${kind}+" data-i="${i}">+</button></div>
        <button class="icon" data-act="${kind}del" data-i="${i}" title="Delete register">🗑</button></div>`;
      body.innerHTML = `<h2>Manage registers</h2><p class="muted small">Quantum registers hold qubits; classical registers store measurement results. Removing a qubit/bit also removes gates that use it (undo with Ctrl+Z).</p>
        <div class="regs"><div><h4>Quantum registers <span class="muted small">${QF.nQ(S.c)}/${QF.MAXQ} qubits</span></h4>${S.c.qregs.map((r, i) => row(r, i, 'q')).join('')}<button data-act="qadd">+ Add quantum register</button></div>
        <div><h4>Classical registers <span class="muted small">${QF.nC(S.c)}/${QF.MAXC} bits</span></h4>${S.c.cregs.map((r, i) => row(r, i, 'c')).join('') || '<p class="muted small">None yet.</p>'}<button data-act="cadd">+ Add classical register</button></div></div>
        <div id="regErr" class="err"></div>`;
      $$('[data-act]', body).forEach((b) => b.onclick = () => {
        const i = +b.dataset.i, a = b.dataset.act;
        commit((c) => ({ 'q+': () => QF.addQubit(c, i), 'q-': () => QF.removeQubit(c, i), qdel: () => QF.removeQReg(c, i), qadd: () => QF.addQReg(c, QF.freshName(c, 'r'), 1),
          'c+': () => QF.addCbit(c, i), 'c-': () => QF.removeCbit(c, i), cdel: () => QF.removeCReg(c, i), cadd: () => QF.addCReg(c, QF.freshName(c, 'c'), 1) }[a])());
        draw();
      });
      $$('.rname', body).forEach((inp) => inp.onchange = () => {
        const reg = (inp.dataset.k === 'q' ? S.c.qregs : S.c.cregs)[+inp.dataset.i];
        const err = QF.validName(S.c, inp.value.trim(), reg);
        if (err) { $('#regErr').textContent = err; inp.value = reg.name; return; }
        $('#regErr').textContent = ''; commit(() => { reg.name = inp.value.trim(); });
      });
    };
    draw(); openModal();
  }
  function openModal() { $('#modal').hidden = false; }
  function closeModal() { $('#modal').hidden = true; }
  QF.openModal = (html) => { $('#modalBody').innerHTML = html; openModal(); };

  function measureAll() {
    commit((c) => {
      const n = QF.nQ(c);
      if (QF.nC(c) < n) { if (!c.cregs.length) c.cregs.push({ name: QF.freshName(c, 'c'), size: n }); else c.cregs[c.cregs.length - 1].size += n - QF.nC(c); }
      const col = QF.numCols(c);
      QF.addOp(c, { g: 'barrier', targets: [0] }, col);
      for (let q = 0; q < n; q++) QF.addOp(c, { g: 'measure', targets: [q], cbit: q }, col + 1 + q);
    });
  }

  // ---------- missions bar ----------
  function renderMissionBar(st) {
    const m = S.mission, bar = $('#missionBar'); bar.hidden = false;
    if (QF.nQ(S.c) !== m.n) { bar.innerHTML = `<b>🎯 ${esc(m.title)}</b> needs exactly ${m.n} qubit(s). <button id="mFix">Fix qubits</button> <button id="mQuit">Quit</button>`; $('#mFix').onclick = () => startMission(m.id); $('#mQuit').onclick = quitMission; return; }
    const full = QF.simulate(m.n, sortedOps());
    const f = QF.fidelity(full, m.target), win = f > 0.999;
    const gates = S.c.ops.filter((o) => !GATES[o.g].nonunitary).length;
    const stars = win ? (gates <= m.par ? 3 : gates <= m.par + 2 ? 2 : 1) : 0;
    const tItems = m.target.map((z, i) => ({ label: bitsLabel(i, m.n), p: QF.C.abs2(z), color: QF.C.abs2(z) > 1e-9 ? QF.phaseColor(QF.C.arg(z)) : '#8a8f9c', title: QF.fmtC(z) }));
    bar.className = 'mission-bar' + (win ? ' win' : '');
    bar.innerHTML = `<div class="mb-l"><div class="mb-t">🎯 ${esc(m.title)} <span class="chip">${esc(m.concept)}</span></div><div>${esc(m.goal)}</div>
      <div class="mb-hint" ${S.showHint ? '' : 'hidden'}>💡 ${esc(m.hint)}</div></div>
      <div class="mb-target"><div class="small muted">target</div>${barsSVG(tItems).replace('class="bars"', 'class="bars mini"')}</div>
      <div class="mb-r"><div class="fid"><div class="small muted">match</div><div class="fidv">${(f * 100).toFixed(1)}%</div><div class="ebar"><i style="width:${f * 100}%"></i></div></div>
      ${win ? `<div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div><div class="small">${gates} gate(s) · par ${m.par}</div>` : ''}
      <div class="row"><button id="mHint">💡 Hint</button>${win ? '<button id="mNext" class="primary">Next ▶</button>' : ''}<button id="mQuit">✕</button></div></div>`;
    $('#mHint').onclick = () => { S.showHint = !S.showHint; renderMissionBar(st); };
    $('#mQuit').onclick = quitMission;
    if (win) {
      $('#mNext').onclick = () => { const i = QF.MISSIONS.findIndex((x) => x.id === m.id); const nx = QF.MISSIONS[i + 1]; nx ? startMission(nx.id) : quitMission(); };
      const prog = JSON.parse(store.get('qf-missions') || '{}');
      if ((prog[m.id] || 0) < stars) { prog[m.id] = stars; store.set('qf-missions', JSON.stringify(prog)); toast(`Mission complete! ${'★'.repeat(stars)}`, 'good'); celebrate(); }
    }
  }
  function startMission(id) {
    const m = QF.MISSIONS.find((x) => x.id === id); S.mission = m; S.showHint = false;
    const c = QF.newCircuit(m.n, 0); loadCircuit(c); setMode('composer');
  }
  function quitMission() { S.mission = null; $('#missionBar').hidden = true; render(); }
  QF.startMission = startMission;
  function celebrate() {
    for (let i = 0; i < 40; i++) {
      const p = document.createElement('i'); p.className = 'confetti';
      p.style.left = 50 + (Math.random() - 0.5) * 40 + 'vw'; p.style.background = QF.phaseColor(Math.random() * 6.28);
      p.style.setProperty('--dx', (Math.random() - 0.5) * 600 + 'px'); p.style.setProperty('--dy', 300 + Math.random() * 400 + 'px');
      document.body.appendChild(p); setTimeout(() => p.remove(), 1600);
    }
  }

  // ---------- render all ----------
  function render(animate = true) {
    renderComposer(); renderEdit(); renderViews(animate); renderCode();
    $('#btnUndo').disabled = !S.undo.length; $('#btnRedo').disabled = !S.redo.length;
    store.set('qf-circuit', QF.snapshot(S.c));
  }
  QF.render = render;

  // ---------- modes ----------
  let curMode = 'composer';
  function setMode(m) {
    const changed = m !== curMode; curMode = m;
    $$('.modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
    $$('.mode').forEach((s) => {
      const show = s.id === 'mode-' + m; s.hidden = !show;
      if (show && changed) { s.classList.remove('enter'); void s.offsetWidth; s.classList.add('enter'); }
    });
    moveInk();
    if (changed) window.scrollTo({ top: 0, behavior: 'smooth' });
    if (m === 'composer') requestAnimationFrame(() => S.blochs.forEach((b) => b.resize()));
    if (QF.onMode) QF.onMode(m);
  }
  QF.setMode = setMode;
  QF.curMode = () => curMode;
  // sliding underline under the active tab
  function moveInk() {
    const on = $('.modes button.on'), ink = $('.mode-ink'); if (!on || !ink) return;
    ink.style.width = on.offsetWidth - 20 + 'px'; ink.style.transform = `translateX(${on.offsetLeft + 10}px)`;
  }
  // ---------- light / dark theme ----------
  function setTheme(t) {
    document.documentElement.classList.add('theming');
    document.documentElement.dataset.theme = t; store.set('qx-theme', t);
    QF.phaseL = t === 'light' ? 56 : 64;
    render(false); S.blochs.forEach((b) => b.draw());
    if (curMode !== 'composer' && QF.onMode) QF.onMode(curMode);
    setTimeout(() => document.documentElement.classList.remove('theming'), 600);
  }
  QF.setTheme = setTheme;
  QF.phaseL = document.documentElement.dataset.theme === 'light' ? 56 : 64;

  // ---------- help ----------
  function openHelp() {
    QF.openModal(`<h2>Welcome to QuantumXplore</h2>
      <p class="muted">A zero-to-circuit quantum lab: every change you make shows up at once as <b>math</b>, <b>pictures</b> and <b>circuits</b>. New here? The narrated <b>▶ Walkthrough</b> shows everything in about 6 minutes.</p>
      <ol class="guide">
        <li><b>Drag a gate</b> from the left panel onto a qubit wire. Try <b>H</b> on q[0].</li>
        <li>Watch the three views update together: the <b>Bloch sphere</b> arrow moves to the equator, the <b>probability bars</b> split 50/50 and the <b>statevector</b> shows 0.707|0⟩ + 0.707|1⟩.</li>
        <li>Drop a <b>CNOT</b>, then <b>click it</b> to choose which qubit is the <b>control ●</b> and which is the <b>target ⊕</b> (just like IBM Quantum Composer's "Edit gate" panel). Use ⇅ to swap roles or "+ Add control" to make a Toffoli.</li>
        <li>Use <b>Registers</b> (or the <b>± Q-reg / ± C-reg</b> buttons) to add or remove quantum and classical registers.</li>
        <li>Press <b>⏮</b> then <b>▶</b> under the circuit to execute it one step per click, like IBM Composer's Inspect mode.</li>
        <li><b>Decompose</b> shows how big gates become the native gates real IBM chips run.</li>
        <li><b>State → Circuit</b> lets you design a state and builds the circuit for you.</li>
        <li><b>Noise Lab</b> shows how real-hardware noise affects your circuit.</li>
        <li><b>Learn</b> has tracks for every department (ECE, CSE, AI/ML, MECH, EEE), and <b>Missions</b> has guided challenges.</li>
        <li>The <b>☀ / ☾</b> button switches between light and dark mode.</li>
      </ol>
      <div class="legend"><span class="wheel big"></span><div><b>Colour = phase.</b> Throughout the app, the hue of a bar or dot is the complex phase of the amplitude (red = 0°, green ≈ 120°, blue ≈ 240°). The height or size is the magnitude.</div></div>
      <p class="small muted">Shortcuts: Del = delete selected gate · Ctrl+Z / Ctrl+Y = undo / redo · Esc = deselect · ← → = step through.</p>
      <div class="row"><button id="helpDemo" class="primary">▶ Watch the walkthrough</button><button id="helpEx">Browse example circuits</button></div>`);
    $('#helpDemo').onclick = () => (QF.startVideo ? QF.startVideo() : QF.startTour());
    $('#helpEx').onclick = () => $('#btnExamples').click();
  }

  // ---------- init ----------
  function init() {
    // restore circuit: URL hash > localStorage > demo
    try {
      if (location.hash.length > 3) S.c = QF.fromHash(location.hash.slice(1));
      else if (store.get('qf-circuit')) S.c = QF.restore(store.get('qf-circuit'));
      else { QF.addOp(S.c, { g: 'h', targets: [0] }); QF.addOp(S.c, { g: 'x', controls: [0], targets: [1] }); }
    } catch (e) { S.c = QF.newCircuit(2, 2); }
    renderPalette();
    $$('.modes button').forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
    $('#btnUndo').onclick = undo; $('#btnRedo').onclick = redo;
    $('#btnRegs').onclick = openRegs; $('#btnHelp').onclick = openHelp;
    $('#modalX').onclick = closeModal; $('#modal').onclick = (e) => { if (e.target.id === 'modal') closeModal(); };
    $('#btnTheme').onclick = () => setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
    window.addEventListener('resize', moveInk);
    requestAnimationFrame(moveInk);
    $('#qPlus').onclick = () => { commit((c) => QF.addQReg(c, QF.freshName(c, 'r'), 1)); const r = S.c.qregs[S.c.qregs.length - 1]; toast(`Quantum register "${r.name}" (${r.size} qubit) — resize or rename it in ▤ Registers`); };
    $('#qMinus').onclick = () => commit((c) => (c.qregs.length > 1 ? QF.removeQReg(c, c.qregs.length - 1) : 'This is the only quantum register — resize it in ▤ Registers instead.'));
    $('#cPlus').onclick = () => { commit((c) => QF.addCReg(c, QF.freshName(c, 'c'), 1)); const r = S.c.cregs[S.c.cregs.length - 1]; if (r) toast(`Classical register "${r.name}" added`); };
    $('#cMinus').onclick = () => commit((c) => (c.cregs.length ? QF.removeCReg(c, c.cregs.length - 1) : 'No classical registers to remove.'));
    $('#measureAll').onclick = measureAll;
    $('#btnClear').onclick = () => { commit((c) => { c.ops = []; }); S.sel = null; S.upto = null; render(); };
    $('#leftAlign').onchange = (e) => commit((c) => { c.leftAlign = e.target.checked; if (c.leftAlign) QF.compact(c); });
    // scrubber
    $('#scrub').oninput = (e) => stepTo(+e.target.value);
    $('#stFirst').onclick = () => stepTo(0);
    $('#stLast').onclick = () => stepTo(Infinity);
    $('#stPrev').onclick = () => stepTo(curStep() - 1);
    $('#stNext').onclick = () => { const N = QF.numCols(S.c); if (!N) return toast('Add some gates first'); stepTo(curStep() >= N ? 1 : curStep() + 1); };
    // code
    $$('#codeTabs button').forEach((b) => (b.onclick = () => { S.codeTab = b.dataset.code; $$('#codeTabs button').forEach((x) => x.classList.toggle('on', x === b)); renderCode(true); }));
    $('#code').addEventListener('focus', () => (codeFocus = true));
    $('#code').addEventListener('blur', () => { codeFocus = false; renderCode(); });
    $('#code').addEventListener('input', () => { if (S.codeTab === 'qasm') onCodeInput(); });
    $('#copyCode').onclick = () => { navigator.clipboard && navigator.clipboard.writeText($('#code').value).then(() => toast('Copied', 'good')); };
    $('#dlCode').onclick = () => {
      const qasm = S.codeTab === 'qasm', blob = new Blob([$('#code').value], { type: 'text/plain' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = ($('#circName').value.trim().replace(/[^\w-]+/g, '_') || 'circuit') + (qasm ? '.qasm' : '.py'); a.click(); URL.revokeObjectURL(a.href);
    };
    // probabilities tabs
    $$('#probTabs button').forEach((b) => (b.onclick = () => { S.probTab = b.dataset.p; $$('#probTabs button').forEach((x) => x.classList.toggle('on', x === b)); $('#probIdeal').hidden = S.probTab !== 'ideal'; $('#probShots').hidden = S.probTab !== 'shots'; renderShots(); }));
    $('#noise').oninput = (e) => ($('#noiseLbl').textContent = (e.target.value * 100).toFixed(1) + '%');
    $('#runShots').onclick = () => {
      const shots = +$('#shotN').value, noise = +$('#noise').value;
      const counts = QF.runShots(QF.nQ(S.c), sortedOps(), QF.nC(S.c), shots, noise);
      S.lastShots = { counts, shots, noise }; renderShots();
    };
    // keyboard
    document.addEventListener('keydown', (e) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
      if (e.key === 'Escape') { closeModal(); if (S.sel !== null) { S.sel = null; render(); } }
      if (typing) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && S.sel !== null) { commit((c) => QF.removeOp(c, S.sel)); S.sel = null; render(); }
      else if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
        if ($('#mode-composer').hidden || document.body.classList.contains('touring')) return;
        e.preventDefault();
        ({ ArrowLeft: () => $('#stPrev').click(), ArrowRight: () => $('#stNext').click(), Home: () => stepTo(0), End: () => stepTo(Infinity) })[e.key]();
      }
    });
    window.addEventListener('resize', () => S.blochs.forEach((b) => b.resize()));
    render(false);
    // URL options: ?mode=noise|learn|decompose|synth|missions  ?track=ece  ?ex=<example #>  ?tour=0 (no welcome)
    const P = new URLSearchParams(location.search);
    if (P.get('ex') && QF.EXAMPLES && QF.EXAMPLES[+P.get('ex')]) setTimeout(() => QF.loadCircuit(QF.fromQasm('OPENQASM 3.0;\ninclude "stdgates.inc";\n' + QF.EXAMPLES[+P.get('ex')].q)), 0);
    if (P.get('track')) setTimeout(() => QF.openTrack && QF.openTrack(P.get('track')), 0);
    else if (P.get('mode')) setTimeout(() => setMode(P.get('mode')), 0);
    if (P.get('tour') === '0') store.set('qf-seen', '1');
    if (!store.get('qf-seen')) { store.set('qf-seen', '1'); openHelp(); }
  }
  QF.init = init;
  QF.barsSVG = barsSVG; QF.dirac = dirac; QF.bitsLabel = bitsLabel; QF.dropNew = dropNew; QF.measureAll = measureAll;
  document.addEventListener('DOMContentLoaded', init);
})(window.QF);
