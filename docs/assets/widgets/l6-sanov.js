/* Lecture 6 widget: large deviations of a fair die (Sections 6.1 and 6.2).
   A fair die is thrown n times; the event is "the average of the outcomes is at least t".
   The widget shows
     - the tilted distribution Q*(x) = 2^(lambda* x) / sum_k 2^(lambda* k), with lambda* such
       that its mean is t, and the exponent D(Q*||P) = lambda* t - log2 Z(lambda*);
     - the exact probability of the event for n = 10, ..., 1000, as -(1/n) log2 P, which
       tends to D(Q*||P) (Sanov's theorem; the gap is the polynomial factor);
     - the exact distribution of the first throw given the event, which tends to Q*
       (conditional limit theorem).
   The exact values come from the distribution of the sum under Q* (where the event is not
   rare): P^n(S = s) = Q*^n(S = s) Z^n 2^(-lambda* s).
   Usage in the class notes:  %web: l6-sanov t=4
   Draws into every [data-widget="l6-sanov"] element. No libraries. */
(function () {
  "use strict";
  var NAME = "l6-sanov";
  var NS = [10, 20, 50, 100, 200, 500, 1000];
  var SVGNS = "http://www.w3.org/2000/svg";

  function parseArgs(node) {
    var out = {};
    (node.getAttribute("data-args") || "").split(/\s+/).forEach(function (kv) {
      var m = kv.match(/^([A-Za-z_][\w-]*)=(.*)$/);
      if (m) out[m[1]] = m[2];
    });
    return out;
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function svg(tag, attrs, text) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function slider(label, min, max, step, value, onInput, show) {
    var wrap = el("label", "l6w-ctl");
    wrap.appendChild(el("span", "l6w-ctl-name", label));
    var input = document.createElement("input");
    input.type = "range"; input.min = min; input.max = max; input.step = step; input.value = value;
    var out = el("output", "l6w-ctl-val", show(value));
    input.addEventListener("input", function () { out.textContent = show(+input.value); onInput(+input.value); });
    wrap.appendChild(input); wrap.appendChild(out);
    wrap.input = input; wrap.output = out;
    return wrap;
  }
  function legendItem(legend, kind, cls, text) {
    var li = el("li");
    var sw = svg("svg", { "class": "l6w-sw", viewBox: "0 0 26 10", "aria-hidden": "true" });
    if (kind === "dot") sw.appendChild(svg("circle", { cx: 13, cy: 5, r: 3.6, "class": "l6w-mark " + cls }));
    else if (kind === "rect") sw.appendChild(svg("rect", { x: 1, y: 0, width: 24, height: 10, "class": cls }));
    else sw.appendChild(svg("line", { x1: 1, y1: 5, x2: 25, y2: 5, "class": "l6w-line " + cls }));
    li.appendChild(sw);
    li.appendChild(document.createTextNode(text));
    legend.appendChild(li);
  }
  var SUP = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
  function sup(k) { return String(k).split("").map(function (c) { return SUP[c]; }).join(""); }
  function fmtP(l10) {                        // a probability given by its log10
    if (l10 === -Infinity) return "0";
    if (l10 >= -2) return Math.pow(10, l10).toFixed(3);
    var e = Math.floor(l10), m = Math.pow(10, l10 - e);
    if (m >= 9.95) { m = 1; e += 1; }
    return m.toFixed(1) + " × 10" + sup(e);
  }
  function observe(box, redraw) {             // redraw when the width of the figure changes
    var last = 0;
    if (window.ResizeObserver) {
      new ResizeObserver(function () {
        var w = Math.round(box.clientWidth);
        if (w && Math.abs(w - last) > 8) { last = w; redraw(); }
      }).observe(box);
    }
  }

  function tilt(t) {                          // lambda* >= 0 with mean t, Q* and the exponent
    function stats(l) {
      var w = [], Z = 0, m = 0;
      for (var x = 1; x <= 6; x++) { var v = Math.pow(2, l * (x - 6)); w.push(v); Z += v; m += x * v; }
      return { w: w, Z: Z, m: m / Z };
    }
    var lo = 0, hi = 60;
    for (var i = 0; i < 80; i++) { var mid = (lo + hi) / 2; if (stats(mid).m < t) lo = mid; else hi = mid; }
    var l = (lo + hi) / 2, st = stats(l);
    var log2Z = 6 * l + Math.log2(st.Z / 6);  // Z(lambda) = (1/6) sum_x 2^(lambda x)
    return { lambda: l, q: st.w.map(function (v) { return v / st.Z; }), log2Z: log2Z, D: l * t - log2Z };
  }

  function exact(t, tl) {                     // for each n of NS: log2 P(S_n >= m) and the law of X_1 given it
    var q = tl.q, lam = tl.lambda, keep = {}, need = {}, w = new Float64Array([1]), k, j, a;
    NS.forEach(function (n) { need[n] = 1; need[n - 1] = 1; });
    for (k = 1; k <= NS[NS.length - 1]; k++) { // w[j] = Q*^k(S_k = k + j), j = 0..5k
      var nw = new Float64Array(5 * k + 1);
      for (j = 0; j < w.length; j++) {
        var wj = w[j];
        if (wj < 1e-280) continue;            // also keeps denormals out of the loop
        for (a = 0; a < 6; a++) nw[j + a] += wj * q[a];
      }
      w = nw;
      if (need[k]) keep[k] = w;
    }
    var out = {};
    NS.forEach(function (n) {
      var m = Math.ceil(n * t - 1e-9), wn = keep[n], wp = keep[n - 1], s, T = 0;
      for (s = Math.max(m, n); s <= 6 * n; s++) T += wn[s - n] * Math.pow(2, -lam * (s - m));
      var cond = [];
      for (a = 1; a <= 6; a++) {
        var U = 0;
        for (s = Math.max(m - a, n - 1); s <= 6 * (n - 1); s++) U += wp[s - (n - 1)] * Math.pow(2, -lam * (s - m));
        cond.push(U / (6 * Math.pow(2, tl.log2Z) * T));
      }
      out[n] = { m: m, log2P: n * tl.log2Z - lam * m + Math.log2(T), cond: cond };
    });
    return out;
  }

  function mount(root) {
    if (root.getAttribute("data-ready")) return;
    root.setAttribute("data-ready", "1");
    var args = parseArgs(root);
    var t0 = parseFloat(args.t);
    var state = { t: (t0 >= 3.6 && t0 <= 5.9) ? Math.round(t0 * 10) / 10 : 4, ni: 3 };
    root.classList.add("l6w", "l6w-sanov");
    root.textContent = "";

    var controls = el("div", "l6w-controls");
    var tS = slider("t", 3.6, 5.9, 0.1, state.t, function (v) { state.t = Math.round(v * 10) / 10; compute(); draw(); },
      function (v) { return v.toFixed(1); });
    tS.input.setAttribute("aria-label", "Threshold t on the average of the throws");
    var nS = slider("n", 0, NS.length - 1, 1, state.ni, function (v) { state.ni = v; draw(); },
      function (v) { return String(NS[v]); });
    nS.input.setAttribute("aria-label", "Number n of throws");
    controls.appendChild(tS);
    controls.appendChild(nS);
    root.appendChild(controls);
    root.appendChild(el("p", "l6w-hint", "A fair die is thrown n times. Event: the average of the outcomes is at least t."));

    var box1 = el("div", "l6w-figure");
    var s1 = svg("svg", { role: "img", "aria-label": "Distribution of one throw: fair die, tilted distribution, and exact conditional distribution given the event" });
    box1.appendChild(s1);
    root.appendChild(box1);
    var legend1 = el("ul", "l6w-legend");
    legendItem(legend1, "rect", "l6w-bar s-ink", "fair die P");
    legendItem(legend1, "rect", "l6w-bar s-a", "tilted distribution Q*");
    legendItem(legend1, "dot", "s-b", "first throw, given the event (exact)");
    root.appendChild(legend1);

    var box2 = el("div", "l6w-figure l6w-sanov-fig2");
    var s2 = svg("svg", { role: "img", "aria-label": "Exponent of the probability of the event against the number of throws" });
    box2.appendChild(s2);
    root.appendChild(box2);
    var legend2 = el("ul", "l6w-legend");
    legendItem(legend2, "dot", "s-b", "−(1/n) log₂ of the exact probability");
    legendItem(legend2, "line", "s-limit s-dash", "its limit D(Q*‖P)");
    root.appendChild(legend2);

    var readout = el("p", "l6w-readout");
    readout.setAttribute("aria-live", "polite");
    root.appendChild(readout);

    var tl, ex;
    function compute() { tl = tilt(state.t); ex = exact(state.t, tl); }

    function draw() {
      var n = NS[state.ni], cur = ex[n], x, g;
      var wBox = Math.round(box1.clientWidth) || 560;
      var W = Math.max(300, Math.min(600, wBox));

      // ---- distribution of one throw
      var H1 = W < 420 ? 190 : 210, L = 44, R = 12, T = 10, B = 30;
      var top = Math.max.apply(null, tl.q.concat(cur.cond).concat([1 / 6]));
      var stepY = top > 0.6 ? 0.2 : 0.1, ymax = Math.ceil(top / stepY - 1e-9) * stepY;
      function Y1(v) { return T + (1 - v / ymax) * (H1 - T - B); }
      s1.setAttribute("viewBox", "0 0 " + W + " " + H1);
      while (s1.firstChild) s1.removeChild(s1.firstChild);
      for (g = 0; g <= ymax + 1e-9; g += stepY) {
        s1.appendChild(svg("line", { x1: L, y1: Y1(g).toFixed(1), x2: W - R, y2: Y1(g).toFixed(1), "class": g === 0 ? "l6w-axis" : "l6w-grid" }));
        s1.appendChild(svg("text", { x: L - 6, y: (Y1(g) + 4).toFixed(1), "class": "l6w-tick", "text-anchor": "end" }, g.toFixed(1)));
      }
      var gw = (W - L - R) / 6, bw = Math.min(26, gw * 0.3);
      for (x = 1; x <= 6; x++) {
        var cx = L + (x - 0.5) * gw;
        s1.appendChild(svg("rect", { x: (cx - bw - 1).toFixed(1), y: Y1(1 / 6).toFixed(1), width: bw.toFixed(1),
          height: (Y1(0) - Y1(1 / 6)).toFixed(1), "class": "l6w-bar s-ink" }));
        s1.appendChild(svg("rect", { x: (cx + 1).toFixed(1), y: Y1(tl.q[x - 1]).toFixed(1), width: bw.toFixed(1),
          height: Math.max(0, Y1(0) - Y1(tl.q[x - 1])).toFixed(1), "class": "l6w-bar s-a" }));
        s1.appendChild(svg("circle", { cx: (cx + 1 + bw / 2).toFixed(1), cy: Y1(cur.cond[x - 1]).toFixed(1), r: 4.2, "class": "l6w-mark s-b" }));
        s1.appendChild(svg("text", { x: cx.toFixed(1), y: H1 - B + 15, "class": "l6w-tick", "text-anchor": "middle" }, String(x)));
      }
      s1.appendChild(svg("text", { x: ((L + W - R) / 2).toFixed(1), y: H1 - 2, "class": "l6w-lbl", "text-anchor": "middle" }, "outcome of one throw"));

      // ---- exponent against n
      var H2 = W < 420 ? 190 : 210, L2 = 52, B2 = 34;
      var vals = NS.map(function (k) { return -ex[k].log2P / k; });
      var vmax = Math.max.apply(null, vals), stepV = vmax > 1.2 ? 0.5 : vmax > 0.5 ? 0.2 : vmax > 0.25 ? 0.1 : 0.05;
      var ymax2 = Math.ceil(vmax / stepV - 1e-9) * stepV;
      function X2(k) { return L2 + (Math.log10(k) - 1) / 2 * (W - L2 - R - 10); }
      function Y2(v) { return T + (1 - v / ymax2) * (H2 - T - B2); }
      s2.setAttribute("viewBox", "0 0 " + W + " " + H2);
      while (s2.firstChild) s2.removeChild(s2.firstChild);
      for (g = 0; g <= ymax2 + 1e-9; g += stepV) {
        s2.appendChild(svg("line", { x1: L2, y1: Y2(g).toFixed(1), x2: W - R, y2: Y2(g).toFixed(1), "class": g === 0 ? "l6w-axis" : "l6w-grid" }));
        s2.appendChild(svg("text", { x: L2 - 6, y: (Y2(g) + 4).toFixed(1), "class": "l6w-tick", "text-anchor": "end" }, g.toFixed(stepV < 0.1 ? 2 : 1)));
      }
      NS.forEach(function (k) {
        s2.appendChild(svg("line", { x1: X2(k).toFixed(1), y1: H2 - B2, x2: X2(k).toFixed(1), y2: H2 - B2 + 4, "class": "l6w-axis" }));
        s2.appendChild(svg("text", { x: X2(k).toFixed(1), y: H2 - B2 + 16, "class": "l6w-tick", "text-anchor": "middle" }, String(k)));
      });
      s2.appendChild(svg("text", { x: ((L2 + W - R) / 2).toFixed(1), y: H2 - 2, "class": "l6w-lbl", "text-anchor": "middle" }, "number of throws n"));
      var ym = ((T + H2 - B2) / 2).toFixed(1);
      s2.appendChild(svg("text", { x: 11, y: ym, "class": "l6w-lbl l6w-ylbl", "text-anchor": "middle", transform: "rotate(-90 11 " + ym + ")" }, "bits per throw"));
      s2.appendChild(svg("line", { x1: L2, y1: Y2(tl.D).toFixed(1), x2: W - R, y2: Y2(tl.D).toFixed(1), "class": "l6w-line s-limit s-dash" }));
      // the label goes under the line, away from the points; above it on the left when the line is near the axis
      var under = Y2(tl.D) + 16 < H2 - B2 - 2;
      s2.appendChild(svg("text", { x: under ? W - R - 4 : L2 + 8, y: (Y2(tl.D) + (under ? 14 : -6)).toFixed(1), "class": "l6w-lbl",
        "text-anchor": under ? "end" : "start" }, "D(Q*‖P) = " + tl.D.toFixed(4)));
      var d = "";
      NS.forEach(function (k, i) { d += (i ? "L" : "M") + X2(k).toFixed(1) + " " + Y2(vals[i]).toFixed(1); });
      s2.appendChild(svg("path", { d: d, "class": "l6w-line s-b l6w-thin" }));
      NS.forEach(function (k, i) {
        s2.appendChild(svg("circle", { cx: X2(k).toFixed(1), cy: Y2(vals[i]).toFixed(1), r: i === state.ni ? 5.5 : 3, "class": "l6w-mark s-b" + (i === state.ni ? "" : " l6w-dot") }));
      });
      var vc = vals[state.ni], lx = X2(n) + 9, anchor = "start";
      if (state.ni >= NS.length - 2) { lx = X2(n) - 9; anchor = "end"; }
      s2.appendChild(svg("text", { x: lx.toFixed(1), y: (Y2(vc) - 9).toFixed(1), "class": "l6w-lbl", "text-anchor": anchor }, vc.toFixed(4)));

      var l10 = cur.log2P * Math.LOG10E * Math.LN2;
      readout.textContent = "To have a mean of " + state.t.toFixed(1) + ", the die must be tilted with λ* = " + tl.lambda.toFixed(4) +
        ": D(Q*‖P) = " + tl.D.toFixed(4) + " bit. For n = " + n + ", the average is at least " + state.t.toFixed(1) +
        " (a sum of at least " + cur.m + ") with probability " + fmtP(l10) + " = 2^(−" + (-cur.log2P).toFixed(2) + "), that is " +
        vc.toFixed(4) + " bit per throw: the exponent of Sanov's theorem, plus a polynomial factor that fades as n grows. " +
        "Given the event, the first throw is a six with probability " + cur.cond[5].toFixed(3) + " (Q* gives " + tl.q[5].toFixed(3) +
        ") and a one with probability " + cur.cond[0].toFixed(3) + " (Q* gives " + tl.q[0].toFixed(3) + "), instead of 0.167.";
    }
    compute();
    observe(box1, draw);
    draw();
  }

  function init() {
    var nodes = document.querySelectorAll('[data-widget="' + NAME + '"]');
    for (var i = 0; i < nodes.length; i++) mount(nodes[i]);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
