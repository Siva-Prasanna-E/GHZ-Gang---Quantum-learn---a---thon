/* QuantumXplore — rendering: circuit SVG, Bloch sphere canvas, complex-matrix heat-maps */
(function (QF) {
  'use strict';
  const { GATES } = QF;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function opLabel(op) {
    if (op.g === 'u1') return 'U';
    return GATES[op.g] ? GATES[op.g].label : op.g;
  }
  function paramText(op) { return op.params && op.params.length ? op.params.map(QF.fmtAngle).join(',') : ''; }

  // ---------- circuit diagram ----------
  // o: { n, qLabels, cregs, ops, cols?, selectedId, upto, cellW, rowH, interactive, minCols, hoverDrop }
  function circuitSVG(o) {
    const n = o.n, cellW = o.cellW || 56, rowH = o.rowH || 54, labelW = o.labelW || 70, top = 14;
    const cols = o.cols || o.ops.map((op) => op.col);
    const ncols = Math.max(o.minCols || 0, cols.reduce((m, c) => Math.max(m, c + 1), 0));
    const cregs = o.cregs || [];
    const W = labelW + (ncols + (o.interactive ? 3 : 0.6)) * cellW + 16;
    const crowH = 40, qy = (q) => top + q * rowH + rowH / 2;
    const cy = (r) => top + n * rowH + r * crowH + crowH / 2;
    const H = top + n * rowH + cregs.length * crowH + 12;
    const cx = (c) => labelW + c * cellW + cellW / 2;
    const p = [];
    p.push(`<svg class="circ" xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" data-labelw="${labelW}" data-cellw="${cellW}" data-rowh="${rowH}" data-top="${top}">`);
    p.push('<defs><filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>');
    if (o.interactive && o.upto !== undefined && o.upto < ncols) {
      const x0 = labelW + o.upto * cellW; p.push(`<rect class="future" x="${x0}" y="0" width="${W - x0}" height="${H}"/>`);
      p.push(`<line class="scrubline" x1="${x0}" x2="${x0}" y1="2" y2="${H - 2}"/>`);
    }
    for (let q = 0; q < n; q++) {
      p.push(`<line class="wire" x1="${labelW - 6}" x2="${W - 8}" y1="${qy(q)}" y2="${qy(q)}"/>`);
      p.push(`<text class="wlabel" x="${labelW - 12}" y="${qy(q) + 4}" text-anchor="end">${esc(o.qLabels[q])}</text>`);
    }
    cregs.forEach((r, i) => {
      const y = cy(i);
      p.push(`<line class="cwire" x1="${labelW - 6}" x2="${W - 8}" y1="${y - 2}" y2="${y - 2}"/><line class="cwire" x1="${labelW - 6}" x2="${W - 8}" y1="${y + 2}" y2="${y + 2}"/>`);
      p.push(`<text class="wlabel c" x="${labelW - 12}" y="${y + 4}" text-anchor="end">${esc(r.name)}<tspan class="sz" dx="2">${r.size}</tspan></text>`);
    });
    if (o.interactive) p.push(`<rect id="dropHL" class="drophl" x="0" y="0" width="${cellW - 6}" height="${rowH - 6}" rx="9" style="display:none"/>`);

    o.ops.forEach((op, i) => {
      const col = cols[i], x = cx(col);
      const sel = o.selectedId != null && o.selectedId === op.id ? ' sel' : '';
      const fut = o.interactive && o.upto !== undefined && col >= o.upto ? ' dim' : '';
      const fam = op.g === 'x' && op.controls && op.controls.length ? 'cnot' : (GATES[op.g] || {}).fam || 'rot';
      p.push(`<g class="op fam-${fam}${sel}${fut}" data-id="${op.id === undefined ? '' : op.id}" data-i="${i}">`);
      if (op.g === 'barrier') {
        p.push(`<rect class="barrier" x="${x - 7}" y="${top + 2}" width="14" height="${n * rowH - 4}" rx="4"/>`);
        p.push(`<rect class="hit" x="${x - cellW / 2}" y="${top}" width="${cellW}" height="${n * rowH}"/>`);
        p.push('</g>'); return;
      }
      const ctr = op.controls || [], tg = op.targets;
      const all = [...ctr, ...tg], ymin = qy(Math.min(...all)), ymax = qy(Math.max(...all));
      if (all.length > 1) p.push(`<line class="link" x1="${x}" x2="${x}" y1="${ymin}" y2="${ymax}"/>`);
      ctr.forEach((q) => p.push(`<circle class="ctrl" cx="${x}" cy="${qy(q)}" r="6.5"/>`));
      if (op.g === 'swap') {
        tg.forEach((q) => { const y = qy(q); p.push(`<path class="swapx" d="M${x - 8} ${y - 8}L${x + 8} ${y + 8}M${x + 8} ${y - 8}L${x - 8} ${y + 8}"/>`); });
      } else if (op.g === 'x' && ctr.length) {
        const y = qy(tg[0]); p.push(`<circle class="oplus" cx="${x}" cy="${y}" r="15"/><path class="opluss" d="M${x - 15} ${y}H${x + 15}M${x} ${y - 15}V${y + 15}"/>`);
      } else if (op.g === 'measure') {
        const y = qy(tg[0]); const r = QF.regOf(o.cregs || [], op.cbit || 0);
        const ri = r ? cregs.indexOf(r.reg) : -1;
        if (ri >= 0) {
          const y2 = cy(ri) - 5;
          p.push(`<line class="mline" x1="${x - 2}" x2="${x - 2}" y1="${y + 18}" y2="${y2}"/><line class="mline" x1="${x + 2}" x2="${x + 2}" y1="${y + 18}" y2="${y2}"/>`);
          p.push(`<path class="marrow" d="M${x - 6} ${y2 - 6}L${x} ${y2 + 2}L${x + 6} ${y2 - 6}Z"/><text class="cidx" x="${x + 9}" y="${cy(ri) - 8}">${r.idx}</text>`);
        }
        p.push(`<rect class="box" x="${x - 18}" y="${y - 18}" width="36" height="36" rx="8"/>`);
        p.push(`<path class="meter" d="M${x - 11} ${y + 7}A12 12 0 0 1 ${x + 11} ${y + 7}M${x} ${y + 8}L${x + 7} ${y - 6}"/>`);
      } else {
        const y = qy(tg[0]), pt = paramText(op), lab = opLabel(op);
        const w = Math.max(36, Math.min(cellW - 4, pt.length * 5.6 + 12));
        p.push(`<rect class="box" x="${x - w / 2}" y="${y - 18}" width="${w}" height="36" rx="8"/>`);
        p.push(`<text class="glabel${pt ? ' up' : ''}" x="${x}" y="${pt ? y - 1 : y + 5}" text-anchor="middle">${esc(lab)}</text>`);
        if (pt) p.push(`<text class="gparam" x="${x}" y="${y + 11}" text-anchor="middle">${esc(pt)}</text>`);
      }
      const hy0 = Math.min(ymin, qy(tg[0])) - 20, hy1 = (op.g === 'measure' ? qy(tg[0]) : ymax) + 20;
      p.push(`<rect class="hit" x="${x - cellW / 2 + 3}" y="${hy0}" width="${cellW - 6}" height="${hy1 - hy0}"/>`);
      p.push('</g>');
    });
    p.push('</svg>');
    return { svg: p.join(''), W, H, ncols };
  }

  // ---------- Bloch sphere ----------
  const VIEW = { yaw: -0.65, pitch: 0.38, listeners: new Set() };
  class Bloch {
    constructor(canvas, opts = {}) {
      this.cv = canvas; this.ctx = canvas.getContext('2d'); this.v = { x: 0, y: 0, z: 1 }; this.from = null; this.trail = [];
      this.opts = opts; this.anim = null;
      this.resize(); VIEW.listeners.add(this);
      let drag = null;
      canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, yaw: VIEW.yaw, pitch: VIEW.pitch }; canvas.setPointerCapture(e.pointerId); });
      canvas.addEventListener('pointermove', (e) => {
        if (!drag) return;
        VIEW.yaw = drag.yaw + (e.clientX - drag.x) * 0.01;
        VIEW.pitch = Math.max(-1.3, Math.min(1.3, drag.pitch + (e.clientY - drag.y) * 0.01));
        VIEW.listeners.forEach((b) => b.draw());
      });
      canvas.addEventListener('pointerup', () => (drag = null));
      canvas.addEventListener('dblclick', () => { VIEW.yaw = -0.65; VIEW.pitch = 0.38; VIEW.listeners.forEach((b) => b.draw()); });
    }
    destroy() { VIEW.listeners.delete(this); if (this.anim) cancelAnimationFrame(this.anim); }
    resize() {
      const dpr = window.devicePixelRatio || 1, r = this.cv.getBoundingClientRect();
      const w = r.width || 180, h = r.height || 180;
      this.cv.width = w * dpr; this.cv.height = h * dpr; this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0); this.w = w; this.h = h; this.draw();
    }
    proj(x, y, z) {
      const cy = Math.cos(VIEW.yaw), sy = Math.sin(VIEW.yaw), cp = Math.cos(VIEW.pitch), sp = Math.sin(VIEW.pitch);
      const x1 = x * cy - y * sy, y1 = x * sy + y * cy;
      const depth = x1 * cp + z * sp, up = z * cp - x1 * sp;
      const R = Math.min(this.w, this.h) * 0.36;
      return { X: this.w / 2 + R * y1, Y: this.h / 2 - R * up, d: depth };
    }
    setVector(v, animate = true) {
      const target = { x: v.x, y: v.y, z: v.z };
      if (!animate || !this.drawn) { this.v = target; this.draw(); this.drawn = true; return; }
      const a = { ...this.v }, la = Math.hypot(a.x, a.y, a.z), lb = Math.hypot(target.x, target.y, target.z);
      if (Math.hypot(a.x - target.x, a.y - target.y, a.z - target.z) < 1e-6) return;
      const ua = la > 1e-6 ? { x: a.x / la, y: a.y / la, z: a.z / la } : { x: 0, y: 0, z: 1 };
      const ub = lb > 1e-6 ? { x: target.x / lb, y: target.y / lb, z: target.z / lb } : ua;
      let dot = Math.max(-1, Math.min(1, ua.x * ub.x + ua.y * ub.y + ua.z * ub.z)), om = Math.acos(dot);
      let mid = null;
      if (om > Math.PI - 1e-3) { // antipodal: go via a perpendicular axis
        mid = Math.abs(ua.x) < 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
        const d = mid.x * ua.x + mid.y * ua.y + mid.z * ua.z; mid = { x: mid.x - d * ua.x, y: mid.y - d * ua.y, z: mid.z - d * ua.z };
        const l = Math.hypot(mid.x, mid.y, mid.z); mid = { x: mid.x / l, y: mid.y / l, z: mid.z / l };
      }
      const slerp = (p, q, t) => {
        const dd = Math.max(-1, Math.min(1, p.x * q.x + p.y * q.y + p.z * q.z)), o2 = Math.acos(dd);
        if (o2 < 1e-6) return { ...q };
        const s1 = Math.sin((1 - t) * o2) / Math.sin(o2), s2 = Math.sin(t * o2) / Math.sin(o2);
        return { x: p.x * s1 + q.x * s2, y: p.y * s1 + q.y * s2, z: p.z * s1 + q.z * s2 };
      };
      const t0 = performance.now(), dur = 520; this.trail = [];
      if (this.anim) cancelAnimationFrame(this.anim);
      const step = (now) => {
        let t = Math.min(1, (now - t0) / dur); const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const u = mid ? (e < 0.5 ? slerp(ua, mid, e * 2) : slerp(mid, ub, e * 2 - 1)) : slerp(ua, ub, e);
        const L = la + (lb - la) * e; this.v = { x: u.x * L, y: u.y * L, z: u.z * L };
        this.trail.push({ ...this.v }); if (this.trail.length > 40) this.trail.shift();
        this.draw();
        if (t < 1) this.anim = requestAnimationFrame(step); else { this.anim = null; this.v = target; this.draw(); }
      };
      this.anim = requestAnimationFrame(step);
    }
    draw() {
      const g = this.ctx, w = this.w, h = this.h; if (!w) return;
      const css = getComputedStyle(document.documentElement);
      const v_ = (k, d) => css.getPropertyValue(k).trim() || d;
      const acc = v_('--accent', '#78b8a8'), acc2 = v_('--accent2', '#a99be0'), fg = v_('--muted', '#8a93a6');
      const L = v_('--bloch-rgb', '150,175,220'), A2 = v_('--accent2-rgb', '169,155,224'), glow = +v_('--bloch-glow', '10');
      g.clearRect(0, 0, w, h);
      const c = this.proj(0, 0, 0), R = Math.min(w, h) * 0.36;
      const grd = g.createRadialGradient(c.X - R * 0.35, c.Y - R * 0.4, R * 0.1, c.X, c.Y, R);
      grd.addColorStop(0, `rgba(${L},0.16)`); grd.addColorStop(1, `rgba(${L},0.03)`);
      g.fillStyle = grd; g.beginPath(); g.arc(c.X, c.Y, R, 0, 7); g.fill();
      g.strokeStyle = `rgba(${L},0.38)`; g.lineWidth = 1; g.stroke();
      const ring = (fn) => {
        for (let i = 0; i < 72; i++) {
          const a = (i / 72) * 2 * Math.PI, b = ((i + 1) / 72) * 2 * Math.PI;
          const p1 = this.proj(...fn(a)), p2 = this.proj(...fn(b));
          g.strokeStyle = p1.d >= 0 ? `rgba(${L},0.5)` : `rgba(${L},0.14)`;
          g.beginPath(); g.moveTo(p1.X, p1.Y); g.lineTo(p2.X, p2.Y); g.stroke();
        }
      };
      ring((a) => [Math.cos(a), Math.sin(a), 0]); ring((a) => [Math.cos(a), 0, Math.sin(a)]); ring((a) => [0, Math.cos(a), Math.sin(a)]);
      const axes = [[[0, 0, 1], '|0⟩'], [[0, 0, -1], '|1⟩'], [[1, 0, 0], '|+⟩'], [[-1, 0, 0], '|−⟩'], [[0, 1, 0], '|+i⟩'], [[0, -1, 0], '|−i⟩']];
      g.font = '600 11px "JetBrains Mono", ui-monospace, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const [v, lab] of axes) {
        const p1 = this.proj(...v), p0 = this.proj(0, 0, 0);
        g.strokeStyle = `rgba(${L},0.25)`; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(p0.X, p0.Y); g.lineTo(p1.X, p1.Y); g.stroke(); g.setLineDash([]);
        const pl = this.proj(v[0] * 1.24, v[1] * 1.24, v[2] * 1.24);
        g.globalAlpha = p1.d >= -0.05 ? 1 : 0.45; g.fillStyle = fg; g.fillText(lab, pl.X, pl.Y); g.globalAlpha = 1;
      }
      // trail
      this.trail.forEach((t, i) => { const q = this.proj(t.x, t.y, t.z); g.fillStyle = `rgba(${A2},${(i / this.trail.length) * 0.55})`; g.beginPath(); g.arc(q.X, q.Y, 2, 0, 7); g.fill(); });
      const v = this.v, tip = this.proj(v.x, v.y, v.z), len = Math.hypot(v.x, v.y, v.z);
      // projection onto equator
      const foot = this.proj(v.x, v.y, 0);
      g.strokeStyle = `rgba(${A2},0.5)`; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(tip.X, tip.Y); g.lineTo(foot.X, foot.Y); g.lineTo(c.X, c.Y); g.stroke(); g.setLineDash([]);
      if (len > 0.02) {
        g.shadowColor = acc; g.shadowBlur = glow; g.strokeStyle = acc; g.lineWidth = 3; g.lineCap = 'round';
        g.beginPath(); g.moveTo(c.X, c.Y); g.lineTo(tip.X, tip.Y); g.stroke();
        g.shadowBlur = 0; g.fillStyle = acc; g.beginPath(); g.arc(tip.X, tip.Y, 5, 0, 7); g.fill();
      } else { g.fillStyle = acc2; g.beginPath(); g.arc(c.X, c.Y, 4, 0, 7); g.fill(); }
      g.lineWidth = 1;
    }
  }

  // ---------- complex matrix heat-map ----------
  function matrixHTML(rows, opts = {}) {
    const N = rows.length, big = N > 4;
    const lab = opts.labels || [];
    let h = `<table class="cmat${big ? ' big' : ''}">`;
    if (lab.length) h += '<tr><th></th>' + lab.map((l) => `<th>${esc(l)}</th>`).join('') + '</tr>';
    rows.forEach((r, i) => {
      h += '<tr>' + (lab.length ? `<th>${esc(lab[i])}</th>` : '');
      r.forEach((z) => {
        const m = QF.C.abs(z), col = QF.phaseColor(QF.C.arg(z));
        const t = QF.fmtC(z, 3);
        h += `<td title="${t}  |z|=${QF.fmtNum(m)}  φ=${QF.fmtNum(QF.C.arg(z) * 180 / Math.PI, 1)}°">` +
          (m > 1e-6 ? `<span class="dot" style="--s:${Math.sqrt(m)};background:${col}"></span>` : '') +
          (big ? '' : `<span class="num">${t}</span>`) + '</td>';
      });
      h += '</tr>';
    });
    return h + '</table>';
  }
  function unitaryRows(cols) { // cols from QF.unitaryOf -> row-major complex
    const N = cols.length; return [...Array(N)].map((_, i) => cols.map((c) => [c.re[i], c.im[i]]));
  }

  Object.assign(QF, { circuitSVG, Bloch, BLOCH_VIEW: VIEW, matrixHTML, unitaryRows, esc, opLabel });
})(window.QF);
