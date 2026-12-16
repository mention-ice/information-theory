/* Lecture 6 widget: testing two coins (Sections 6.3 and 6.4).
   H0: the tosses are Bern(p0); H1: they are Bern(p1). With k ones among n tosses, a
   likelihood ratio test compares k with a threshold k0. The widget shows the two binomial
   distributions of k, the false alarm probability alpha (mass of H0 on the side "decide
   H1") and the missed detection probability beta (mass of H1 on the side "decide H0"),
   and the pairs (alpha, beta) of all the likelihood ratio tests of this n, on log scales:
   by the Neyman-Pearson lemma, no test lies below them.
   Usage in the class notes:  %web: l6-test
   Optional arguments: p0=0.5 p1=0.25 n=20
   Draws into every [data-widget="l6-test"] element. No libraries. */
(function () {
  "use strict";
  var NAME = "l6-test";
  var NMAX = 100, FLOOR = -12;                // longest test; smallest log10 shown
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
  var LNFACT = [0];
  function lnFact(m) {
    while (LNFACT.length <= m) LNFACT.push(LNFACT[LNFACT.length - 1] + Math.log(LNFACT.length));
    return LNFACT[m];
  }
  function lnBin(n, k, p) { return lnFact(n) - lnFact(k) - lnFact(n - k) + k * Math.log(p) + (n - k) * Math.log1p(-p); }
  function logAdd(a, b) {
    if (a === -Infinity) return b;
    if (b === -Infinity) return a;
    var m = Math.max(a, b);
    return m + Math.log(Math.exp(a - m) + Math.exp(b - m));
  }

  function mount(root) {
    if (root.getAttribute("data-ready")) return;
    root.setAttribute("data-ready", "1");
    var args = parseArgs(root);
    function clampP(v, dflt) { v = parseFloat(v); return (v >= 0.05 && v <= 0.95) ? Math.round(v * 20) / 20 : dflt; }
    var n0 = parseInt(args.n, 10);
    var state = { p0: clampP(args.p0, 0.5), p1: clampP(args.p1, 0.25), n: (n0 >= 5 && n0 <= NMAX) ? n0 : 20, k0: 0 };
    if (state.p0 === state.p1) state.p1 = state.p0 > 0.5 ? state.p0 - 0.25 : state.p0 + 0.25;
    root.classList.add("l6w", "l6w-test");
    root.textContent = "";

    var model;                                // everything that depends on (p0, p1, n)
    function compute() {
      var n = state.n, p0 = state.p0, p1 = state.p1, k;
      var up = p0 > p1;                       // more ones speak for H0
      var a = Math.log2(p0 / p1), b = Math.log2((1 - p0) / (1 - p1));
      var l0 = [], l1 = [];
      for (k = 0; k <= n; k++) { l0.push(lnBin(n, k, p0)); l1.push(lnBin(n, k, p1)); }
      // lower[k] = log P(K < k), upper[k] = log P(K >= k), k = 0..n+1
      function cums(l) {
        var lower = [-Infinity], upper = [], acc = -Infinity, j;
        for (j = 0; j <= n; j++) { acc = logAdd(acc, l[j]); lower.push(acc); }
        acc = -Infinity; upper[n + 1] = -Infinity;
        for (j = n; j >= 0; j--) { acc = logAdd(acc, l[j]); upper[j] = acc; }
        return { lower: lower, upper: upper };
      }
      var c0 = cums(l0), c1 = cums(l1), pts = [];
      for (k = 0; k <= n + 1; k++) {
        pts.push(up ? { la: c0.lower[k] / Math.LN10, lb: c1.upper[k] / Math.LN10 }
                    : { la: c0.upper[k] / Math.LN10, lb: c1.lower[k] / Math.LN10 });
      }
      // maximum likelihood: decide H0 where the log-likelihood ratio k a + (n - k) b is positive
      var ml = up ? n + 1 : 0;
      for (k = 0; k <= n; k++) {
        var pos = k * a + (n - k) * b > 0;
        if (up && pos) { ml = k; break; }
        if (!up && !pos) { ml = k; break; }
        if (!up) ml = k + 1;
      }
      model = { up: up, a: a, b: b, l0: l0, l1: l1, pts: pts, ml: ml };
    }

    var controls = el("div", "l6w-controls");
    var p0S = slider("p₀", 0.05, 0.95, 0.05, state.p0, function (v) { setP("p0", v); }, function (v) { return v.toFixed(2); });
    p0S.input.setAttribute("aria-label", "Probability of a one under the hypothesis H0");
    var p1S = slider("p₁", 0.05, 0.95, 0.05, state.p1, function (v) { setP("p1", v); }, function (v) { return v.toFixed(2); });
    p1S.input.setAttribute("aria-label", "Probability of a one under the hypothesis H1");
    var nS = slider("n", 5, NMAX, 1, state.n, function (v) { state.n = v; compute(); state.k0 = model.ml; syncK(); draw(); },
      function (v) { return String(v); });
    nS.input.setAttribute("aria-label", "Number n of tosses");
    controls.appendChild(p0S); controls.appendChild(p1S); controls.appendChild(nS);
    root.appendChild(controls);
    var controls2 = el("div", "l6w-controls");
    var kS = slider("k₀", 0, state.n + 1, 1, 0, function (v) { state.k0 = v; draw(); }, function (v) { return String(v); });
    kS.input.setAttribute("aria-label", "Threshold k0 on the number of ones");
    kS.classList.add("l6w-test-k");
    controls2.appendChild(kS);
    var bML = el("button", "l6w-btn", "maximum likelihood");
    bML.type = "button";
    bML.addEventListener("click", function () { state.k0 = model.ml; syncK(); draw(); });
    controls2.appendChild(bML);
    root.appendChild(controls2);

    function syncK() {
      kS.input.max = state.n + 1;
      kS.input.value = state.k0;
      kS.output.textContent = String(state.k0);
    }
    function setP(which, v) {
      v = Math.round(v * 20) / 20;
      state[which] = v;
      if (state.p0 === state.p1) {              // the hypotheses must differ: move the other one
        var other = which === "p0" ? "p1" : "p0", w = v + (v >= 0.5 ? -0.05 : 0.05);
        state[other] = Math.round(w * 20) / 20;
        var os = other === "p0" ? p0S : p1S;
        os.input.value = state[other]; os.output.textContent = state[other].toFixed(2);
      }
      compute(); state.k0 = model.ml; syncK(); draw();
    }

    var box1 = el("div", "l6w-figure");
    var s1 = svg("svg", { role: "img", "aria-label": "Distributions of the number of ones under both hypotheses, with the threshold and the two error probabilities" });
    box1.appendChild(s1);
    root.appendChild(box1);
    var legend1 = el("ul", "l6w-legend");
    legendItem(legend1, "rect", "l6w-bar s-a l6w-soft", "number of ones under H₀");
    legendItem(legend1, "rect", "l6w-bar s-a", "false alarm α");
    legendItem(legend1, "rect", "l6w-bar s-b l6w-soft", "under H₁");
    legendItem(legend1, "rect", "l6w-bar s-b", "missed detection β");
    root.appendChild(legend1);

    var box2 = el("div", "l6w-figure l6w-test-fig2");
    var s2 = svg("svg", { role: "img", "aria-label": "The two error probabilities of all likelihood ratio tests, on logarithmic scales" });
    box2.appendChild(s2);
    root.appendChild(box2);
    var legend2 = el("ul", "l6w-legend");
    legendItem(legend2, "dot", "s-limit l6w-dot", "likelihood ratio tests, one for each threshold k₀");
    legendItem(legend2, "dot", "s-c", "this test");
    legendItem(legend2, "rect", "l6w-zone", "no test here (Neyman–Pearson)");
    root.appendChild(legend2);

    var readout = el("p", "l6w-readout");
    readout.setAttribute("aria-live", "polite");
    root.appendChild(readout);

    function draw() {
      var n = state.n, k0 = state.k0, up = model.up, k, g;
      var wBox = Math.round(box1.clientWidth) || 560;
      var W = Math.max(300, Math.min(600, wBox));

      // ---- the two distributions
      var H1 = W < 420 ? 200 : 220, L = 44, R = 12, T = 22, B = 32;
      var pm = 0;
      for (k = 0; k <= n; k++) pm = Math.max(pm, Math.exp(model.l0[k]), Math.exp(model.l1[k]));
      var stepY = pm > 0.5 ? 0.2 : pm > 0.25 ? 0.1 : pm > 0.1 ? 0.05 : 0.02, ymax = Math.ceil(pm / stepY - 1e-9) * stepY;
      var cw = (W - L - R) / (n + 1);
      function X1(kk) { return L + kk * cw; }   // left edge of the cell of k
      function Y1(v) { return T + (1 - v / ymax) * (H1 - T - B); }
      s1.setAttribute("viewBox", "0 0 " + W + " " + H1);
      while (s1.firstChild) s1.removeChild(s1.firstChild);
      for (g = 0; g <= ymax + 1e-9; g += stepY) {
        s1.appendChild(svg("line", { x1: L, y1: Y1(g).toFixed(1), x2: W - R, y2: Y1(g).toFixed(1), "class": g === 0 ? "l6w-axis" : "l6w-grid" }));
        s1.appendChild(svg("text", { x: L - 6, y: (Y1(g) + 4).toFixed(1), "class": "l6w-tick", "text-anchor": "end" }, g.toFixed(2)));
      }
      var half = Math.max(1, cw * 0.42);
      for (k = 0; k <= n; k++) {
        var h0side = up ? k >= k0 : k < k0;    // this k leads to the decision H0
        var v0 = Math.exp(model.l0[k]), v1 = Math.exp(model.l1[k]);
        s1.appendChild(svg("rect", { x: (X1(k) + cw / 2 - half).toFixed(2), y: Y1(v0).toFixed(1), width: half.toFixed(2),
          height: Math.max(0, Y1(0) - Y1(v0)).toFixed(1), "class": "l6w-bar s-a" + (h0side ? " l6w-soft" : "") }));
        s1.appendChild(svg("rect", { x: (X1(k) + cw / 2).toFixed(2), y: Y1(v1).toFixed(1), width: half.toFixed(2),
          height: Math.max(0, Y1(0) - Y1(v1)).toFixed(1), "class": "l6w-bar s-b" + (h0side ? "" : " l6w-soft") }));
      }
      var stepK = n <= 12 ? 1 : n <= 25 ? 5 : n <= 60 ? 10 : 20;
      for (k = 0; k <= n; k += stepK) {
        s1.appendChild(svg("text", { x: (X1(k) + cw / 2).toFixed(1), y: H1 - B + 15, "class": "l6w-tick", "text-anchor": "middle" }, String(k)));
      }
      s1.appendChild(svg("text", { x: ((L + W - R) / 2).toFixed(1), y: H1 - 2, "class": "l6w-lbl", "text-anchor": "middle" }, "number of ones k among n = " + n));
      var xt = X1(k0);
      s1.appendChild(svg("line", { x1: xt.toFixed(1), y1: T - 6, x2: xt.toFixed(1), y2: H1 - B, "class": "l6w-line s-limit s-dash" }));
      var leftTxt = up ? "decide H₁" : "decide H₀", rightTxt = up ? "decide H₀" : "decide H₁";
      if (xt - L > 70) s1.appendChild(svg("text", { x: (xt - 6).toFixed(1), y: T - 8, "class": "l6w-lbl", "text-anchor": "end" }, "← " + leftTxt));
      if (W - R - xt > 70) s1.appendChild(svg("text", { x: (xt + 6).toFixed(1), y: T - 8, "class": "l6w-lbl", "text-anchor": "start" }, rightTxt + " →"));

      // ---- all likelihood ratio tests in the plane (alpha, beta), log scales
      // the axes go down to about the square of the errors of the maximum-likelihood test, so that
      // the tests of interest are in the middle; tests beyond that are drawn on the border
      var pts = model.pts, mlp = pts[model.ml];
      var lo = Math.max(FLOOR, Math.min(-2, Math.floor(2.2 * Math.min(mlp.la, mlp.lb))));
      var S = Math.min(W, 420), L2 = 56, R2 = 14, T2 = 12, B2 = 38, H2 = Math.round(S * 0.72);
      var stepD = -lo <= 4 ? 1 : -lo <= 8 ? 2 : 3;
      function cl(v) { return Math.max(lo, v); }
      function X2(l) { return L2 + (1 - cl(l) / lo) * (W - L2 - R2); }   // 10^lo at the left, 1 at the right
      function Y2(l) { return T2 + (cl(l) / lo) * (H2 - T2 - B2); }      // 1 at the top
      s2.setAttribute("viewBox", "0 0 " + W + " " + H2);
      while (s2.firstChild) s2.removeChild(s2.firstChild);
      // region below the tests
      var zone = "M" + X2(lo).toFixed(1) + " " + Y2(lo).toFixed(1);
      var order = pts.slice().sort(function (u, v) { return u.la - v.la; });
      order.forEach(function (q) { zone += " L" + X2(q.la).toFixed(1) + " " + Y2(q.lb).toFixed(1); });
      zone += " L" + X2(0).toFixed(1) + " " + Y2(lo).toFixed(1) + " Z";
      s2.appendChild(svg("path", { d: zone, "class": "l6w-zone" }));
      for (g = 0; g >= lo; g -= stepD) {
        s2.appendChild(svg("line", { x1: L2, y1: Y2(g).toFixed(1), x2: W - R2, y2: Y2(g).toFixed(1), "class": "l6w-grid" }));
        s2.appendChild(svg("text", { x: L2 - 6, y: (Y2(g) + 4).toFixed(1), "class": "l6w-tick", "text-anchor": "end" }, g === 0 ? "1" : "10" + sup(g)));
        s2.appendChild(svg("line", { x1: X2(g).toFixed(1), y1: T2, x2: X2(g).toFixed(1), y2: H2 - B2, "class": "l6w-grid" }));
        s2.appendChild(svg("text", { x: X2(g).toFixed(1), y: H2 - B2 + 16, "class": "l6w-tick", "text-anchor": "middle" }, g === 0 ? "1" : "10" + sup(g)));
      }
      s2.appendChild(svg("line", { x1: L2, y1: H2 - B2, x2: W - R2, y2: H2 - B2, "class": "l6w-axis" }));
      s2.appendChild(svg("line", { x1: L2, y1: T2, x2: L2, y2: H2 - B2, "class": "l6w-axis" }));
      s2.appendChild(svg("text", { x: ((L2 + W - R2) / 2).toFixed(1), y: H2 - 3, "class": "l6w-lbl", "text-anchor": "middle" }, "false alarm probability α"));
      var ym = ((T2 + H2 - B2) / 2).toFixed(1);
      s2.appendChild(svg("text", { x: 11, y: ym, "class": "l6w-lbl l6w-ylbl", "text-anchor": "middle", transform: "rotate(-90 11 " + ym + ")" }, W < 420 ? "missed detection β" : "missed detection probability β"));
      var d = "";
      order.forEach(function (q, i) { d += (i ? "L" : "M") + X2(q.la).toFixed(1) + " " + Y2(q.lb).toFixed(1); });
      s2.appendChild(svg("path", { d: d, "class": "l6w-line s-limit l6w-thin" }));
      pts.forEach(function (q) {
        if (q.la < lo || q.lb < lo) return;
        s2.appendChild(svg("circle", { cx: X2(q.la).toFixed(1), cy: Y2(q.lb).toFixed(1), r: n > 40 ? 1.8 : 2.6, "class": "l6w-mark s-limit l6w-dot" }));
      });
      var cur = pts[k0];
      s2.appendChild(svg("polyline", { points: L2 + "," + Y2(cur.lb).toFixed(1) + " " + X2(cur.la).toFixed(1) + "," + Y2(cur.lb).toFixed(1) + " " +
        X2(cur.la).toFixed(1) + "," + (H2 - B2), "class": "l6w-cursor" }));
      s2.appendChild(svg("circle", { cx: X2(cur.la).toFixed(1), cy: Y2(cur.lb).toFixed(1), r: 5.5, "class": "l6w-mark s-c" }));

      var rule;
      if ((up && k0 === 0) || (!up && k0 === n + 1)) rule = "always decide H₀";
      else if ((up && k0 === n + 1) || (!up && k0 === 0)) rule = "always decide H₁";
      else rule = "decide H₀ (ones with probability " + state.p0.toFixed(2) + ") if k " + (up ? "≥ " + k0 : "≤ " + (k0 - 1));
      var alpha = Math.pow(10, cur.la), beta = Math.pow(10, cur.lb), sum = alpha + beta;
      function sgn(v) { return (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(3); }
      var txt = "Each one is " + sgn(model.a) + " bit of evidence for H₀ and each zero " + sgn(model.b) +
        " bit. Test: " + rule + ". False alarm α = " + fmtP(cur.la) + ", missed detection β = " + fmtP(cur.lb) +
        ", α + β = " + (sum >= 0.01 ? sum.toFixed(3) : fmtP(Math.log10(sum))) + ". ";
      txt += k0 === model.ml ? "This is the maximum-likelihood test, which has the smallest α + β. "
        : "The maximum-likelihood test is k₀ = " + model.ml + ". ";
      txt += "By the Neyman–Pearson lemma, no test of these " + n + " tosses has both a smaller α and a smaller β.";
      readout.textContent = txt;
    }
    compute();
    state.k0 = model.ml;
    syncK();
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
