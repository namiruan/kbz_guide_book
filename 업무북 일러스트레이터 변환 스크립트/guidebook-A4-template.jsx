/*
 * guidebook-A4-template.jsx — 김반장 가이드북 A4 세로 판형 템플릿 (ExtendScript / Illustrator)
 *
 * 문서·견본 색상·단락 스타일·안내선을 만든다. 내용은 얹지 않는다.
 * 변환 스크립트가 $.evalFile 로 불러서 GB.* 를 쓴다.
 *
 * 기준: 건설업_노무관리_가이드북_2027_251203
 *   재단 210 x 297mm · 재단여백 3mm 사방 · CMYK
 *   여백  위 13.3 / 아래 13.0 / 제본쪽 14.7 / 바깥쪽 16.4mm  → 본문 폭 178.9mm
 *   홀수 쪽은 오른쪽 면(제본이 왼쪽), 짝수 쪽은 왼쪽 면(제본이 오른쪽)
 *
 * ExtendScript 는 ES3 이다. const/let/화살표함수/JSON 을 쓰지 않는다.
 */

var GB = (function () {

  var PT_PER_MM = 72 / 25.4;
  function mm(v) { return v * PT_PER_MM; }

  var SPEC = {
    trimW: 210, trimH: 297, bleed: 3,
    marginTop: 13.3, marginBottom: 13.0, marginInner: 14.7, marginOuter: 16.4,
    folioFromBottom: 6.4,
    headTitleTop: 13.3,
    headRuleTop: 25.4
  };

  /* 아래는 기본값일 뿐이다. 생성본이 begin({swatches:...}) 로 palette.json 의
     전체 목록을 넘겨주면 그쪽으로 갈아끼운다. 이름이 한 곳에서만 나오게 하려고. */
  var SWATCHES = [
    ["\uC81C\uBAA9 K100",        0,   0,  0,  100],
    ["\uBCF8\uBB38 K85",         0,   0,  0,  85],
    ["\uD68C\uC0C9 K8",          0,   0,  0,  8],
    ["\uD398\uC774\uC9C0 \uC81C\uBAA9 \uBE14\uB8E8", 100, 68, 40, 0],
    ["\uC9C4\uD55C \uB0A8\uC0C9", 100, 85, 23, 10],
    ["\uB2E4\uD06C \uB124\uC774\uBE44", 90, 80, 58, 30],
    ["\uB77C\uBCA8",             40,  15, 15, 50],
    ["\uAC15\uC870 \uBE68\uAC15", 12,  90, 100, 0],
    ["\uD45C \uBC14\uD0D5",      10,  7,  5,  0],
    ["\uD45C \uBA38\uB9AC",      25,  16, 12, 0],
    ["\uC605\uC740 \uBE14\uB8E8", 11,  5,  3,  0],
    ["\uC605\uC740 \uB808\uB4DC", 1,   10, 10, 0],
    ["\uB178\uB791",             10,  15, 86, 0],
    ["\uC8FC\uD669",             20,  70, 100, 0],
    ["\uCD08\uB85D",             100, 50, 87, 0],
    ["\uBCF4\uB77C",             77,  85, 14, 0],
    ["\uC885\uC774 \uD770\uC0C9", 0,   0,  0,  0]
  ];

  /* 단락 스타일: [이름, 폰트 PS명, pt, 견본] */
  var PARA = [
    ["\uD398\uC774\uC9C0 \uC81C\uBAA9", "Pretendard-Bold",     22.5, "\uD398\uC774\uC9C0 \uC81C\uBAA9 \uBE14\uB8E8"],
    ["\uC139\uC158 \uC81C\uBAA9",       "Pretendard-Bold",     10.5, "\uC81C\uBAA9 K100"],
    ["\uC18C\uC81C\uBAA9\u00B7\uAC15\uC870", "Pretendard-SemiBold", 10.5, "\uC81C\uBAA9 K100"],
    ["\uBCF8\uBB38",                    "Pretendard-Regular",   9.6, "\uBCF8\uBB38 K85"],
    ["\uB77C\uBCA8\u00B7\uD45C \uBA38\uB9AC", "Pretendard-SemiBold", 8.2, "\uB77C\uBCA8"],
    ["\uCABD\uBC88\uD638",              "Pretendard-SemiBold",  8.2, "\uB77C\uBCA8"]
  ];

  var doc = null, abL = 0, abT = 0, curAb = -1;
  var warnings = [];

  function warn(s) { warnings[warnings.length] = s; }
  function getWarnings() { return warnings; }

  function cmyk(c, m, y, k) {
    var col = new CMYKColor();
    col.cyan = c; col.magenta = m; col.yellow = y; col.black = k;
    return col;
  }

  function hasSwatch(name) {
    try { doc.swatches.getByName(name); return true; } catch (e) { return false; }
  }

  function ensureSwatches() {
    for (var i = 0; i < SWATCHES.length; i++) {
      var s = SWATCHES[i];
      if (hasSwatch(s[0])) continue;
      var sw = doc.swatches.add();
      sw.name = s[0];
      sw.color = cmyk(s[1], s[2], s[3], s[4]);
    }
  }

  var colorCache = {};
  function color(name) {
    if (colorCache["s" + name]) return colorCache["s" + name];
    try {
      var c = doc.swatches.getByName(name).color;
      colorCache["s" + name] = c;
      return c;
    }
    catch (e) {
      /* 먹으로 때우면 틀린 결과가 그럴듯해 보인다. 형광 마젠타로 눈에 띄게 둔다. */
      warn("\uACAC\uBCF8 \uC5C6\uC74C \u2192 \uB9C8\uC820\uD0C0\uB85C \uD45C\uC2DC\uD588\uC2B5\uB2C8\uB2E4. \uACE0\uCE58\uAE30 \uC804\uC5D0\uB294 \uC778\uC1C4\uC5D0 \uB118\uAE30\uC9C0 \uB9C8\uC138\uC694: " + name + "");
      return cmyk(0, 100, 0, 0);
    }
  }

  function font(ps) {
    try { return app.textFonts.getByName(ps); }
    catch (e) {
      warn("\uD3F0\uD2B8 \uC5C6\uC74C: " + ps + " \u2014 \uAE30\uBCF8 \uD3F0\uD2B8\uB85C \uB300\uCCB4");
      return app.textFonts[0];
    }
  }

  function ensureParaStyles() {
    for (var i = 0; i < PARA.length; i++) {
      var p = PARA[i], st = null;
      try { st = doc.paragraphStyles.getByName(p[0]); } catch (e) { st = null; }
      if (!st) st = doc.paragraphStyles.add(p[0]);
      var ca = st.characterAttributes;
      ca.textFont = font(p[1]);
      ca.size = p[2];
      ca.fillColor = color(p[3]);
      ca.autoLeading = false;
      ca.leading = p[2] * 1.45;
    }
  }

  /* ---------- 문서 ---------- */

  function begin(opts) {
    opts = opts || {};
    var pages = opts.pages || 1;
    var cols = opts.cols || (pages > 6 ? 6 : pages);
    doc = null;
    /* 재단여백은 문서를 만들 때만 정할 수 있다.
       PDFSaveOptions.bleedOffsetRect 는 값은 들어가도 저장 때 무시돼서,
       그걸로 저장하면 PDF 의 BleedBox 가 TrimBox 와 같아진다(= 재단여백 0 선언). */
    try {
      var pre = new DocumentPreset();
      pre.colorMode = DocumentColorSpace.CMYK;
      pre.units = RulerUnits.Millimeters;
      pre.width = mm(SPEC.trimW);
      pre.height = mm(SPEC.trimH);
      pre.numArtboards = pages;
      pre.artboardLayout = DocumentArtboardLayout.GridByRow;
      pre.artboardSpacing = mm(20);
      pre.artboardRowsOrCols = cols;
      pre.documentBleedLink = true;
      pre.documentBleedOffset = [mm(SPEC.bleed), mm(SPEC.bleed), mm(SPEC.bleed), mm(SPEC.bleed)];
      doc = app.documents.addDocument("Print", pre);
    } catch (e0) {
      doc = null;
    }
    if (!doc) {
      try {
        doc = app.documents.add(DocumentColorSpace.CMYK, mm(SPEC.trimW), mm(SPEC.trimH),
                                pages, DocumentArtboardLayout.GridByRow, mm(20), cols);
        warn("\uBB38\uC11C \uC7AC\uB2E8\uC5EC\uBC31\uC744 \uC9C0\uC815\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4 \u2014 PDF \uC758 BleedBox \uAC00 \uC7AC\uB2E8\uC120\uACFC \uAC19\uC544\uC9D1\uB2C8\uB2E4. \uC778\uC1C4\uC18C\uC5D0 \uC7AC\uB2E8\uC5EC\uBC31 3mm \uB97C \uB530\uB85C \uC54C\uB824\uC8FC\uC138\uC694.");
      } catch (e) {
        doc = app.documents.add(DocumentColorSpace.CMYK, mm(SPEC.trimW), mm(SPEC.trimH));
        warn("\uC544\uD2B8\uBCF4\uB4DC \uC77C\uAD04 \uC0DD\uC131 \uC2E4\uD328 \u2014 1\uBA74\uB9CC \uB9CC\uB4E4\uC5C8\uC2B5\uB2C8\uB2E4: " + e);
      }
    }
    try { doc.rulerUnits = RulerUnits.Millimeters; } catch (e) {}
    try { app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM; } catch (e) {}
    colorCache = {};
    if (opts.swatches && opts.swatches.length) { SWATCHES = opts.swatches; }
    ensureSwatches();
    ensureParaStyles();
    try {
      if (doc.layers.length === 1 && doc.layers[0].pageItems.length === 0) {
        doc.layers[0].name = "\uC548\uB0B4\uC120";
      }
    } catch (e) {}
    page(0);
    return doc;
  }

  function page(i) {
    curAb = i;
    try { doc.artboards.setActiveArtboardIndex(i); } catch (e) {}
    var r = doc.artboards[i].artboardRect;   /* [left, top, right, bottom] */
    abL = r[0]; abT = r[1];
  }

  /* 면 안 mm 좌표(좌상단 0,0) → 문서 좌표(pt) */
  function X(x) { return abL + mm(x); }
  function Y(y) { return abT - mm(y); }

  function layer(name) {
    var lay = null;
    try { lay = doc.layers.getByName(name); } catch (e) { lay = null; }
    if (!lay) { lay = doc.layers.add(); lay.name = name; }
    return lay;
  }

  /* ---------- 도형 ---------- */

  function rect(lay, x, y, w, h, swatch, opacity) {
    var it = lay.pathItems.rectangle(Y(y), X(x), mm(w), mm(h));
    it.stroked = false;
    it.filled = true;
    it.fillColor = color(swatch);
    if (opacity !== undefined && opacity !== null && opacity < 1) it.opacity = opacity * 100;
    return it;
  }

  /* 점선·파선 괘선. dash 는 mm 배열, 비면 실선 */
  function line(lay, x1, y1, x2, y2, swatch, widthMm, dash) {
    var it = lay.pathItems.add();
    it.setEntirePath([[X(x1), Y(y1)], [X(x2), Y(y2)]]);
    it.filled = false;
    it.stroked = true;
    it.strokeColor = color(swatch);
    it.strokeWidth = mm(widthMm);
    it.strokeCap = (dash && dash.length && dash[0] === 0)
      ? StrokeCap.ROUNDENDCAP : StrokeCap.BUTTENDCAP;
    if (dash && dash.length) {
      var d = [];
      for (var i = 0; i < dash.length; i++) d[i] = mm(dash[i]);
      it.strokeDashes = d;
    } else {
      it.strokeDashes = [];
    }
    return it;
  }

  /* ---------- 글자 ----------
   * x, baseline 은 mm. Illustrator 포인트 텍스트의 기준점은 베이스라인 시작점이므로
   * anchor 를 읽어 목표 위치로 옮긴다.
   * targetW(mm) 를 주면 자간을 미세 조정해 줄 길이를 캔버스와 맞춘다.
   */
  function text(lay, x, baseline, s, o) {
    o = o || {};
    var tf = lay.textFrames.add();
    tf.contents = s;
    var ca = tf.textRange.characterAttributes;
    ca.textFont = font(o.font || "Pretendard-Regular");
    ca.size = o.size || 10;
    ca.fillColor = color(o.swatch || "\uBCF8\uBB38 K85");
    ca.autoLeading = false;
    ca.leading = (o.leading ? o.leading : (o.size || 10) * 1.45);
    ca.tracking = o.tracking || 0;
    ca.horizontalScale = 100;
    ca.verticalScale = 100;
    try { tf.paragraphs[0].paragraphAttributes.justification = Justification.LEFT; } catch (e) {}
    if (o.opacity !== undefined && o.opacity !== null && o.opacity < 1) tf.opacity = o.opacity * 100;

    /* 줄 길이 맞추기 — 자간으로만 보정하고, 보정량이 크면 경고 */
    if (o.targetW && s.length > 1) {
      var cur = tf.width;                      /* pt */
      var target = mm(o.targetW);
      var deltaPt = target - cur;
      var per = deltaPt / (s.length - 1);      /* 글자 사이에 분배 */
      var dTrack = Math.round(per / ca.size * 1000);
      if (Math.abs(dTrack) <= (o.maxTrackFix === undefined ? 40 : o.maxTrackFix)) {
        ca.tracking = ca.tracking + dTrack;
      } else {
        warn("\uC904 \uAE38\uC774 \uCC28\uC774 \uD07C(" + dTrack + "/1000em): " + s.substr(0, 18));
      }
    }

    var a = null;
    try { a = tf.anchor; } catch (e) { a = null; }
    if (a) {
      tf.translate(X(x) - a[0], Y(baseline) - a[1]);
    } else {
      /* anchor 를 못 읽는 버전 대비 — 비주얼 바운드 윗변 기준으로 근사 */
      tf.position = [X(x), Y(baseline) + ca.size * 0.75];
      warn("tf.anchor \uC77D\uAE30 \uC2E4\uD328 \u2014 \uBCA0\uC774\uC2A4\uB77C\uC778 \uADFC\uC0AC \uBC30\uCE58");
    }
    return tf;
  }

  /* ---------- 안내선 ---------- */

  function guideRect(lay, x, y, w, h) {
    var it = lay.pathItems.rectangle(Y(y), X(x), mm(w), mm(h));
    it.filled = false; it.stroked = false;
    it.guides = true;
    return it;
  }

  /* pageNo 는 1부터. 홀수=오른쪽 면, 짝수=왼쪽 면 */
  function guides(pageNo) {
    var lay = layer("\uC548\uB0B4\uC120");
    lay.locked = false;
    var odd = (pageNo % 2) === 1;
    var left  = odd ? SPEC.marginInner : SPEC.marginOuter;
    var right = odd ? SPEC.marginOuter : SPEC.marginInner;
    guideRect(lay, 0, 0, SPEC.trimW, SPEC.trimH);                                  /* 재단선 */
    guideRect(lay, -SPEC.bleed, -SPEC.bleed, SPEC.trimW + SPEC.bleed * 2, SPEC.trimH + SPEC.bleed * 2); /* 재단여백 */
    guideRect(lay, left, SPEC.marginTop,
              SPEC.trimW - left - right, SPEC.trimH - SPEC.marginTop - SPEC.marginBottom);  /* 본문 */
    lay.locked = true;
    return lay;
  }

  function marginsFor(pageNo) {
    var odd = (pageNo % 2) === 1;
    return {
      left:  odd ? SPEC.marginInner : SPEC.marginOuter,
      right: odd ? SPEC.marginOuter : SPEC.marginInner,
      top: SPEC.marginTop, bottom: SPEC.marginBottom
    };
  }

  /* ---------- 저장 ---------- */

  function save(aiPath, pdfPath) {
    if (aiPath) {
      var ao = new IllustratorSaveOptions();
      try { ao.compatibility = Compatibility.ILLUSTRATOR17; } catch (e) {}
      ao.pdfCompatible = true;
      doc.saveAs(new File(aiPath), ao);
    }
    if (pdfPath) {
      var po = new PDFSaveOptions();
      try { po.compatibility = PDFCompatibility.ACROBAT5; } catch (e) {}
      po.preserveEditability = false;
      po.generateThumbnails = false;
      po.optimization = false;
      /* 재단 3mm + 재단표시. 색상 프로필은 건드리지 않는다(인쇄소 확인 후 지정) */
      po.trimMarks = true;
      po.registrationMarks = false;
      po.colorBars = false;
      po.pageInformation = false;
      po.offset = mm(3);
      /* 재단여백은 여기서 지정해도 Illustrator 가 저장 때 무시한다.
         begin() 에서 DocumentPreset.documentBleedOffset 으로 이미 잡아 뒀다. */
      try { po.bleedLink = true; } catch (e) {}
      doc.saveAs(new File(pdfPath), po);
    }
  }

  /* 한 줄에 붙어 있는 글자 조각을 묶는다. 합치지 않고 묶기만 한다 —
     합치면 Illustrator 가 제 조판 간격을 끼워 넣어 줄이 넓어진다.
     자리는 조각마다 정확하니 그 정확함은 두고, 고르고 옮기기만 편하게 한다. */
  function groupRuns(groups, order) {
    var i, k, fr, g;
    for (i = 0; i < order.length; i++) {
      fr = groups[order[i]];
      if (!fr || fr.length < 2) continue;
      try {
        g = fr[0].layer.groupItems.add();
        g.move(fr[0], ElementPlacement.PLACEBEFORE);   /* 첫 조각 자리를 지킨다 */
        for (k = 0; k < fr.length; k++) fr[k].move(g, ElementPlacement.PLACEATEND);
      } catch (e) {
        warn("문장을 묶지 못했습니다: " + e);
        try { if (g && !g.pageItems.length) g.remove(); } catch (e2) {}
      }
    }
  }

  /* ---------- 그림 ---------- */
  function h2(v) {
    var t = Math.round(v).toString(16).toUpperCase();
    return t.length < 2 ? "0" + t : t;
  }
  function hexOf(c) {
    if (c.typename == "RGBColor") return "#" + h2(c.red) + h2(c.green) + h2(c.blue);
    if (c.typename == "GrayColor") {
      var v = 255 * (100 - c.gray) / 100;
      return "#" + h2(v) + h2(v) + h2(v);
    }
    return null;
  }
  function lookupColor(c, table) {
    var hx = hexOf(c);
    if (!hx) return null;
    for (var i = 0; i < table.length; i++) if (table[i][0] == hx) return color(table[i][1]);
    warn("\uADF8\uB9BC \uC18D \uC0C9\uC774 \uACAC\uBCF8\uC5D0 \uC5C6\uC2B5\uB2C8\uB2E4: " + hx);
    return null;
  }
  function remapIn(item, table) {
    var i;
    if (item.typename == "GroupItem") {
      for (i = 0; i < item.pageItems.length; i++) remapIn(item.pageItems[i], table);
      return;
    }
    if (item.typename == "CompoundPathItem") {
      for (i = 0; i < item.pathItems.length; i++) remapIn(item.pathItems[i], table);
      return;
    }
    if (item.typename != "PathItem") return;
    if (item.filled)  item.fillColor   = lookupColor(item.fillColor, table)   || item.fillColor;
    if (item.stroked) item.strokeColor = lookupColor(item.strokeColor, table) || item.strokeColor;
  }
  /* 한 레이어의 맨 위 항목만 — 그룹 안에 든 것은 뺀다 */
  function topItems(d) {
    var out = [], li, i, lay, it;
    for (li = 0; li < d.layers.length; li++) {
      lay = d.layers[li];
      for (i = 0; i < lay.pageItems.length; i++) {
        it = lay.pageItems[i];
        if (it.parent.typename == "Layer") out[out.length] = it;
      }
    }
    return out;
  }

  /* 자리를 재서 맞춘다. 좌표계의 Y 부호를 모르는 채로도 수렴하게,
     옮겨 보고 더 멀어지면 부호를 뒤집는다. 맞으면 한 번에 끝난다. */
  function nudgeTo(g, wantL, wantT) {
    var i, b, dx, dy, sign = 1, tol = mm(0.01);
    for (i = 0; i < 4; i++) {
      b = g.geometricBounds;
      dx = wantL - b[0];
      dy = wantT - b[1];
      if (Math.abs(dx) < tol && Math.abs(dy) < tol) return true;
      g.translate(dx, dy * sign);
      b = g.geometricBounds;
      if (Math.abs(wantT - b[1]) > Math.abs(dy)) sign = -sign;
    }
    b = g.geometricBounds;
    return Math.abs(wantL - b[0]) < mm(0.3) && Math.abs(wantT - b[1]) < mm(0.3);
  }

  /* SVG 는 placedItems 로 못 받는다. Illustrator 2026 에서 pi.file 에 SVG 를 주면
     Error 9080 이 나고, 그 뒤로는 같은 실행 안에서 문서 자체가 날아간다(Error 8702).
     try/catch 로 못 막으므로 SVG 는 아예 다른 길로 간다 — 문서로 열어서 복제해 넣는다.
     복제 대상은 반드시 '레이어'여야 한다. 그룹에 복제하면 PARM 오류가 난다. */
  function placeVector(lay, x, y, w, h, path, remap) {
    var src = null, ab = null, g = null, offL = 0, offT = 0, i;
    var ui = null;
    try { ui = app.userInteractionLevel; app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS; } catch (e0) {}
    try {
      src = app.open(new File(path));
      ab = src.artboards[0].artboardRect;          /* [왼, 위, 오른, 아래] */
      var items = topItems(src);
      if (items.length) {
        /* 원본 안에서 하나로 묶어 통째로 복제한다. 항목을 하나씩 넘기면 PARM 이 난다. */
        app.activeDocument = src;
        var sg = src.layers[0].groupItems.add();
        for (i = items.length - 1; i >= 0; i--) items[i].move(sg, ElementPlacement.PLACEATBEGINNING);
        var b0 = sg.geometricBounds;               /* 아트보드 안에서 내용이 앉은 자리 */
        offL = b0[0] - ab[0];
        offT = ab[1] - b0[1];
        g = sg.duplicate(lay, ElementPlacement.PLACEATEND);
      }
    } catch (e) {
      warn("SVG 를 가져오지 못했습니다: " + path + " / " + e);
    }
    try { if (src) src.close(SaveOptions.DONOTSAVECHANGES); } catch (e1) {}
    try { if (ui !== null) app.userInteractionLevel = ui; } catch (e1b) {}
    try { app.activeDocument = doc; } catch (e2) {}
    try { app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM; } catch (e3) {}

    if (!g) {
      warn("SVG 에서 가져올 항목이 없습니다: " + path);
      return null;
    }
    /* 그린 순서대로 쌓이도록 맨 앞으로 올린다. 복제는 레이어 맨 뒤로 들어간다. */
    try { g.zOrder(ZOrderMethod.BRINGTOFRONT); } catch (e4) {}

    /* 캔버스에서는 SVG 가 제 viewBox 째로 상자에 맞춰 늘어난다. 그대로 맞춘다. */
    var sw = ab[2] - ab[0], sh = ab[1] - ab[3];
    var sx = mm(w) / sw, sy = mm(h) / sh;
    try {
      g.resize(sx * 100, sy * 100, true, true, true, true,
               Math.max(sx, sy) * 100, Transformation.TOPLEFT);
    } catch (e5) {
      warn("SVG 크기를 못 맞췄습니다: " + path + " / " + e5);
      return g;
    }
    /* 목표는 캔버스에서 잰 절대 좌표다. 옮기기 전 자리에서 끌어오지 않는다 —
       그러면 엉뚱한 데 가 있어도 스스로는 맞다고 한다. */
    var wantL = X(x) + offL * sx;
    var wantT = Y(y) - offT * sy;
    if (!nudgeTo(g, wantL, wantT)) {
      var b = g.geometricBounds;
      warn("SVG 자리가 어긋났습니다(" + path + "): 기대 " +
           Math.round(wantL * 100) / 100 + "," + Math.round(wantT * 100) / 100 + " 실제 " +
           Math.round(b[0] * 100) / 100 + "," + Math.round(b[1] * 100) / 100);
    }
    if (remap && remap.length) {
      try { remapIn(g, remap); }
      catch (e6) { warn("그림 속 색을 바꾸지 못했습니다: " + path); }
    }
    return g;
  }

  /* 그림 한 장을 x,y(왼쪽 위, mm) 자리에 w*h(mm) 크기로 앉힌다.
     remap 이 있으면 벡터 그림 안의 RGB 색을 CMYK 견본으로 바꿔 끼운다.
     사진 같은 래스터는 RGB 그대로 둔다(인쇄소 확인 사항). */
  function place(lay, x, y, w, h, path, remap) {
    var f = new File(path);
    if (!f.exists) { warn("\uADF8\uB9BC \uD30C\uC77C\uC744 \uCC3E\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4: " + path); return null; }
    if (/\.svgz?$/i.test(path)) return placeVector(lay, x, y, w, h, path, remap);
    var pi = lay.placedItems.add();
    pi.file = f;
    pi.width = mm(w);
    pi.height = mm(h);
    pi.position = [X(x), Y(y)];
    var item = pi;
    try { pi.embed(); item = lay.pageItems[0]; }
    catch (e) { warn("\uADF8\uB9BC\uC744 \uD30C\uC77C\uC5D0 \uD3EC\uD568\uC2DC\uD0A4\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4: " + path); }
    if (remap && remap.length && item) {
      try { remapIn(item, remap); } catch (e2) { warn("\uADF8\uB9BC \uC18D \uC0C9\uC744 \uBC14\uAFB8\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4: " + path); }
    }
    return item;
  }

  return {
    SPEC: SPEC, mm: mm, begin: begin, page: page, layer: layer,
    rect: rect, line: line, text: text, guides: guides, marginsFor: marginsFor,
    color: color, font: font, save: save, X: X, Y: Y, place: place,
    placeVector: placeVector, groupRuns: groupRuns,
    warnings: getWarnings, warn: warn,
    doc: function () { return doc; }
  };
})();
