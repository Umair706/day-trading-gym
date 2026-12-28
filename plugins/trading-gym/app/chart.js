/* Draws candle charts and the result line as SVG. */
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const node = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] !== undefined) e.setAttribute(k, attrs[k]);
    if (parent) parent.append(e);
    return e;
  };
  const label = (parent, x, y, text, cls, anchor) => {
    const t = node("text", { x, y, class: cls, "text-anchor": anchor }, parent);
    t.textContent = text;
    return t;
  };

  /** Prices to show: every visible candle and line, with a little space around them. */
  function fit(bars, prices, room = 0.08) {
    const all = [...bars.flatMap(b => [b[1], b[2]]), ...prices];
    const lo = Math.min(...all), hi = Math.max(...all), pad = (hi - lo || 1) * room;
    return [lo - pad, hi + pad];
  }

  /** options: bars, slots (room for this many candles), scale [low, high], range {high, low},
      lines [{id, price, text, kind, drag}], onDrag(id, price, done), times, height, mark (bar index) */
  function candles(box, o) {
    const W = box.clientWidth || 340, H = o.height || 300;
    const right = o.times === false ? 8 : 52, bottom = o.times === false ? 6 : 22;
    const slots = Math.max(o.slots || o.bars.length, 8), step = (W - right - 6) / slots;
    const [lo, hi] = o.scale || fit(o.bars, [...(o.lines || []).map(l => l.price)]);
    const y = p => 6 + (hi - p) / (hi - lo) * (H - bottom - 12), x = i => 6 + step * (i + 0.5);
    const priceAt = py => hi - (py - 6) / (H - bottom - 12) * (hi - lo);
    box.textContent = "";
    const last = o.bars[o.bars.length - 1];
    const svg = node("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img",
      "aria-label": o.label || `Candle chart, ${o.bars.length} candles. Last price ${last[3].toFixed(2)}.` }, box);

    if (o.times !== false) {
      const raw = (hi - lo) / 4, mag = 10 ** Math.floor(Math.log10(raw));
      const tick = [1, 2, 5, 10].map(m => m * mag).find(t => t >= raw);
      for (let p = Math.ceil(lo / tick) * tick; p < hi; p += tick) {
        node("line", { x1: 0, x2: W - right, y1: y(p), y2: y(p), class: "grid" }, svg);
        label(svg, W - right + 6, y(p) + 4, p.toLocaleString("en-US", { maximumFractionDigits: 1 }), "axis");
      }
      const gap = Math.ceil(44 / step / 6) * 6; // labels on whole half hours
      for (let i = 0; i < slots && i < 78; i += gap) label(svg, Math.max(x(i) - step / 2, 2), H - 5, Gym.clock(i - 1), "axis");
    }
    if (o.range) {
      const end = o.bars.length < 3 ? x(o.bars.length) : W - right;
      node("rect", { x: 0, width: end, y: y(o.range.high), height: Math.max(y(o.range.low) - y(o.range.high), 1), class: "range" }, svg);
    }
    const wide = Math.max(Math.min(step - 2, 14), 1.5);
    const mark = (b, i) => {
      const cls = b[3] >= b[0] ? "up" : "down", top = y(Math.max(b[0], b[3]));
      node("line", { x1: x(i), x2: x(i), y1: y(b[1]), y2: y(b[2]), class: `wick ${cls}` }, svg);
      node("rect", { x: x(i) - wide / 2, width: wide, y: top, height: Math.max(y(Math.min(b[0], b[3])) - top, 1.5), rx: Math.min(wide / 4, 1.5), class: cls }, svg);
    };
    o.bars.forEach(mark);
    if (o.mark !== undefined) {
      node("line", { x1: x(o.mark) + step / 2, x2: x(o.mark) + step / 2, y1: 4, y2: H - bottom, class: "moment" }, svg);
      label(svg, x(o.mark) + step / 2 + 4, 14, "you decided here", "axis");
    }

    const levels = (o.lines || []).map(l => y(l.price));
    if (o.range) { // put the name wherever it's furthest from the lines
      const top = y(o.range.high), low = y(o.range.low);
      const spots = [top - 6, low + 15, ...(low - top > 40 ? [top + 15, low - 6] : [])].filter(at => at > 14 && at < H - bottom - 2);
      const free = at => Math.min(99, ...levels.map(l => Math.abs(l - at + 4)));
      const best = spots.sort((a, b) => Math.min(free(b), 24) - Math.min(free(a), 24))[0];
      if (best !== undefined) label(svg, W - right - 6, best, "opening range", "range-name", "end");
    }
    // Keep the tags apart when two lines are close together.
    const tags = {};
    levels.map((at, i) => [at, i]).sort((a, b) => a[0] - b[0]).reduce((above, [at, i]) => (tags[i] = Math.max(at, above + 22) - at) + at, -99);

    for (const [index, line] of (o.lines || []).entries()) {
      const g = node("g", { class: `line ${line.kind}` }, svg);
      const rule = node("line", { x1: 0, x2: W - right, class: "rule" }, g);
      const tag = node("rect", { height: 20, rx: 4, class: "tag" }, g), text = label(g, W - right - 11, 0, "", "tag-text", "end");
      const place = l => {
        const at = y(l.price);
        rule.setAttribute("y1", at); rule.setAttribute("y2", at);
        tag.setAttribute("y", at - 10 + tags[index]); text.setAttribute("y", at + 4 + tags[index]);
        text.textContent = (line.drag ? "↕ " : "") + l.text;
        const wide = text.getComputedTextLength() + 14;
        tag.setAttribute("width", wide); tag.setAttribute("x", W - right - 4 - wide);
        if (line.drag) hit.setAttribute("y", at - 22);
      };
      let hit;
      if (line.drag) {
        hit = node("rect", { x: 0, width: W, height: 44, class: "hit" }, g);
        hit.addEventListener("touchstart", e => e.preventDefault(), { passive: false }); // or iPhones may scroll instead of drag
        hit.addEventListener("pointerdown", e => {
          e.preventDefault();
          hit.setPointerCapture(e.pointerId);
          const top = svg.getBoundingClientRect().top;
          const move = (ev, done) => {
            const p = Gym.round(Math.min(hi, Math.max(lo, priceAt(ev.clientY - top))), 1);
            const next = o.onDrag(line.id, p, done);
            if (next && !done) place(next);
          };
          const onMove = ev => move(ev, false);
          const end = ev => {
            hit.removeEventListener("pointermove", onMove);
            hit.removeEventListener("pointerup", end); hit.removeEventListener("pointercancel", end);
            if (ev.type === "pointerup") move(ev, true);
          };
          hit.addEventListener("pointermove", onMove);
          hit.addEventListener("pointerup", end); hit.addEventListener("pointercancel", end);
        });
      }
      place(line);
    }
  }

  /** Running total in R. series: [{name, cls, values}] with one value per trade. */
  function totals(box, series, height = 220) {
    const W = box.clientWidth || 340, H = height, right = 92, n = series[0].values.length;
    const sums = series.map(s => { let t = 0; return [0, ...s.values.map(v => (t += v))]; });
    const lo = Math.min(...sums.flat()), hi = Math.max(...sums.flat()), span = hi - lo || 1;
    const y = v => 12 + (hi - v) / span * (H - 34), x = i => 4 + i / n * (W - right);
    box.textContent = "";
    const svg = node("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img",
      "aria-label": series.map((s, k) => `${s.name}: ${sums[k][n].toFixed(1)}R after ${n} trades`).join(". ") }, box);
    node("line", { x1: 0, x2: W - right + 4, y1: y(0), y2: y(0), class: "zero" }, svg);
    const ends = sums.map(s => y(s[n]));
    if (ends.length > 1 && Math.abs(ends[0] - ends[1]) < 28) { const m = (ends[0] + ends[1]) / 2, up = ends[0] <= ends[1] ? 1 : -1; ends[0] = m - 14 * up; ends[1] = m + 14 * up; }
    series.forEach((s, k) => {
      node("polyline", { points: sums[k].map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" "), class: `total ${s.cls}` }, svg);
      const at = Math.min(Math.max(ends[k], 10), H - 32);
      label(svg, W - right + 10, at, s.name, "total-name");
      label(svg, W - right + 10, at + 13, `${sums[k][n] >= 0 ? "+" : "−"}${Math.abs(sums[k][n]).toFixed(1)}R`, "axis");
    });
    label(svg, 4, H - 4, "first trade", "axis"); label(svg, W - right, H - 4, `trade ${n}`, "axis", "end");
    const cross = node("line", { y1: 8, y2: H - 20, class: "moment", visibility: "hidden" }, svg);
    const tip = document.createElement("div");
    tip.className = "tip"; tip.hidden = true; box.append(tip);
    svg.addEventListener("pointermove", e => {
      const i = Math.round((e.clientX - svg.getBoundingClientRect().left - 4) / (W - right) * n);
      if (i < 0 || i > n) return;
      cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.setAttribute("visibility", "visible");
      tip.hidden = false;
      tip.textContent = `Trade ${i}: ` + series.map((s, k) => `${s.name.toLowerCase()} ${sums[k][i].toFixed(1)}R`).join(", ");
      tip.style.left = Math.min(x(i) + 8, W - tip.offsetWidth - 4) + "px";
    });
    svg.addEventListener("pointerleave", () => { cross.setAttribute("visibility", "hidden"); tip.hidden = true; });
  }

  window.Chart = { candles, totals, fit };
})();
