(function () {
  "use strict";
  var root = document.getElementById("a377979-workbench");
  if (!root) return;

  // Exact integer power-series evaluator in Z[[q]] via unit (1 + q^k) division
  function computeFalseTheta(aStep, eps, maxDeg) {
    var out = new Array(maxDeg + 1).fill(0);
    for (var n = 0; aStep * n <= maxDeg; n++) {
      var term = new Array(maxDeg + 1).fill(0);
      term[aStep * n] = 1;
      var m = 2 * n + eps;
      for (var k = 1; k <= m; k++) {
        for (var d = aStep * n + k; d <= maxDeg; d++) {
          term[d] -= term[d - k];
        }
      }
      for (var j = aStep * n; j <= maxDeg; j++) {
        out[j] += term[j];
      }
    }
    return out;
  }

  // Exact bilateral modulo-48 decomposition of S(q) and branch hits
  function evalBranches(maxDeg) {
    var S = new Array(maxDeg + 1).fill(0);
    var hits = new Array(maxDeg + 1);
    for (var i = 0; i <= maxDeg; i++) hits[i] = [];
    for (var m = -6; m <= 6; m++) {
      var qa = 12 * m * m + m;
      var qb = 12 * m * m + 11 * m + 3;
      var qc = 12 * m * m + 5 * m + 1;
      var qd = 12 * m * m + 7 * m + 1;
      if (qa >= 0 && qa <= maxDeg) {
        S[qa] += 1;
        hits[qa].push({ name: "QA", m: m, s: 1, r: m <= 0 ? 1 : -1 });
      }
      if (qb >= 0 && qb <= maxDeg) {
        S[qb] += 1;
        hits[qb].push({ name: "QB", m: m, s: 1, r: m >= 0 ? 1 : -1 });
      }
      if (qc >= 0 && qc <= maxDeg) {
        S[qc] -= 1;
        hits[qc].push({ name: "QC", m: m, s: -1, r: m <= 0 ? -1 : 1 });
      }
      if (qd >= 0 && qd <= maxDeg) {
        S[qd] -= 1;
        hits[qd].push({ name: "QD", m: m, s: -1, r: m <= 0 ? 1 : -1 });
      }
    }
    return { S: S, hits: hits };
  }

  var MAX_D = 70;
  var branchData = evalBranches(MAX_D);
  var S_SERIES = branchData.S;
  var BRANCH_HITS = branchData.hits;
  var R_SERIES = computeFalseTheta(3, 0, MAX_D);
  var R31_SERIES = computeFalseTheta(3, 1, MAX_D);
  var R10_SERIES = computeFalseTheta(1, 0, MAX_D);
  var R11_SERIES = computeFalseTheta(1, 1, MAX_D);
  var PARAM_SERIES = {
    1: R10_SERIES,
    3: R_SERIES,
    5: computeFalseTheta(5, 0, MAX_D),
    7: computeFalseTheta(7, 0, MAX_D),
    9: computeFalseTheta(9, 0, MAX_D),
    2: computeFalseTheta(2, 0, 60)
  };

  // 1-based enumerator map d -> n for S(q)
  var ENUM_INDEX = {};
  var enumCount = 0;
  for (var deg = 0; deg <= MAX_D; deg++) {
    if (S_SERIES[deg] !== 0) {
      enumCount += 1;
      ENUM_INDEX[deg] = enumCount;
    }
  }

  function isSq(v) {
    if (v < 0) return null;
    var r = Math.round(Math.sqrt(v));
    return r * r === v ? r : null;
  }

  function fmtSign(v) {
    return v > 0 ? "+" + v : String(v);
  }

  var TWIN_PICKS = [0, 1, 2, 3, 4, 6, 8, 11, 13, 18, 20];
  var R31_PICKS = [0, 1, 2, 3, 4, 5, 6, 7, 10, 12];
  var PARAM_PICKS = [1, 3, 5, 7, 9, 2];

  var state = { mode: "twin", pick: 1 };

  var stateOut = document.getElementById("a377StateOut");
  var verdictOut = document.getElementById("a377VerdictOut");
  var picksWrap = document.getElementById("a377Picks");
  var leftTitle = document.getElementById("a377LeftTitle");
  var leftBadge = document.getElementById("a377LeftBadge");
  var rightTitle = document.getElementById("a377RightTitle");
  var rightBadge = document.getElementById("a377RightBadge");
  var ribbonTitle = document.getElementById("a377RibbonTitle");
  var ribbonDesc = document.getElementById("a377RibbonDesc");
  var ribbonBody = document.getElementById("a377RibbonBody");
  var discTitle = document.getElementById("a377DiscTitle");
  var discDesc = document.getElementById("a377DiscDesc");
  var discBody = document.getElementById("a377DiscBody");
  var k1L = document.getElementById("a377K1L");
  var k1V = document.getElementById("a377K1V");
  var k2L = document.getElementById("a377K2L");
  var k2V = document.getElementById("a377K2V");
  var k3L = document.getElementById("a377K3L");
  var k3V = document.getElementById("a377K3V");
  var k4L = document.getElementById("a377K4L");
  var k4V = document.getElementById("a377K4V");
  var detL = document.getElementById("a377DetL");
  var detV = document.getElementById("a377DetV");
  var seqRows = root.querySelectorAll("#a377SeqBody tr[data-a377-row]");

  function rebuildPicks() {
    var list = state.mode === "twin" ? TWIN_PICKS : state.mode === "r31" ? R31_PICKS : PARAM_PICKS;
    if (list.indexOf(state.pick) === -1) {
      state.pick = state.mode === "twin" ? 1 : state.mode === "r31" ? 0 : 3;
    }
    var html = "";
    for (var i = 0; i < list.length; i++) {
      var v = list[i];
      var lbl = state.mode === "param" ? (v === 2 ? "a = 2 (even)" : "a = " + v + " (k=" + ((v - 1) / 2) + ")") : "d = " + v;
      var pressed = v === state.pick ? "true" : "false";
      html += '<button type="button" class="nnm-pill a377-pill" data-a377-pick="' + v + '" aria-pressed="' + pressed + '">' + lbl + "</button>";
    }
    picksWrap.innerHTML = html;
  }

  function setHighlightRow(resIdx) {
    for (var i = 0; i < seqRows.length; i++) {
      var r = Number(seqRows[i].getAttribute("data-a377-row"));
      if (resIdx && r === resIdx) {
        seqRows[i].setAttribute("data-current", "true");
      } else {
        seqRows[i].removeAttribute("data-current");
      }
    }
  }

  function stemMarkup(x, yZero, val, scale, forceCol) {
    if (val === 0) {
      var cls = forceCol ? "a377-dot-col" : "a377-dot-zero";
      var rad = forceCol ? 3.4 : 2.2;
      return '<circle class="' + cls + '" cx="' + x + '" cy="' + yZero + '" r="' + rad + '"/>';
    }
    var yEnd = yZero - val * scale;
    var sCls = forceCol ? "a377-stem-col" : val > 0 ? "a377-stem-pos" : "a377-stem-neg";
    var dCls = forceCol ? "a377-dot-col" : val > 0 ? "a377-dot-pos" : "a377-dot-neg";
    var r = forceCol ? 3.8 : 3.2;
    return '<line class="' + sCls + '" x1="' + x + '" y1="' + yZero + '" x2="' + x + '" y2="' + yEnd + '"/><circle class="' + dCls + '" cx="' + x + '" cy="' + yEnd + '" r="' + r + '"/>';
  }

  function renderTwin() {
    var d = state.pick;
    var sv = S_SERIES[d];
    var rv = R_SERIES[d];
    var idx = ENUM_INDEX[d] || null;
    var vA = 48 * d + 1;
    var vB = 48 * d - 23;
    var sqA = isSq(vA);
    var sqB = isSq(vB);
    var hits = BRANCH_HITS[d];
    var resSlot = idx ? ((idx - 1) % 8) + 1 : null;
    setHighlightRow(resSlot);

    var selPos = TWIN_PICKS.indexOf(d);
    var selX = 25 + selPos * 23;
    var svgL = '<text class="pc-rail-lbl" x="12" y="18">S(q) : +1, -2 at d=1, then + + - -</text>';
    svgL += '<line class="a377-zero" x1="12" y1="60" x2="268" y2="60"/>';
    svgL += '<rect class="a377-sel-col" x="' + (selX - 10) + '" y="24" width="20" height="186"/>';
    for (var i = 0; i < TWIN_PICKS.length; i++) {
      var deg = TWIN_PICKS[i];
      var x = 25 + i * 23;
      svgL += stemMarkup(x, 60, S_SERIES[deg], deg === 1 ? 18 : 22, deg === 1);
    }
    svgL += '<line class="pc-sep" x1="12" y1="112" x2="268" y2="112"/>';
    svgL += '<text class="pc-rail-lbl" x="12" y="128">R(q) : 0 at d=1, strict + - + -</text>';
    svgL += '<line class="a377-zero" x1="12" y1="168" x2="268" y2="168"/>';
    for (var j = 0; j < TWIN_PICKS.length; j++) {
      var deg2 = TWIN_PICKS[j];
      var x2 = 25 + j * 23;
      svgL += stemMarkup(x2, 168, R_SERIES[deg2], 22, deg2 === 1);
      var tCls = deg2 === d ? "a377-tick a377-tick-hi" : "a377-tick";
      svgL += '<text class="' + tCls + '" x="' + x2 + '" y="222">' + deg2 + "</text>";
    }
    ribbonBody.innerHTML = svgL;
    ribbonTitle.textContent = "Partial-Euler S(q) and false-theta R(q) coefficients highlighted at degree d = " + d;
    ribbonDesc.textContent = "At degree d = " + d + ", S(q) has coefficient " + sv + " and R(q) has coefficient " + rv + ".";

    leftTitle.textContent = "S(q) (+ + - -) vs R(q) (+ - + -)";
    leftBadge.textContent = "d = " + d + " : " + fmtSign(sv) + " vs " + fmtSign(rv);
    leftBadge.setAttribute("data-tone", d === 1 ? "copper" : "accent");

    rightTitle.textContent = "Mod-48 discriminants (d = " + d + ")";
    rightBadge.textContent = hits.length === 2 ? "2 branches hit d = 1" : hits.length === 1 ? "1 branch hits d = " + d : "0 branches (gap)";
    rightBadge.setAttribute("data-tone", d === 1 ? "copper" : "accent");

    var stA = sqA !== null ? (d === 1 ? "rem" : "ok") : "tail";
    var stB = sqB !== null ? (d === 1 ? "rem" : "ok") : "tail";
    var lblA = sqA !== null ? sqA + "*" + sqA + " (square)" : "not a square";
    var lblB = sqB !== null ? sqB + "*" + sqB + " (square)" : vB < 0 ? "< 0 (no sq)" : "not a square";

    var bMap = { QA: null, QB: null, QC: null, QD: null };
    for (var h = 0; h < hits.length; h++) bMap[hits[h].name] = hits[h];

    function branchBox(name, bx, by) {
      var item = bMap[name];
      var st = !item ? "tail" : d === 1 ? "rem" : "ok";
      var leftTxt = item ? name + "(" + item.m + ") = " + d : name + " : miss";
      var rightTxt = item ? "S:" + fmtSign(item.s) + " R:" + fmtSign(item.r) : "0";
      return '<g class="a289-row" data-state="' + st + '"><rect x="' + bx + '" y="' + by + '" width="124" height="24"/><text x="' + (bx + 6) + '" y="' + (by + 12) + '" font-size="10">' + leftTxt + '</text><text class="a289-r" x="' + (bx + 118) + '" y="' + (by + 12) + '" text-anchor="end" font-size="10">' + rightTxt + "</text></g>";
    }

    var svgR = '<text class="pc-rail-lbl" x="12" y="20" font-size="10">Square tests: 48d + 1 and 48d - 23</text>';
    svgR += '<g class="a289-row" data-state="' + stA + '"><rect x="12" y="28" width="256" height="26"/><text x="20" y="41" font-size="10">48(' + d + ") + 1 = " + vA + '</text><text class="a289-r" x="260" y="41" text-anchor="end" font-size="10">' + lblA + "</text></g>";
    svgR += '<g class="a289-row" data-state="' + stB + '"><rect x="12" y="58" width="256" height="26"/><text x="20" y="71" font-size="10">48(' + d + ") - 23 = " + vB + '</text><text class="a289-r" x="260" y="71" text-anchor="end" font-size="10">' + lblB + "</text></g>";
    svgR += '<line class="pc-sep" x1="12" y1="94" x2="268" y2="94"/>';
    svgR += '<text class="pc-rail-lbl" x="12" y="110" font-size="10">Bilateral branches at d = ' + d + "</text>";
    svgR += branchBox("QA", 12, 118) + branchBox("QB", 144, 118) + branchBox("QC", 12, 146) + branchBox("QD", 144, 146);
    svgR += '<line class="pc-sep" x1="12" y1="180" x2="268" y2="180"/>';
    if (d === 1) {
      svgR += '<text class="a289-poly" x="12" y="199" font-size="10">S sum: (-1) + (-1) = -2 (49 - 25 = 24)</text>';
      svgR += '<text class="a289-poly" x="12" y="219" font-size="10">R sum: (-1) + (+1) = 0  (a(2) = 1)</text>';
    } else if (hits.length === 1) {
      svgR += '<text class="a289-poly" x="12" y="199" font-size="10">S coeff: ' + fmtSign(sv) + "  (a(" + idx + ") = " + d + ", slot 8n+" + resSlot + ")</text>";
      svgR += '<text class="a289-poly" x="12" y="219" font-size="10">R = 2 - R(1,0) + q*R(1,1) → ' + fmtSign(rv) + "</text>";
    } else {
      svgR += '<text class="a289-poly" x="12" y="199" font-size="10">Neither 48d+1 nor 48d-23 is square</text>';
      svgR += '<text class="a289-poly" x="12" y="219" font-size="10">Zero gap: [q' + d + "] S = 0 and [q" + d + "] R = 0</text>";
    }
    discBody.innerHTML = svgR;
    discTitle.textContent = "Modulo-48 square completion and four-branch breakdown at degree d = " + d;
    discDesc.textContent = "At degree d = " + d + ", 48d + 1 = " + vA + " and 48d - 23 = " + vB + ", giving S coefficient " + sv + " and R coefficient " + rv + ".";

    if (d === 1) {
      stateOut.innerHTML = "S(q) vs R(q) / degree d = 1 : QC(0) = QD(0) = 1 (49 - 25 = 24)";
      verdictOut.setAttribute("data-valid", "false");
      verdictOut.innerHTML = "Sole cross-branch collision: [q<sup>1</sup>] S(q) = -2 while [q<sup>1</sup>] R(q) = 0";
    } else {
      stateOut.innerHTML = "S(q) vs R(q) / degree d = " + d + (idx ? " (a(" + idx + ") = " + d + ")" : " (zero gap)");
      verdictOut.setAttribute("data-valid", "true");
      verdictOut.innerHTML = "Unit range {-1, 0, 1} holds; [q<sup>" + d + "</sup>] S = " + fmtSign(sv) + ", [q<sup>" + d + "</sup>] R = " + fmtSign(rv);
    }

    k1L.textContent = "Selected degree";
    k1V.textContent = idx ? "d = " + d + " (a(" + idx + ") = " + d + ")" : "d = " + d + " (gap)";
    k2L.innerHTML = "[q<sup>d</sup>] S vs R";
    k2V.textContent = "S: " + fmtSign(sv) + " / R: " + fmtSign(rv);
    k3L.textContent = "Mod-48 squares";
    if (sqA !== null && sqB !== null) {
      k3V.innerHTML = vA + " = " + sqA + "<sup>2</sup>, " + vB + " = " + sqB + "<sup>2</sup>";
    } else if (sqA !== null) {
      k3V.innerHTML = "48d+1 = " + sqA + "<sup>2</sup>";
    } else if (sqB !== null) {
      k3V.innerHTML = "48d-23 = " + sqB + "<sup>2</sup>";
    } else {
      k3V.textContent = "Neither square";
    }
    k4L.textContent = "Lean theorem";
    k4V.innerHTML = d === 1 ? "<code>bala_conjecture_1_bounded_coeffs</code>" : idx && idx >= 3 ? "<code>bala_false_theta_exact_coeffs_and_alternating_signs</code>" : "<code>bala_partial_euler_bilateral_theta_and_mod48</code>";

    if (d === 1) {
      detL.textContent = "Cross-branch collision 49 - 25 = 24 & false-theta cancellation";
      detV.innerHTML = "At degree d = 1, both 48d + 1 = 49 = 7<sup>2</sup> and 48d &minus; 23 = 25 = 5<sup>2</sup> are squares, realizing the sole nonnegative integer solution (7, 5) to X<sup>2</sup> &minus; Y<sup>2</sup> = 24. In S(q), the negative branches Q<sub>C</sub>(0) = 1 and Q<sub>D</sub>(0) = 1 reinforce to &minus;1 + (&minus;1) = &minus;2; in R(q) = 2 &minus; R<sub>1,0</sub>(q) + q R<sub>1,1</sub>(q), opposite half-line signs cancel (&minus;1 + 1 = 0), leaving supp(R) = supp(S) \\ {1} and strict + &minus; + &minus; alternation from d = 3 onward.";
    } else if (hits.length === 1) {
      var bh = hits[0];
      detL.textContent = "Disjoint branch hit & sign-cycle comparison at d = " + d;
      detV.innerHTML = "Degree d = " + d + " is term a(" + idx + ") in progression 8n + " + resSlot + ", hit solely by Q<sub>" + bh.name.slice(1) + "</sub>(" + bh.m + ") = " + d + ". Because X<sup>2</sup> &minus; Y<sup>2</sup> = 24 has no solution away from d = 1, no second branch collides here: S(q) takes coefficient " + fmtSign(sv) + " (+ + &minus; &minus; cycle for n &ge; 3) while R(q) = 2 &minus; R<sub>1,0</sub>(q) + q R<sub>1,1</sub>(q) takes " + fmtSign(rv) + (idx >= 3 ? " = (&minus;1)<sup>" + idx + "+1</sup>." : ".");
    } else {
      detL.textContent = "Square-discriminant gap at d = " + d;
      detV.innerHTML = "Neither 48(" + d + ") + 1 = " + vA + " nor 48(" + d + ") &minus; 23 = " + vB + " is an integer square, so no quadratic branch Q<sub>A</sub>, Q<sub>B</sub>, Q<sub>C</sub>, or Q<sub>D</sub> hits degree " + d + ", and both [q<sup>" + d + "</sup>] S(q) = 0 and [q<sup>" + d + "</sup>] R(q) = 0 vanish together.";
    }
  }

  function renderR31() {
    var d = state.pick;
    setHighlightRow(null);
    var val = R31_SERIES[d];
    var r10 = R10_SERIES[d + 1];
    var r11 = R11_SERIES[d + 1];
    var k = d + 1;
    var uA = 48 * k + 1;
    var uB = 48 * k + 25;
    var sqA = isSq(uA);
    var sqB = isSq(uB);

    var selPos = R31_PICKS.indexOf(d);
    var selX = 26 + selPos * 25;
    var svgL = '<text class="pc-rail-lbl" x="12" y="20">R(3,1)(q) across d = 0, 1, 2, 3, 4, 5, 6, 7, 10, 12</text>';
    svgL += '<line class="a377-zero" x1="12" y1="114" x2="268" y2="114"/>';
    svgL += '<rect class="a377-sel-col" x="' + (selX - 10) + '" y="32" width="20" height="172"/>';
    for (var i = 0; i < R31_PICKS.length; i++) {
      var deg = R31_PICKS[i];
      var x = 26 + i * 25;
      svgL += stemMarkup(x, 114, R31_SERIES[deg], 44, false);
      var tCls = deg === d ? "a377-tick a377-tick-hi" : "a377-tick";
      svgL += '<text class="' + tCls + '" x="' + x + '" y="220">' + deg + "</text>";
    }
    ribbonBody.innerHTML = svgL;
    ribbonTitle.textContent = "Odd-denominator companion R(3,1)(q) coefficients highlighted at degree d = " + d;
    ribbonDesc.textContent = "At degree d = " + d + ", R(3,1)(q) has coefficient " + val + " in {-1, 0, 1}.";

    leftTitle.innerHTML = "Companion R<sub>3,1</sub>(q) unit coefficients";
    leftBadge.textContent = "d = " + d + " : " + fmtSign(val);
    leftBadge.setAttribute("data-tone", "accent");

    rightTitle.textContent = "Shifted k = d + 1 = " + k + " check";
    rightBadge.textContent = val !== 0 ? "nonzero in {-1, 1}" : "zero gap";
    rightBadge.setAttribute("data-tone", "accent");

    var stA = sqA !== null ? "ok" : "tail";
    var stB = sqB !== null ? "ok" : "tail";
    var svgR = '<text class="pc-rail-lbl" x="12" y="20" font-size="10">Shifted squares: 48(d+1)+1 &amp; 48(d+1)+25</text>';
    svgR += '<g class="a289-row" data-state="' + stA + '"><rect x="12" y="28" width="256" height="26"/><text x="20" y="41" font-size="10">48(' + k + ") + 1 = " + uA + '</text><text class="a289-r" x="260" y="41" text-anchor="end" font-size="10">' + (sqA !== null ? sqA + "*" + sqA + " : R(1,0)" : "not a square") + "</text></g>";
    svgR += '<g class="a289-row" data-state="' + stB + '"><rect x="12" y="58" width="256" height="26"/><text x="20" y="71" font-size="10">48(' + k + ") + 25 = " + uB + '</text><text class="a289-r" x="260" y="71" text-anchor="end" font-size="10">' + (sqB !== null ? sqB + "*" + sqB + " : R(1,1)" : "not a square") + "</text></g>";
    svgR += '<line class="pc-sep" x1="12" y1="96" x2="268" y2="96"/>';
    svgR += '<text class="pc-rail-lbl" x="12" y="114" font-size="10">Internal decomposition q*R(3,1) = R(1,0) - R(1,1)</text>';
    svgR += '<g class="a289-row" data-state="' + (r10 !== 0 ? "ok" : "tail") + '"><rect x="12" y="122" width="256" height="24"/><text x="20" y="134" font-size="10">[q' + k + "] R(1,0) (A154293)</text><text class=\"a289-r\" x=\"260\" y=\"134\" text-anchor=\"end\" font-size=\"10\">" + fmtSign(r10) + "</text></g>";
    svgR += '<g class="a289-row" data-state="' + (r11 !== 0 ? "ok" : "tail") + '"><rect x="12" y="150" width="256" height="24"/><text x="20" y="162" font-size="10">[q' + k + "] R(1,1) (A268539)</text><text class=\"a289-r\" x=\"260\" y=\"162\" text-anchor=\"end\" font-size=\"10\">" + fmtSign(r11) + "</text></g>";
    svgR += '<line class="pc-sep" x1="12" y1="184" x2="268" y2="184"/>';
    svgR += '<text class="a289-poly" x="12" y="204" font-size="10">[q' + d + "] R(3,1) = (" + fmtSign(r10) + ") - (" + fmtSign(r11) + ") = " + fmtSign(val) + "</text>";
    svgR += '<text class="a289-poly" x="12" y="222" font-size="10">49 - 25 = 24 impossible here: disjoint!</text>';
    discBody.innerHTML = svgR;
    discTitle.textContent = "Shifted modulo-48 discriminants for companion R(3,1)(q) at degree d = " + d;
    discDesc.textContent = "At k = d + 1 = " + k + ", 48k + 1 = " + uA + " and 48k + 25 = " + uB + ", giving coefficient " + val + ".";

    stateOut.innerHTML = "R<sub>3,1</sub>(q) / degree d = " + d + " (shifted index k = " + k + ")";
    verdictOut.setAttribute("data-valid", "true");
    verdictOut.innerHTML = "Global {-1, 0, 1} range holds: [q<sup>" + d + "</sup>] R<sub>3,1</sub>(q) = " + fmtSign(val);

    k1L.textContent = "Shifted index";
    k1V.textContent = "d = " + d + " (k = d+1 = " + k + ")";
    k2L.innerHTML = "[q<sup>d</sup>] R<sub>3,1</sub>(q)";
    k2V.textContent = fmtSign(val) + " (in {-1, 0, 1})";
    k3L.textContent = "Shifted squares";
    k3V.innerHTML = sqA !== null ? "48k+1 = " + sqA + "<sup>2</sup>" : sqB !== null ? "48k+25 = " + sqB + "<sup>2</sup>" : "Neither square";
    k4L.textContent = "Lean theorem";
    k4V.innerHTML = "<code>bala_false_theta_companion_r31</code>";
    detL.textContent = "Disjoint sister supports via q * R(3,1) = R(1,0) - R(1,1)";
    detV.innerHTML = "Because X<sup>2</sup> &minus; Y<sup>2</sup> = (48k + 25) &minus; (48k + 1) = 24 would require Y<sup>2</sup> &equiv; 1 (mod 48) and X<sup>2</sup> &equiv; 25 (mod 48) simultaneously, its sole solution (7, 5) sits at k = 0 (outside k = d + 1 &ge; 1). Thus R<sub>1,0</sub>(q) and R<sub>1,1</sub>(q) have strictly disjoint supports on all k &ge; 1, keeping every coefficient of R<sub>3,1</sub>(q) inside {&minus;1, 0, 1}.";
  }

  function renderParam() {
    var a = state.pick;
    setHighlightRow(null);
    var ser = PARAM_SERIES[a];
    var lim = a === 2 ? 60 : 70;
    var maxAbs = 0;
    var earliestNonUnit = -1;
    for (var d = 0; d <= lim; d++) {
      var ab = Math.abs(ser[d]);
      if (ab > maxAbs) maxAbs = ab;
      if (ab > 1 && earliestNonUnit === -1) earliestNonUnit = d;
    }
    var isUnit = a !== 9 && a !== 2;
    var kOdd = a === 2 ? null : (a - 1) / 2;
    var boundVal = kOdd !== null ? Math.pow(2, kOdd) : null;

    var svgL = '<text class="pc-rail-lbl" x="12" y="20">|[q^d] R(' + a + ",0)| across d = 0.." + lim + "</text>";
    var yBase = 192;
    var yUnit = a === 2 ? 186 : a === 9 ? 148 : 112;
    svgL += '<line class="a377-unit-line" x1="16" y1="' + yUnit + '" x2="266" y2="' + yUnit + '"/>';
    svgL += '<text class="pc-rail-lbl" x="18" y="' + (yUnit - 6) + '">|coeff| = 1 ceiling</text>';
    svgL += '<line class="a377-zero" x1="16" y1="' + yBase + '" x2="266" y2="' + yBase + '"/>';
    for (var deg = 0; deg <= lim; deg++) {
      var mag = Math.abs(ser[deg]);
      if (mag === 0) continue;
      var px = 18 + (deg / lim) * 246;
      var hPx;
      if (a === 2) {
        hPx = Math.max(4, Math.round((Math.log(mag + 1) / Math.log(557)) * 144));
      } else if (a === 9) {
        hPx = mag * 44;
      } else {
        hPx = mag * 80;
      }
      var over = mag > 1;
      var cls = over ? "a377-stem-col" : "a377-stem-pos";
      svgL += '<line class="' + cls + '" x1="' + px.toFixed(1) + '" y1="' + yBase + '" x2="' + px.toFixed(1) + '" y2="' + (yBase - hPx) + '"/>';
      if (deg === earliestNonUnit) {
        svgL += '<circle class="a377-dot-col" cx="' + px.toFixed(1) + '" cy="' + (yBase - hPx) + '" r="3.8"/>';
      }
    }
    svgL += '<text class="a377-tick" x="18" y="218">d=0</text>';
    if (a === 9) {
      svgL += '<text class="a377-tick a377-tick-hi" x="236" y="218">d=67 (=2)</text>';
    } else if (a === 2) {
      svgL += '<text class="a377-tick a377-tick-hi" x="56" y="218">d=6 (=2)</text>';
      svgL += '<text class="a377-tick" x="246" y="218">d=60 (556)</text>';
    } else {
      svgL += '<text class="a377-tick" x="250" y="218">d=70</text>';
    }
    ribbonBody.innerHTML = svgL;
    ribbonTitle.textContent = "Coefficient magnitudes of R(" + a + ",0)(q) across degrees 0 through " + lim;
    ribbonDesc.textContent = isUnit ? "Every coefficient of R(" + a + ",0)(q) has magnitude at most 1." : "R(" + a + ",0)(q) reaches non-unit value 2 at degree d = " + earliestNonUnit + " with maximum magnitude " + maxAbs + " through degree " + lim + ".";

    leftTitle.innerHTML = "R<sub>" + a + ",0</sub>(q) magnitude profile (0.." + lim + ")";
    leftBadge.textContent = isUnit ? "all in {-1, 0, 1}" : "[q" + earliestNonUnit + "] = 2 (max " + maxAbs + ")";
    leftBadge.setAttribute("data-tone", isUnit ? "accent" : "copper");

    rightTitle.textContent = "4-part odd/even step summary";
    rightBadge.textContent = isUnit ? "unit range proved" : "non-unit witness proved";
    rightBadge.setAttribute("data-tone", isUnit ? "accent" : "copper");

    var rowsInfo = [
      { a: 1, lbl: "a=1 (k=0)", range: "in {-1,0,1} all d", tag: "proved" },
      { a: 3, lbl: "a=3 (k=1)", range: "in {-1,0,1} all d", tag: "R(q)" },
      { a: 5, lbl: "a=5 (k=2)", range: "in {-1,0,1} all d", tag: "proved" },
      { a: 7, lbl: "a=7 (k=3)", range: "in {-1,0,1} all d", tag: "proved" },
      { a: 9, lbl: "a=9 (k=4)", range: "[q67] = 2, |c|<=16", tag: "witness" },
      { a: 2, lbl: "a=2 (even)", range: "[q6] = 2, max<=60: 556", tag: "witness" }
    ];
    var svgR = '<text class="pc-rail-lbl" x="12" y="20" font-size="10">Step a       Proved regime / witness</text>';
    for (var rIdx = 0; rIdx < rowsInfo.length; rIdx++) {
      var ri = rowsInfo[rIdx];
      var ry = 28 + rIdx * 28;
      var rst = ri.a === a ? (ri.a === 9 || ri.a === 2 ? "rem" : "ok") : "tail";
      svgR += '<g class="a289-row" data-state="' + rst + '"><rect x="12" y="' + ry + '" width="256" height="24"/><text x="18" y="' + (ry + 12) + '" font-size="10">' + ri.lbl + "  " + ri.range + '</text><text class="a289-r" x="262" y="' + (ry + 12) + '" text-anchor="end" font-size="10">' + ri.tag + "</text></g>";
    }
    svgR += '<line class="pc-sep" x1="12" y1="200" x2="268" y2="200"/>';
    svgR += '<text class="a289-poly" x="12" y="220" font-size="10">' + (a === 2 ? "Even a=2: [q6] R(2,0) = 2; [q400] = 1,552,050,243" : "Odd a=2k+1: |coeff| <= 2^k = " + boundVal + " for d > " + Math.floor((kOdd * kOdd) / 2)) + "</text>";
    discBody.innerHTML = svgR;
    discTitle.textContent = "Four-part parametric false-theta step dichotomy highlighted at step a = " + a;
    discDesc.textContent = "Comparison across odd steps a = 1, 3, 5, 7, 9 and even step a = 2.";

    stateOut.innerHTML = "Parametric R<sub>" + a + ",0</sub>(q) / " + (a === 2 ? "even exponent step a = 2" : "odd step a = " + a + " (k = " + kOdd + ")");
    verdictOut.setAttribute("data-valid", isUnit ? "true" : "false");
    verdictOut.innerHTML = isUnit ? "Proved global {-1, 0, 1} coefficients across all d &gt;= 0" : a === 9 ? "Exits {-1, 0, 1} at [q<sup>67</sup>] R<sub>9,0</sub>(q) = 2; bounded by +-16 for d &gt; 8" : "Exits {-1, 0, 1} at [q<sup>6</sup>] R<sub>2,0</sub>(q) = 2 (max magnitude 556 on d &lt;= 60)";

    k1L.textContent = "Step parameter";
    k1V.textContent = a === 2 ? "a = 2 (even)" : "a = " + a + " (2k+1, k=" + kOdd + ")";
    k2L.textContent = "Global {-1, 0, 1}";
    k2V.textContent = isUnit ? "Holds for all d >= 0" : "No ([q" + earliestNonUnit + "] = 2)";
    k3L.textContent = a === 2 ? "Prefix max (d<=60)" : "Proved tail bound";
    k3V.innerHTML = a === 2 ? "556 ([q<sup>6</sup>] = 2)" : "+-" + boundVal + " for d &gt; " + Math.floor((kOdd * kOdd) / 2);
    k4L.textContent = "Lean theorem";
    k4V.innerHTML = "<code>parametric_odd_false_theta_dichotomy</code>";
    detL.innerHTML = a === 2 ? "Even-step witness [q<sup>6</sup>] R<sub>2,0</sub>(q) = 2 vs odd-step recurrence" : "Odd-parameter recurrence G<sub>k+1</sub> = 2 - (1 + X<sup>2k+1</sup>) G<sub>k</sub>";
    detV.innerHTML = a === 2 ? "At even step a = 2, Lean proves the concrete witness [q<sup>6</sup>] R<sub>2,0</sub>(q) = 2, while exact integer computation in <code>verify/check_a377979.py</code> observes max<sub>d &le; 60</sub> |[q<sup>d</sup>] R<sub>2,0</sub>(q)| = 556 and [q<sup>400</sup>] R<sub>2,0</sub>(q) = 1,552,050,243." : isUnit ? "Iterating G<sub>k+1</sub>(X) = 2 &minus; (1 + X<sup>2k+1</sup>)G<sub>k</sub>(X) from Fine&rsquo;s pentagonal series G<sub>0</sub>(X) (OEIS A143062) keeps sparse pentagonal windows non-overlapping through k = 3 (a &isin; {1, 3, 5, 7}), forcing [q<sup>d</sup>] R<sub>" + a + ",0</sub>(q) &isin; {&minus;1, 0, 1} for every d &ge; 0." : "At k = 4 (a = 9), two pentagonal signed terms align at degree 67 to give the Lean-proved witness [q<sup>67</sup>] R<sub>9,0</sub>(q) = 2, while the inductive bound &minus;2<sup>k</sup> &le; [q<sup>d</sup>] R<sub>2k+1,0</sub>(q) &le; 2<sup>k</sup> confines every tail coefficient for d &gt; k<sup>2</sup> / 2 = 8 inside [&minus;16, 16].";
  }

  function render() {
    var modeBtns = root.querySelectorAll("[data-a377-mode]");
    for (var i = 0; i < modeBtns.length; i++) {
      modeBtns[i].setAttribute("aria-pressed", modeBtns[i].getAttribute("data-a377-mode") === state.mode ? "true" : "false");
    }
    var pickBtns = picksWrap.querySelectorAll("[data-a377-pick]");
    for (var j = 0; j < pickBtns.length; j++) {
      pickBtns[j].setAttribute("aria-pressed", Number(pickBtns[j].getAttribute("data-a377-pick")) === state.pick ? "true" : "false");
    }
    if (state.mode === "twin") renderTwin();
    else if (state.mode === "r31") renderR31();
    else renderParam();
  }

  root.addEventListener("click", function (ev) {
    var mBtn = ev.target.closest("[data-a377-mode]");
    if (mBtn) {
      var nextMode = mBtn.getAttribute("data-a377-mode");
      if (nextMode !== state.mode) {
        state.mode = nextMode;
        state.pick = nextMode === "twin" ? 1 : nextMode === "r31" ? 0 : 3;
        rebuildPicks();
        render();
      }
      return;
    }
    var pBtn = ev.target.closest("[data-a377-pick]");
    if (pBtn) {
      state.pick = Number(pBtn.getAttribute("data-a377-pick"));
      render();
    }
  });

  picksWrap.addEventListener("keydown", function (ev) {
    if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
    var btns = Array.prototype.slice.call(picksWrap.querySelectorAll("[data-a377-pick]"));
    var cur = btns.indexOf(document.activeElement);
    if (cur === -1) return;
    ev.preventDefault();
    var nxt = (cur + (ev.key === "ArrowRight" ? 1 : btns.length - 1)) % btns.length;
    btns[nxt].focus();
    state.pick = Number(btns[nxt].getAttribute("data-a377-pick"));
    render();
  });
})();
