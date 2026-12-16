/* Lecture 6 widget: the trade-off between the two error exponents (Sections 6.5 and 6.6).
   H0: Bern(p0) against H1: Bern(p1). For lambda in [0, 1], the distribution
   P_lambda ∝ P0^(1-lambda) P1^lambda is Bern(theta), and the likelihood ratio test that
   decides H0 on the side of P0 of theta has the exponents
     r_alpha = D(P_lambda || P0),   r_beta = D(P_lambda || P1).
   The curve of these pairs is the boundary of the possible exponents: it starts at Stein's
   exponent D(P0||P1) (lambda = 0) and crosses the diagonal at the Chernoff information.
   A second line shows where P1, P_lambda and P0 sit in [0, 1], and the readout compares
   with the exact error probabilities of the same test for a finite n.
   Usage in the class notes:  %web: l6-exponents
   Optional arguments: p0=0.5 p1=0.25
   Draws into every [data-widget="l6-exponents"] element. No libraries. */
(function () {
  "use strict";
  var NAME = "l6-exponents";
  var NS = [20, 50, 100, 200, 500, 1000];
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
  function d(a, b) {                          // binary divergence, in bits
    var s = 0;
    if (a > 0) s += a * Math.log2(a / b);
    if (a < 1) s += (1 - a) * Math.log2((1 - a) / (1 - b));
    return s;
  }
  function theta(lam, p0, p1) {               // P_lambda = Bern(theta)
    var w1 = Math.pow(p0, 1 - lam) * Math.pow(p1, lam), w0 = Math.pow(1 - p0, 1 - lam) * Math.pow(1 - p1, lam);
    return w1 / (w1 + w0);
  }

  function mount(root) {
    if (root.getAttribute("data-ready")) return;
    root.setAttribute("data-ready", "1");
    var args = parseArgs(root);
    function clampP(v, dflt) { v = parseFloat(v); return (v >= 0.05 && v <= 0.95) ? Math.round(v * 20) / 20 : dflt; }
    var state = { p0: clampP(args.p0, 0.5), p1: clampP(args.p1, 0.25), lam: 0.5, ni: 2 };
    if (state.p0 === state.p1) state.p1 = state.p0 > 0.5 ? state.p0 - 0.25 : state.p0 + 0.25;
    root.classList.add("l6w", "l6w-exp");
    root.textContent = "";

    function chernoff() {                     // lambda* with equal exponents (t_lambda = 0)
      var lo = 0, hi = 1, p0 = state.p0, p1 = state.p1;
      for (var i = 0; i < 60; i++) {
        var mid = (lo + hi) / 2, th = theta(mid, p0, p1);
        if (d(th, p0) < d(th, p1)) lo = mid; else hi = mid;
      }
      return (lo + hi) / 2;
    }

    var controls = el("div", "l6w-controls");
    var p0S = slider("p₀", 0.05, 0.95, 0.05, state.p0, function (v) { setP("p0", v); }, function (v) { return v.toFixed(2); });
    p0S.input.setAttribute("aria-label", "Probability of a one under the hypothesis H0");
    var p1S = slider("p₁", 0.05, 0.95, 0.05, state.p1, function (v) { setP("p1", v); }, function (v) { return v.toFixed(2); });
    p1S.input.setAttribute("aria-label", "Probability of a one under the hypothesis H1");
    controls.appendChild(p0S); controls.appendChild(p1S);
    root.appendChild(controls);
    var controls2 = el("div", "l6w-controls");
    var lS = slider("λ", 0, 1, 0.01, state.lam, function (v) { state.lam = v; draw(); }, function (v) { return v.toFixed(2); });
    lS.input.setAttribute("aria-label", "Parameter lambda of the likelihood ratio test");
    var nS = slider("n", 0, NS.length - 1, 1, state.ni, function (v) { state.ni = v; draw(); }, function (v) { return String(NS[v]); });
    nS.input.setAttribute("aria-label", "Number n of samples for the exact error probabilities");
    controls2.appendChild(lS); controls2.appendChild(nS);
    var bC = el("button", "l6w-btn", "equal exponents");
    bC.type = "button";
    bC.addEventListener("click", function () {
      state.lam = Math.round(chernoff() * 100) / 100;
      lS.input.value = state.lam; lS.output.textContent = state.lam.toFixed(2);
      draw();
    });
    controls2.appendChild(bC);
    root.appendChild(controls2);

    function setP(which, v) {
      v = Math.round(v * 20) / 20;
      state[which] = v;
      if (state.p0 === state.p1) {
        var other = which === "p0" ? "p1" : "p0", w = v + (v >= 0.5 ? -0.05 : 0.05);
        state[other] = Math.round(w * 20) / 20;
        var os = other === "p0" ? p0S : p1S;
        os.input.value = state[other]; os.output.textContent = state[other].toFixed(2);
      }
      draw();
    }

    var box = el("div", "l6w-figure");
    var s = svg("svg", { role: "img", "aria-label": "Trade-off between the exponents of the two error probabilities" });
    box.appendChild(s);
    root.appendChild(box);
    var legend = el("ul", "l6w-legend");
    legendItem(legend, "line", "s-limit", "best pairs of exponents (likelihood ratio tests)");
    legendItem(legend, "rect", "l6w-zone", "possible");
    legendItem(legend, "dot", "s-c", "this test");
    legendItem(legend, "dot", "s-b", "equal exponents: Chernoff information");
    root.appendChild(legend);
    var box2 = el("div", "l6w-figure l6w-exp-fig2");
    var s2 = svg("svg", { role: "img", "aria-label": "The probabilities of a one under P1, P lambda and P0, and the two decision regions" });
    box2.appendChild(s2);
    root.appendChild(box2);
    var readout = el("p", "l6w-readout");
    readout.setAttribute("aria-live", "polite");
    root.appendChild(readout);

    function draw() {
      var p0 = state.p0, p1 = state.p1, lam = state.lam, i, g;
      var D01 = d(p0, p1), D10 = d(p1, p0), top = Math.max(D01, D10);
      var th = theta(lam, p0, p1), ra = d(th, p0), rb = d(th, p1);
      var lamC = chernoff(), thC = theta(lamC, p0, p1), C = d(thC, p0);
      var wBox = Math.round(box.clientWidth) || 560;
      var W = Math.max(300, Math.min(600, wBox));
      var H = Math.round(Math.min(W * 0.72, 380)), L = 56, R = 16, T = 14, B = 38;
      var step = top > 4 ? 1 : top > 2 ? 0.5 : top > 0.8 ? 0.2 : top > 0.4 ? 0.1 : top > 0.16 ? 0.05 : top > 0.08 ? 0.02 : 0.01;
      var max = Math.ceil(top * 1.04 / step) * step;
      var dec = step < 0.1 ? 2 : 1;
      function X(v) { return L + v / max * (W - L - R); }
      function Y(v) { return T + (1 - v / max) * (H - T - B); }
      s.setAttribute("viewBox", "0 0 " + W + " " + H);
      while (s.firstChild) s.removeChild(s.firstChild);
      var pts = [];
      for (i = 0; i <= 100; i++) { var t = theta(i / 100, p0, p1); pts.push([d(t, p0), d(t, p1)]); }
      var zone = "M" + X(0).toFixed(1) + " " + Y(0).toFixed(1);
      pts.forEach(function (q) { zone += " L" + X(q[0]).toFixed(1) + " " + Y(q[1]).toFixed(1); });
      s.appendChild(svg("path", { d: zone + " Z", "class": "l6w-zone" }));
      for (g = 0; g <= max + 1e-9; g += step) {
        s.appendChild(svg("line", { x1: L, y1: Y(g).toFixed(1), x2: W - R, y2: Y(g).toFixed(1), "class": g === 0 ? "l6w-axis" : "l6w-grid" }));
        s.appendChild(svg("text", { x: L - 6, y: (Y(g) + 4).toFixed(1), "class": "l6w-tick", "text-anchor": "end" }, g.toFixed(dec)));
        s.appendChild(svg("line", { x1: X(g).toFixed(1), y1: T, x2: X(g).toFixed(1), y2: H - B, "class": g === 0 ? "l6w-axis" : "l6w-grid" }));
        s.appendChild(svg("text", { x: X(g).toFixed(1), y: H - B + 16, "class": "l6w-tick", "text-anchor": "middle" }, g.toFixed(dec)));
      }
      s.appendChild(svg("text", { x: ((L + W - R) / 2).toFixed(1), y: H - 3, "class": "l6w-lbl", "text-anchor": "middle" }, W < 420 ? "exponent of α, bits" : "exponent of α: D(Pλ‖P₀), bits"));
      var ym = ((T + H - B) / 2).toFixed(1);
      s.appendChild(svg("text", { x: 11, y: ym, "class": "l6w-lbl l6w-ylbl", "text-anchor": "middle", transform: "rotate(-90 11 " + ym + ")" }, W < 420 ? "exponent of β, bits" : "exponent of β: D(Pλ‖P₁), bits"));
      // diagonal and curve
      var dg = Math.min(max, top * 0.7);
      s.appendChild(svg("line", { x1: X(0).toFixed(1), y1: Y(0).toFixed(1), x2: X(dg).toFixed(1), y2: Y(dg).toFixed(1), "class": "l6w-cursor" }));
      var path = "";
      pts.forEach(function (q, j) { path += (j ? "L" : "M") + X(q[0]).toFixed(1) + " " + Y(q[1]).toFixed(1); });
      s.appendChild(svg("path", { d: path, "class": "l6w-line s-limit" }));
      s.appendChild(svg("circle", { cx: X(0).toFixed(1), cy: Y(D01).toFixed(1), r: 3.4, "class": "l6w-mark s-limit" }));
      s.appendChild(svg("text", { x: (X(0) + 8).toFixed(1), y: (Y(D01) + 4).toFixed(1), "class": "l6w-lbl", "text-anchor": "start" }, "Stein: D(P₀‖P₁) = " + D01.toFixed(3)));
      s.appendChild(svg("circle", { cx: X(D10).toFixed(1), cy: Y(0).toFixed(1), r: 3.4, "class": "l6w-mark s-limit" }));
      s.appendChild(svg("text", { x: X(D10).toFixed(1), y: (Y(0) - 9).toFixed(1), "class": "l6w-lbl", "text-anchor": D10 > 0.75 * max ? "end" : "middle" }, "D(P₁‖P₀) = " + D10.toFixed(3)));
      s.appendChild(svg("circle", { cx: X(C).toFixed(1), cy: Y(C).toFixed(1), r: 4.5, "class": "l6w-mark s-b" }));
      s.appendChild(svg("text", { x: (X(C) + 9).toFixed(1), y: (Y(C) - 7).toFixed(1), "class": "l6w-lbl", "text-anchor": "start" }, "C(P₀,P₁) = " + C.toFixed(3)));
      s.appendChild(svg("polyline", { points: L + "," + Y(rb).toFixed(1) + " " + X(ra).toFixed(1) + "," + Y(rb).toFixed(1) + " " +
        X(ra).toFixed(1) + "," + (H - B), "class": "l6w-cursor" }));
      s.appendChild(svg("circle", { cx: X(ra).toFixed(1), cy: Y(rb).toFixed(1), r: 5.5, "class": "l6w-mark s-c" }));

      // ---- the line [0, 1] of the Bernoulli parameters
      var H2 = 78, L2 = 16, R2 = 16, yl = 34;
      function Xp(v) { return L2 + v * (W - L2 - R2); }
      s2.setAttribute("viewBox", "0 0 " + W + " " + H2);
      while (s2.firstChild) s2.removeChild(s2.firstChild);
      var h0Left = p0 < p1;                    // the side of P0
      s2.appendChild(svg("rect", { x: (h0Left ? Xp(0) : Xp(th)).toFixed(1), y: yl - 7, width: Math.max(0, h0Left ? Xp(th) - Xp(0) : Xp(1) - Xp(th)).toFixed(1), height: 14, "class": "l6w-zone" }));
      s2.appendChild(svg("line", { x1: Xp(0), y1: yl, x2: Xp(1), y2: yl, "class": "l6w-axis" }));
      for (g = 0; g <= 1.0001; g += 0.25) {
        s2.appendChild(svg("line", { x1: Xp(g).toFixed(1), y1: yl - 3, x2: Xp(g).toFixed(1), y2: yl + 3, "class": "l6w-axis" }));
        s2.appendChild(svg("text", { x: Xp(g).toFixed(1), y: yl + 20, "class": "l6w-tick", "text-anchor": "middle" }, String(g)));
      }
      s2.appendChild(svg("line", { x1: Xp(th).toFixed(1), y1: yl - 14, x2: Xp(th).toFixed(1), y2: yl + 10, "class": "l6w-line s-limit s-dash" }));
      // when P_lambda is next to P0 or P1, one label names both
      var near0 = Math.abs(Xp(th) - Xp(p0)) < 26, near1 = Math.abs(Xp(th) - Xp(p1)) < 26;
      [[p0, near0 ? "" : "P₀", "s-a"], [p1, near1 ? "" : "P₁", "s-b"],
       [th, near0 ? (lam <= 0 ? "Pλ = P₀" : "Pλ, P₀") : near1 ? (lam >= 1 ? "Pλ = P₁" : "Pλ, P₁") : "Pλ", "s-c"]].forEach(function (m) {
        s2.appendChild(svg("circle", { cx: Xp(m[0]).toFixed(1), cy: yl, r: m[2] === "s-c" ? 5 : 4, "class": "l6w-mark " + m[2] }));
        if (m[1]) s2.appendChild(svg("text", { x: Math.max(L2 + 22, Math.min(W - R2 - 22, Xp(m[0]))).toFixed(1), y: yl - 16, "class": "l6w-lbl", "text-anchor": "middle" }, m[1]));
      });
      var mid0 = h0Left ? (Xp(0) + Xp(th)) / 2 : (Xp(th) + Xp(1)) / 2;
      mid0 = Math.max(L2 + 34, Math.min(W - R2 - 34, mid0));
      s2.appendChild(svg("text", { x: mid0.toFixed(1), y: yl + 37, "class": "l6w-lbl", "text-anchor": "middle" }, "decide H₀"));

      // ---- the same test for a finite n
      var n = NS[state.ni], up = p0 > p1, k, la = -Infinity, lb = -Infinity;
      for (k = 0; k <= n; k++) {
        var h0side = up ? k > n * th : k < n * th;       // fraction of ones on the side of P0
        if (h0side) lb = logAdd(lb, lnBin(n, k, p1)); else la = logAdd(la, lnBin(n, k, p0));
      }
      var a2 = -la / Math.LN2 / n, b2 = -lb / Math.LN2 / n, tl = lam <= 0 ? D01 : lam >= 1 ? -D10 : rb - ra;
      readout.textContent = "For λ = " + lam.toFixed(2) + ", Pλ = Bern(" + th.toFixed(3) + "): the test decides H₀ if the fraction of ones is " +
        (up ? "above " : "below ") + th.toFixed(3) + " (threshold t = " + tl.toFixed(3).replace("-", "−") + " bit on the normalized log-likelihood ratio). " +
        "Exponents: " + ra.toFixed(4) + " bit for α and " + rb.toFixed(4) + " bit for β. For n = " + n + ", exactly: α = " + fmtP(la / Math.LN10) +
        " and β = " + fmtP(lb / Math.LN10) + ", that is 2 to the power −n × " + (isFinite(a2) ? a2.toFixed(4) : "∞") + " and −n × " + (isFinite(b2) ? b2.toFixed(4) : "∞") +
        "; these rates tend to the exponents as n grows. Equal exponents at λ* = " + lamC.toFixed(3) + ": the Chernoff information C = " +
        C.toFixed(4) + " bit, the exponent of the Bayesian error probability.";
    }
    observe(box, draw);
    draw();
  }

  function init() {
    var nodes = document.querySelectorAll('[data-widget="' + NAME + '"]');
    for (var i = 0; i < nodes.length; i++) mount(nodes[i]);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
