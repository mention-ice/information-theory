/* Lecture 6 widget: everyday applications of large deviations and hypothesis testing, and a
   demo that weighs evidence one toss at a time. A coin is either fair (H0: Bern(1/2)) or
   biased (H1: heads with probability p1); each toss adds log2 P0(x)/P1(x) bits of evidence
   for "fair" (Section 6.3). The running sum drifts at +D(P0||P1) bits per toss if the coin
   is fair and at -D(P1||P0) if it is biased, and the demo stops when the evidence reaches
   10 bits (odds of about 1000 to 1) either way.
   Usage in the class notes, at the end of the last section:
     %web: l6-applications place=end
   With place=end, the widget moves into its own section at the end of the page, after the
   exercises and before the links to the other lectures, and adds "Applications" to the links at
   the top of the page. Without place=end, it stays where the %web line is.
   Draws into every [data-widget="l6-applications"] element. No libraries, no network. */
(function () {
  "use strict";
  var NAME = "l6-applications";
  var LIMIT = 10, MAXT = 2000;                 // bits of evidence that stop the demo; most tosses

  // ---- the examples --------------------------------------------------------------------------
  var APPS = [
    { title: "Radar and sonar",
      body: "A radar decides between noise only and an echo in noise, thousands of times per second. Its " +
            "designers fix the false alarm probability, often 10⁻⁶ or less, and make the missed detection " +
            "probability as small as possible: by the Neyman–Pearson lemma, the receiver compares a " +
            "likelihood ratio with a threshold, and the threshold sets the false alarm rate.",
      refs: [["two errors", "#cn-6-3"], ["Neyman–Pearson lemma", "#cn-6-4"]] },
    { title: "Medical tests and screening",
      body: "For a screening test, 1 − β is the sensitivity and 1 − α the specificity. When the illness is " +
            "rare, the prior matters: with a prevalence of 1 in 1000 and α = 1%, most positive results are " +
            "false alarms. The best decision compares the likelihood ratio with the ratio of the priors, " +
            "not with 1.",
      refs: [["Bayesian reading", "#cn-6-4"], ["unequal priors", "#p6"]] },
    { title: "Clinical trials and A/B tests",
      body: "How many patients, or visitors, are needed to tell two success rates apart? To first order, " +
            "n ≈ log(1/β) / D(P₀‖P₁), and for close rates p and p + δ the divergence is about " +
            "δ² / (2 p (1 − p) ln 2) bits: halving the effect to detect takes four times as many samples.",
      refs: [["Stein's regime", "#cn-6-5"], ["sample size", "#p8"]] },
    { title: "Spam filters",
      body: "A naive Bayes filter gives every word a weight, the logarithm of the ratio of its frequencies " +
            "in spam and in normal mail, adds the weights of the words of a message, and compares the sum " +
            "with a threshold: a likelihood ratio test, with the threshold set to make false alarms (a lost " +
            "message) much rarer than missed spam.",
      refs: [["log-likelihood ratio", "#cn-6-3"], ["likelihood ratio tests", "#cn-6-4"]] },
    { title: "Turing's weight of evidence",
      body: "At Bletchley Park, Turing and Good scored hypotheses about the Enigma settings in bans and " +
            "decibans: logarithms, in base 10, of likelihood ratios. Each observation added its weight of " +
            "evidence to a running total, and a setting was kept or dropped when the total crossed a " +
            "threshold, as in the demo below (in bits).",
      refs: [["bits of evidence", "#cn-6-3"], ["try it", "#applications-demo"]] },
    { title: "Decoding is hypothesis testing",
      body: "A receiver that knows the codebook tests which codeword was sent. For two codewords, the " +
            "maximum-likelihood decoder is the likelihood ratio test with the threshold 1, and its error " +
            "probability decays with the Chernoff information: 0.737 bit per repetition over a binary " +
            "symmetric channel that flips 10% of the bits.",
      refs: [["Chernoff information", "#cn-6-6"], ["repetition codes", "#p9"]] },
    { title: "Statistical physics",
      body: "The Boltzmann distribution, with probabilities proportional to exp(−E/kT), is the tilted " +
            "distribution of the uniform one for the energy E: the closest distribution to uniform with a " +
            "given mean energy. The conditional limit theorem says why it appears: given the total energy " +
            "of many particles, each of them looks drawn from it.",
      refs: [["tilted distribution", "#cn-6-2"], ["counting states", "#p4"]] },
    { title: "Simulating rare events",
      body: "An event of probability 10⁻²⁰ never shows up in a plain simulation. Sampling from the tilted " +
            "distribution Q* instead makes it typical, and each sample is weighted by the likelihood " +
            "ratio P/Q*. Reliability engineers and insurers estimate failure and ruin probabilities this " +
            "way; the die at the top of this page is computed with the same change of measure.",
      refs: [["the die", "#cn-6-2"], ["Chernoff bound", "#p3"]] },
    { title: "Is this die fair?",
      body: "Pearson's χ² test (1900) checks whether observed counts fit a model. For large samples, its " +
            "statistic is 2n ln 2 times the divergence D(P̂‖P₀) between the type of the data and the model: " +
            "the model is accepted when the type is close to it. Hoeffding (1965) showed that a threshold " +
            "on the divergence itself gives the best error exponent against every alternative.",
      refs: [["Sanov's theorem", "#cn-6-1"], ["universal test", "#p10"]] },
    { title: "Five sigma",
      body: "Particle physicists announce a discovery when the data would be a false alarm with probability " +
            "below 2.9 × 10⁻⁷, the tail of a Gaussian beyond five standard deviations. The Higgs boson was " +
            "announced in 2012 on this criterion, with likelihood ratio tests between \"background only\" " +
            "and \"background plus signal\".",
      refs: [["false alarm", "#cn-6-3"], ["Neyman–Pearson lemma", "#cn-6-4"]] }
  ];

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
  function rng(seed) {                                   // mulberry32
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function d(a, b) {                                     // binary divergence, in bits
    var s = 0;
    if (a > 0) s += a * Math.log2(a / b);
    if (a < 1) s += (1 - a) * Math.log2((1 - a) / (1 - b));
    return s;
  }

  // ---- placement at the end of the page --------------------------------------------------------
  function moveToEnd(root) {                            // true if the widget now has its own section
    if (document.getElementById("applications")) return false;
    var sheet = root.closest(".sheet");
    if (!sheet) return false;
    var pager = sheet.querySelector("nav.pager");
    var sec = el("section", "block");
    sec.id = "applications";
    sec.setAttribute("aria-labelledby", "applications-h");
    var head = el("div", "block-head");
    var h = el("h2", null, "Everyday applications");
    h.id = "applications-h";
    head.appendChild(h);
    head.appendChild(el("p", "block-sub", APPS.length + " examples"));
    sec.appendChild(head);
    sec.appendChild(root);
    if (pager && pager.parentNode === sheet) sheet.insertBefore(sec, pager); else sheet.appendChild(sec);
    var jump = document.querySelector("nav.jump");
    if (jump) {
      var a = el("a", null, "Applications");
      a.href = "#applications";
      jump.appendChild(a);
    }
    return true;
  }

  // ---- build one widget ------------------------------------------------------------------------
  function build(host) {
    if (host.getAttribute("data-ready")) return;
    host.setAttribute("data-ready", "1");
    var args = parseArgs(host);
    host.textContent = "";
    var root = el("div", "l6w l6w-app");
    host.appendChild(root);
    // in its own section, the cards need no frame around them
    if (args.place === "end" && moveToEnd(host)) host.classList.add("l6w-app-end");

    root.appendChild(el("p", "l6w-app-intro",
      "Deciding between two explanations of noisy data, and knowing how often the decision is wrong, is the daily " +
      "business of radars, laboratories, spam filters and decoders. The exponents of this lecture say how much data they need."));
    var grid = el("ul", "l6w-app-grid");
    APPS.forEach(function (ap) {
      var li = el("li", "l6w-app-card");
      li.appendChild(el("h3", "l6w-app-title", ap.title));
      li.appendChild(el("p", "l6w-app-body", ap.body));
      var refs = el("p", "l6w-app-refs");
      ap.refs.forEach(function (r, i) {
        if (i) refs.appendChild(document.createTextNode(" · "));
        var a = el("a", null, r[0]);
        a.href = r[1];
        refs.appendChild(a);
      });
      li.appendChild(refs);
      grid.appendChild(li);
    });
    root.appendChild(grid);

    // ---- demo ----
    var demo = el("div", "l6w-app-demo");
    if (!document.getElementById("applications-demo")) demo.id = "applications-demo";
    root.appendChild(demo);
    demo.appendChild(el("h3", "l6w-app-dtitle", "Try it: is the coin fair?"));
    demo.appendChild(el("p", "l6w-hint",
      "A coin is fair (H₀) or lands heads with probability p₁ (H₁); you do not know which. Each toss adds its bits of " +
      "evidence, log₂ P₀(x)/P₁(x), to a running total. The demo decides when the total reaches " + LIMIT + " bits either way: " +
      "odds of about 1000 to 1."));
    var state = { p1: 0.25, seed: 2026, truth: 0, xs: [], show: false };
    var ctl = el("div", "l6w-controls");
    var pS = slider("p₁", 0.05, 0.4, 0.05, state.p1, function (v) { state.p1 = Math.round(v * 20) / 20; restart(false); },
      function (v) { return v.toFixed(2); });
    pS.input.setAttribute("aria-label", "Probability of heads of the biased coin");
    ctl.appendChild(pS);
    function button(text, fn) {
      var b = el("button", "l6w-btn", text);
      b.type = "button";
      b.addEventListener("click", fn);
      ctl.appendChild(b);
      return b;
    }
    var b1 = button("toss once", function () { toss(1); });
    var b10 = button("toss 10 times", function () { toss(10); });
    var bAll = button("toss until decided", function () { toss(MAXT); });
    button("new coin", function () { restart(true); });
    var bShow = button("show the coin", function () { state.show = !state.show; update(); });
    demo.appendChild(ctl);
    var box = el("div", "l6w-figure");
    var s = svg("svg", { role: "img", "aria-label": "Running total of the evidence, in bits, against the number of tosses" });
    box.appendChild(s);
    demo.appendChild(box);
    var legend = el("ul", "l6w-legend");
    legendItem(legend, "line", "s-c", "evidence for \"fair\", in bits");
    legendItem(legend, "line", "s-a s-dash", "expected if fair: +D(P₀‖P₁) per toss");
    legendItem(legend, "line", "s-b s-dash", "expected if biased: −D(P₁‖P₀) per toss");
    demo.appendChild(legend);
    var seq = el("p", "l6w-app-seq");
    demo.appendChild(seq);
    var readout = el("p", "l6w-readout");
    readout.setAttribute("aria-live", "polite");
    demo.appendChild(readout);

    var rand;
    function restart(newCoin) {
      if (newCoin) state.seed = (Math.imul(state.seed, 1103515245) + 12345) >>> 0;
      rand = rng(state.seed);
      state.truth = rand() < 0.5 ? 0 : 1;
      state.xs = []; state.show = false;
      update();
    }
    function total() {                                   // evidence after each toss, in bits
      var a = Math.log2(0.5 / state.p1), b = Math.log2(0.5 / (1 - state.p1)), out = [0], sum = 0;
      state.xs.forEach(function (x) { sum += x ? a : b; out.push(sum); });
      return out;
    }
    function decided(path) { return Math.abs(path[path.length - 1]) >= LIMIT; }
    function toss(k) {
      for (var i = 0; i < k; i++) {
        if (state.xs.length >= MAXT || decided(total())) break;
        state.xs.push(rand() < (state.truth ? state.p1 : 0.5) ? 1 : 0);
      }
      update();
    }
    function update() {
      var path = total(), k = state.xs.length, S = path[k], done = decided(path), heads = 0, i;
      state.xs.forEach(function (x) { heads += x; });
      var D01 = d(0.5, state.p1), D10 = d(state.p1, 0.5);
      b1.disabled = b10.disabled = bAll.disabled = done || k >= MAXT;
      bShow.textContent = state.show ? "hide the coin" : "show the coin";
      bShow.setAttribute("aria-pressed", state.show ? "true" : "false");

      var wBox = Math.round(box.clientWidth) || 560;
      var W = Math.max(300, Math.min(600, wBox)), H = W < 420 ? 220 : 240, L = 46, R = 14, T = 12, B = 34;
      var xmax = Math.max(40, Math.ceil((k + 1) / 20) * 20), ymax = LIMIT + 2;
      function X(v) { return L + v / xmax * (W - L - R); }
      function Y(v) { return T + (1 - (v + ymax) / (2 * ymax)) * (H - T - B); }
      s.setAttribute("viewBox", "0 0 " + W + " " + H);
      while (s.firstChild) s.removeChild(s.firstChild);
      for (i = -LIMIT; i <= LIMIT; i += 5) {
        s.appendChild(svg("line", { x1: L, y1: Y(i).toFixed(1), x2: W - R, y2: Y(i).toFixed(1), "class": i === 0 ? "l6w-axis" : "l6w-grid" }));
        s.appendChild(svg("text", { x: L - 6, y: (Y(i) + 4).toFixed(1), "class": "l6w-tick", "text-anchor": "end" }, (i > 0 ? "+" : i < 0 ? "−" : "") + Math.abs(i)));
      }
      var stepX = xmax <= 60 ? 10 : xmax <= 120 ? 20 : xmax <= 240 ? 40 : xmax <= 600 ? 100 : xmax <= 1200 ? 200 : 500;
      for (i = 0; i <= xmax; i += stepX) {
        s.appendChild(svg("line", { x1: X(i).toFixed(1), y1: Y(-ymax).toFixed(1), x2: X(i).toFixed(1), y2: (Y(-ymax) + 4).toFixed(1), "class": "l6w-axis" }));
        s.appendChild(svg("text", { x: X(i).toFixed(1), y: (Y(-ymax) + 16).toFixed(1), "class": "l6w-tick", "text-anchor": "middle" }, String(i)));
      }
      s.appendChild(svg("line", { x1: L, y1: T, x2: L, y2: H - B, "class": "l6w-axis" }));
      s.appendChild(svg("text", { x: ((L + W - R) / 2).toFixed(1), y: H - 2, "class": "l6w-lbl", "text-anchor": "middle" }, "number of tosses"));
      [[LIMIT, "decide \"fair\""], [-LIMIT, "decide \"biased\""]].forEach(function (m) {
        s.appendChild(svg("line", { x1: L, y1: Y(m[0]).toFixed(1), x2: W - R, y2: Y(m[0]).toFixed(1), "class": "l6w-line s-limit s-dash" }));
        s.appendChild(svg("text", { x: W - R - 4, y: (Y(m[0]) + (m[0] > 0 ? -5 : 14)).toFixed(1), "class": "l6w-lbl", "text-anchor": "end" }, m[1]));
      });
      // expected drifts, drawn until they reach the limits
      var e0 = Math.min(xmax, LIMIT / D01), e1 = Math.min(xmax, LIMIT / D10);
      s.appendChild(svg("line", { x1: X(0), y1: Y(0).toFixed(1), x2: X(e0).toFixed(1), y2: Y(e0 * D01).toFixed(1), "class": "l6w-line s-a s-dash" }));
      s.appendChild(svg("line", { x1: X(0), y1: Y(0).toFixed(1), x2: X(e1).toFixed(1), y2: Y(-e1 * D10).toFixed(1), "class": "l6w-line s-b s-dash" }));
      var dd = "";
      path.forEach(function (v, j) { dd += (j ? "L" : "M") + X(j).toFixed(1) + " " + Y(Math.max(-ymax, Math.min(ymax, v))).toFixed(1); });
      s.appendChild(svg("path", { d: dd, "class": "l6w-line s-c" }));
      s.appendChild(svg("circle", { cx: X(k).toFixed(1), cy: Y(Math.max(-ymax, Math.min(ymax, S))).toFixed(1), r: 4.5, "class": "l6w-mark s-c" }));

      var last = state.xs.slice(-40).map(function (x) { return x ? "H" : "T"; }).join("");
      seq.textContent = k ? (k > 40 ? "… " : "") + last : "No toss yet.";
      var txt = "A head adds +" + Math.log2(0.5 / state.p1).toFixed(2) + " bit, a tail −" + (-Math.log2(0.5 / (1 - state.p1))).toFixed(3) + " bit. ";
      if (k) {
        var times = Math.pow(2, Math.abs(S));
        txt += "After " + k + " toss" + (k === 1 ? "" : "es") + " (" + heads + " head" + (heads === 1 ? "" : "s") + "): " +
          (S >= 0 ? "+" : "−") + Math.abs(S).toFixed(2) + " bits, so the data are " + (times < 10 ? times.toFixed(1) : String(Math.round(times))) +
          " times more likely if the coin is " + (S >= 0 ? "fair" : "biased") + ". ";
      }
      if (done) txt += "Decision: " + (S > 0 ? "fair" : "biased") + ". ";
      else if (k >= MAXT) txt += "No decision after " + MAXT + " tosses. ";
      if (done || state.show) {
        txt += "The coin is " + (state.truth ? "biased" : "fair") + (done ? ((S > 0) === (state.truth === 0) ? ": correct. " : ": wrong, which happens less than once in 1000. ") : ". ");
      }
      txt += "On average, a fair coin needs about " + Math.ceil(LIMIT / D01) + " tosses to reach +" + LIMIT + " bits (D(P₀‖P₁) = " + D01.toFixed(3) +
        " bit per toss), and the biased one about " + Math.ceil(LIMIT / D10) + " to reach −" + LIMIT + " (D(P₁‖P₀) = " + D10.toFixed(3) + ").";
      readout.textContent = txt;
    }
    observe(box, update);
    restart(false);
  }

  function init() {
    var nodes = document.querySelectorAll('[data-widget="' + NAME + '"]');
    for (var i = 0; i < nodes.length; i++) build(nodes[i]);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
