#!/usr/bin/env node
/*
 * dc_extract.js — 클로드 디자인 캔버스 페이지(.dc.html)를 헤드리스 크로미움으로 렌더하고
 * 인쇄 변환에 필요한 레이아웃 IR(JSON)과 대조용 PNG를 뽑는다.
 *
 *   node dc_extract.js --page <file.dc.html> --out <dir> [--font Pretendard] [--scale 2]
 *
 * IR 좌표 단위는 캔버스 CSS px(좌상단 0,0). mm 변환은 뒤쪽 단계가 맡는다.
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

function arg(name, dflt) {
  const i = process.argv.indexOf('--' + name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : dflt;
}

const pagePath = arg('page');
const outDir = arg('out');
const forceFont = arg('font', 'Pretendard');
const scale = parseFloat(arg('scale', '2'));
if (!pagePath || !outDir) {
  console.error('사용법: node dc_extract.js --page <file.dc.html> --out <dir> [--font Pretendard]');
  process.exit(2);
}

/* ---------- 1. .dc.html → 단독 실행 가능한 HTML ---------- */
function buildStandalone(src, fontOverride) {
  const warnings = [];

  // data-props 의 기본값을 뽑는다
  const props = {};
  const pm = src.match(/data-props='([\s\S]*?)'/);
  if (pm) {
    try {
      const parsed = JSON.parse(pm[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
      for (const [k, v] of Object.entries(parsed)) {
        if (k.startsWith('$')) continue;
        if (v && typeof v === 'object' && 'default' in v) props[k] = v.default;
      }
    } catch (e) { warnings.push('data-props 파싱 실패: ' + e.message); }
  }

  // <helmet> 안쪽은 head 로, <x-dc> 안쪽 나머지는 body 로
  const xd = src.match(/<x-dc>([\s\S]*?)<\/x-dc>/);
  if (!xd) throw new Error('<x-dc> 블록을 찾지 못했습니다');
  let inner = xd[1];
  let helmet = '';
  const hm = inner.match(/<helmet>([\s\S]*?)<\/helmet>/);
  if (hm) { helmet = hm[1]; inner = inner.replace(hm[0], ''); }

  // {{prop}} 치환
  inner = inner.replace(/\{\{\s*([\w$]+)\s*\}\}/g, (m, k) => {
    if (k in props) return props[k];
    warnings.push('값이 없는 프롭: ' + k);
    return m;
  });

  // 외부 폰트 링크는 제거하고(네트워크 차단 환경 대비) 지정 폰트로 강제한다
  helmet = helmet.replace(/<link[^>]*fonts\.googleapis[^>]*>/g, '');
  const fontCss = fontOverride
    ? `<style>*{font-family:'${fontOverride}','Pretendard',sans-serif !important;}</style>`
    : '';

  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<style>html,body{margin:0;padding:0}</style>
${helmet}
${fontCss}
</head><body>${inner}</body></html>`;
  return { html, props, warnings };
}

/* ---------- 2. 브라우저 안에서 도는 추출 로직 ---------- */
const EXTRACT = function () {
  const root = document.body.firstElementChild;
  const R0 = root.getBoundingClientRect();
  const OX = R0.left, OY = R0.top;
  const px = (v) => Math.round(v * 1000) / 1000;

  const parseRGBA = (s) => {
    if (!s) return null;
    const m = s.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(',').map((x) => parseFloat(x));
    const a = p.length > 3 ? p[3] : 1;
    if (a === 0) return null;
    const hex = '#' + [p[0], p[1], p[2]].map((n) => Math.round(n).toString(16).padStart(2, '0')).join('').toUpperCase();
    return { hex, a: Math.round(a * 1000) / 1000 };
  };

  // 베이스라인 실측 — 크로미움이 폰트 메트릭을 정수로 반올림하므로
  // canvas measureText 대신, 같은 폰트로 만든 숨은 probe 에서
  // "텍스트 사각형 윗변 → 베이스라인" 거리를 직접 잰다.
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;left:-99999px;top:0;white-space:nowrap;line-height:normal;';
  document.body.appendChild(probe);
  const blCache = {};
  const baselineFor = (fontStyle, weight, sizePx, family) => {
    const key = `${fontStyle}|${weight}|${sizePx}|${family}`;
    if (blCache[key]) return blCache[key];
    probe.style.fontStyle = fontStyle;
    probe.style.fontWeight = String(weight);
    probe.style.fontSize = sizePx + 'px';
    probe.style.fontFamily = family;
    probe.textContent = '';
    const t = document.createTextNode('한글Hxp');
    probe.appendChild(t);
    const anchor = document.createElement('span');
    anchor.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    probe.appendChild(anchor);
    const rg = document.createRange();
    rg.selectNodeContents(t);
    const tr = rg.getClientRects()[0];
    const ar = anchor.getBoundingClientRect();
    const r = { toBaseline: px(ar.top - tr.top), rectH: px(tr.height) };
    blCache[key] = r;
    return r;
  };

  const boxes = [];
  const runs = [];
  const warnings = [];
  const colors = {};
  const noteColor = (hex, where) => { if (!hex) return; (colors[hex] = colors[hex] || { count: 0, uses: [] }).count++; if (colors[hex].uses.length < 4) colors[hex].uses.push(where); };

  let order = 0;

  /* --- 박스(배경·테두리) --- */
  const els = root.querySelectorAll('*');
  const allEls = [root, ...els];
  for (const el of allEls) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    const z = order++;
    const base = {
      z, tag: el.tagName.toLowerCase(),
      x: px(r.left - OX), y: px(r.top - OY), w: px(r.width), h: px(r.height),
    };

    if (cs.backgroundImage && cs.backgroundImage !== 'none') {
      warnings.push({ kind: 'background-image', z, value: cs.backgroundImage.slice(0, 120) });
    }

    const bg = parseRGBA(cs.backgroundColor);
    if (bg) {
      const radii = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius]
        .map((v) => parseFloat(v) || 0);
      boxes.push({ ...base, type: 'fill', color: bg.hex, alpha: bg.a, radius: radii, isRoot: el === root });
      noteColor(bg.hex, 'bg:' + base.tag);
    }

    for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
      const w = parseFloat(cs['border' + side + 'Width']) || 0;
      const style = cs['border' + side + 'Style'];
      if (w <= 0 || style === 'none' || style === 'hidden') continue;
      const c = parseRGBA(cs['border' + side + 'Color']);
      if (!c) continue;
      boxes.push({ ...base, type: 'border', side: side.toLowerCase(), thickness: px(w), style, color: c.hex, alpha: c.a });
      noteColor(c.hex, 'border:' + base.tag);
    }
  }

  /* --- 텍스트(줄 단위 런) --- */
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let tn;
  while ((tn = walker.nextNode())) {
    const raw = tn.nodeValue;
    if (!raw || !raw.trim()) continue;
    const parent = tn.parentElement;
    const cs = getComputedStyle(parent);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;

    const fontSize = parseFloat(cs.fontSize);
    const weight = parseInt(cs.fontWeight, 10) || 400;
    const ls = cs.letterSpacing === 'normal' ? 0 : (parseFloat(cs.letterSpacing) || 0);
    const col = parseRGBA(cs.color) || { hex: '#000000', a: 1 };
    noteColor(col.hex, 'text:' + parent.tagName.toLowerCase());
    const fm = baselineFor(cs.fontStyle, weight, fontSize, cs.fontFamily);

    // 글자 단위로 줄 조각을 가른다
    const lines = [];
    let cur = null;
    for (let i = 0; i < raw.length; i++) {
      range.setStart(tn, i); range.setEnd(tn, i + 1);
      const rs = range.getClientRects();
      if (!rs.length) continue;                 // 접힌 공백
      const rr = rs[0];
      if (rr.width === 0 && raw[i].trim() === '') continue;
      const key = Math.round(rr.top * 10) / 10;
      if (!cur || Math.abs(cur.top - key) > 0.6) {
        cur = { top: key, bottom: rr.bottom, left: rr.left, right: rr.right, chars: [] };
        lines.push(cur);
      }
      cur.bottom = Math.max(cur.bottom, rr.bottom);
      cur.chars.push({ ch: raw[i], left: rr.left, right: rr.right });
    }

    for (const ln of lines) {
      // 줄 양 끝 공백은 글자에서도 폭에서도 뺀다.
      // (빼지 않으면 줄 너비가 공백 하나만큼 넓게 잡혀 자간 보정이 글자를 밀어낸다)
      let a = 0, b = ln.chars.length;
      while (a < b && ln.chars[a].ch.trim() === '') a++;
      while (b > a && ln.chars[b - 1].ch.trim() === '') b--;
      const kept = ln.chars.slice(a, b);
      if (!kept.length) continue;
      const text = kept.map((c) => c.ch).join('');
      ln.left = Math.min.apply(null, kept.map((c) => c.left));
      ln.right = Math.max.apply(null, kept.map((c) => c.right));
      runs.push({
        z: order++,
        text,
        x: px(ln.left - OX),
        top: px(ln.top - OY),
        rectH: px(ln.bottom - ln.top),
        w: px(ln.right - ln.left),
        fontSize: px(fontSize),
        weight,
        italic: cs.fontStyle === 'italic',
        letterSpacing: px(ls),
        lineHeight: cs.lineHeight === 'normal' ? null : px(parseFloat(cs.lineHeight)),
        align: cs.textAlign,
        color: col.hex,
        alpha: col.a,
        toBaseline: fm.toBaseline,
        probeRectH: fm.rectH,
        parentTag: parent.tagName.toLowerCase(),
        parentClass: parent.className || ''
      });
    }
  }

  return {
    frame: { w: px(R0.width), h: px(R0.height) },
    boxes, runs, warnings,
    colors: Object.entries(colors).map(([hex, v]) => ({ hex, count: v.count, uses: v.uses }))
                 .sort((a, b) => b.count - a.count)
  };
};

/* ---------- 3. 실행 ---------- */
(async () => {
  const src = fs.readFileSync(pagePath, 'utf8');
  const { html, props, warnings } = buildStandalone(src, forceFont);
  fs.mkdirSync(outDir, { recursive: true });

  const name = path.basename(pagePath).replace(/\.dc\.html$/, '').replace(/\.html$/, '');
  const tmpHtml = path.join(outDir, name + '.flat.html');
  fs.writeFileSync(tmpHtml, html);

  const browser = await chromium.launch();
  // 레이아웃 추출은 반드시 deviceScaleFactor 1 에서 한다.
  // 2 로 두면 크로미움이 베이스라인을 다른 격자에 맞춰 좌표가 틀어진다.
  const page = await browser.newPage({
    viewport: { width: 794, height: 1123 },
    deviceScaleFactor: 1
  });
  await page.goto('file://' + path.resolve(tmpHtml), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);

  const ir = await page.evaluate(EXTRACT);
  ir.source = path.basename(pagePath);
  ir.name = name;
  ir.font = forceFont;
  ir.props = props;
  ir.buildWarnings = warnings;

  // 대조용 PNG 는 따로 연 고해상 페이지에서 찍는다
  const shotPage = scale === 1 ? page : await browser.newPage({
    viewport: { width: 794, height: 1123 }, deviceScaleFactor: scale
  });
  if (shotPage !== page) {
    await shotPage.goto('file://' + path.resolve(tmpHtml), { waitUntil: 'load' });
    await shotPage.evaluate(() => document.fonts.ready);
  }
  await shotPage.screenshot({ path: path.join(outDir, name + '.ref.png') });
  await browser.close();

  fs.writeFileSync(path.join(outDir, name + '.ir.json'), JSON.stringify(ir, null, 1));
  console.log(`${name}: 박스 ${ir.boxes.length} · 텍스트줄 ${ir.runs.length} · 색 ${ir.colors.length}` +
              (ir.warnings.length ? ` · 경고 ${ir.warnings.length}` : ''));
})().catch((e) => { console.error(e); process.exit(1); });
