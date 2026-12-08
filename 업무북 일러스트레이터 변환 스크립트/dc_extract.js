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
const assetsDir = arg('assets', '');
if (!pagePath || !outDir) {
  console.error('사용법: node dc_extract.js --page <file.dc.html> --out <dir> [--font Pretendard]');
  process.exit(2);
}

/* ---------- 1. .dc.html → 단독 실행 가능한 HTML ---------- */
function buildStandalone(src, fontOverride, assetsDir) {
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
  // 캔버스가 심어둔 @font-face(woff2, /_blob/…)는 걷어낸다.
  // 인쇄본을 짜는 Illustrator 가 쓰는 글꼴과 같은 글꼴로 재야 좌표가 맞는다.
  helmet = helmet.replace(/@font-face\s*\{[^}]*\/_blob\/[^}]*\}/g, '');

  // /_blob/<id> → 내려받아 둔 에셋 파일
  const blobMap = {};
  if (assetsDir && fs.existsSync(assetsDir)) {
    for (const f of fs.readdirSync(assetsDir)) blobMap[f.replace(/\.[^.]+$/, '')] = 'file://' + path.resolve(assetsDir, f);
  }
  inner = inner.replace(/\/_blob\/([a-zA-Z0-9]+)/g, (m, id) => {
    if (blobMap[id]) return blobMap[id];
    warnings.push('에셋을 찾지 못했습니다: ' + id);
    return m;
  });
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
const EXTRACT = async function () {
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

  // background-image / background-size 처럼 쉼표로 겹쳐 쓴 값을 레이어별로 가른다
  const splitLayers = (s) => {
    const out = []; let d = 0, cur = '';
    for (const ch of s) {
      if (ch === '(') d++;
      else if (ch === ')') d--;
      else if (ch === ',' && d === 0) { out.push(cur.trim()); cur = ''; continue; }
      cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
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
  const images = [];
  const bgTasks = [];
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
      const layers = splitLayers(cs.backgroundImage);
      const sizes = splitLayers(cs.backgroundSize);
      const poss = splitLayers(cs.backgroundPosition);
      // CSS 는 첫 레이어가 맨 위에 깔린다. 아래에서 위로 쌓이도록 번호를 뒤집어 매긴다.
      layers.forEach((layer, i) => {
        if (layer === 'none') return;   // 색만 지정한 레이어
        const sub = z + (layers.length - i) * 0.2;
        const um = layer.match(/^url\(["']?([\s\S]*?)["']?\)$/);
        if (um) {
          bgTasks.push({ z: sub, url: um[1], ew: r.width, eh: r.height, ex: base.x, ey: base.y,
                         size: sizes[i] || sizes[0] || 'auto',
                         pos: poss[i] || poss[0] || '0% 0%', tag: base.tag });
          return;
        }
        if (/gradient\(/.test(layer)) {
          const parsed = (layer.match(/rgba?\([^)]*\)/g) || []).map(parseRGBA).filter(Boolean);
          const flat = parsed.length && parsed.every((p) => p.hex === parsed[0].hex && p.a === parsed[0].a);
          if (flat) {
            // 두 끝 색이 같은 그라디언트는 그냥 덮어씌운 단색이다
            boxes.push({ z: sub, tag: base.tag, x: base.x, y: base.y, w: base.w, h: base.h,
                         type: 'fill', color: parsed[0].hex, alpha: parsed[0].a,
                         radius: [0, 0, 0, 0], isRoot: false });
            noteColor(parsed[0].hex, 'gradient:' + base.tag);
          } else {
            warnings.push({ kind: 'gradient', z: sub, value: layer.slice(0, 160) });
          }
          return;
        }
        warnings.push({ kind: 'background-image', z: sub, value: layer.slice(0, 160) });
      });
    }

    if (el.tagName === 'IMG') {
      if (cs.objectFit && cs.objectFit !== 'fill' && cs.objectFit !== 'none') {
        warnings.push({ kind: 'object-fit', z, value: cs.objectFit });
      }
      images.push({ z: z + 0.5, src: el.currentSrc || el.src,
                    x: base.x, y: base.y, w: base.w, h: base.h,
                    crop: null, natural: [el.naturalWidth, el.naturalHeight], tag: 'img' });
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

  /* --- 배경 이미지: 원본 크기를 재서 보이는 조각만 잘라낸다 --- */
  const pctOf = (v) => {
    if (/%$/.test(v)) return parseFloat(v) / 100;
    if (v === 'center') return 0.5;
    if (v === 'left' || v === 'top') return 0;
    if (v === 'right' || v === 'bottom') return 1;
    return 0.5;
  };
  for (const t of bgTasks) {
    let nw = 0, nh = 0;
    try {
      const im = new Image();
      im.src = t.url;
      await im.decode();
      nw = im.naturalWidth; nh = im.naturalHeight;
    } catch (e) {
      warnings.push({ kind: 'image-load', z: t.z, value: String(t.url).slice(-48) });
      continue;
    }
    let crop = null;
    if (/\bcover\b/.test(t.size)) {
      const sc = Math.max(t.ew / nw, t.eh / nh);
      const pp = t.pos.split(/\s+/);
      const fx = pctOf(pp[0] || 'center');
      const fy = pctOf(pp[1] || 'center');
      crop = { x: px((nw - t.ew / sc) * fx), y: px((nh - t.eh / sc) * fy),
               w: px(t.ew / sc), h: px(t.eh / sc) };
    } else if (!/^auto|100% 100%/.test(t.size)) {
      warnings.push({ kind: 'background-size', z: t.z, value: t.size });
    }
    images.push({ z: t.z, src: t.url, x: t.ex, y: t.ey, w: px(t.ew), h: px(t.eh),
                  crop, natural: [nw, nh], tag: t.tag });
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
    boxes, runs, images, warnings,
    colors: Object.entries(colors).map(([hex, v]) => ({ hex, count: v.count, uses: v.uses }))
                 .sort((a, b) => b.count - a.count)
  };
};

/* ---------- 3. 실행 ---------- */
(async () => {
  const src = fs.readFileSync(pagePath, 'utf8');
  const { html, props, warnings } = buildStandalone(src, forceFont, assetsDir);
  // 뷰포트는 캔버스 프레임 크기에 맞춘다(없으면 A4 재단 크기)
  const fdm = src.match(/width:\s*(\d+)px;\s*height:\s*(\d+)px/);
  const vw = parseInt(arg('w', fdm ? fdm[1] : '794'), 10);
  const vh = parseInt(arg('h', fdm ? fdm[2] : '1123'), 10);
  fs.mkdirSync(outDir, { recursive: true });

  const name = path.basename(pagePath).replace(/\.dc\.html$/, '').replace(/\.html$/, '');
  const tmpHtml = path.join(outDir, name + '.flat.html');
  fs.writeFileSync(tmpHtml, html);

  const browser = await chromium.launch();
  // 레이아웃 추출은 반드시 deviceScaleFactor 1 에서 한다.
  // 2 로 두면 크로미움이 베이스라인을 다른 격자에 맞춰 좌표가 틀어진다.
  const page = await browser.newPage({
    viewport: { width: vw, height: vh },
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
    viewport: { width: vw, height: vh }, deviceScaleFactor: scale
  });
  if (shotPage !== page) {
    await shotPage.goto('file://' + path.resolve(tmpHtml), { waitUntil: 'load' });
    await shotPage.evaluate(() => document.fonts.ready);
  }
  await shotPage.screenshot({ path: path.join(outDir, name + '.ref.png') });
  await browser.close();

  fs.writeFileSync(path.join(outDir, name + '.ir.json'), JSON.stringify(ir, null, 1));
  console.log(`${name}: ${vw}×${vh} · 박스 ${ir.boxes.length} · 그림 ${ir.images.length} · 텍스트줄 ${ir.runs.length} · 색 ${ir.colors.length}` +
              (ir.warnings.length ? ` · 경고 ${ir.warnings.length}` : ''));
})().catch((e) => { console.error(e); process.exit(1); });
