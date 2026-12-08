#!/usr/bin/env node
/* verify.js — Illustrator 없이 변환 결과를 확인한다.
 *
 *   node verify.js <캔버스폴더> <결과폴더>
 *
 * ir_to_jsx.py 가 Illustrator 에 넘기는 mm 수치를 items_to_svg.js 로 되돌린 SVG 를
 * 크로미움으로 찍어, 캔버스 원본 렌더(.ref.png)와 픽셀 단위로 맞춰 본다.
 * 글자 외곽의 안티에일리어싱 때문에 1:1 비교는 몇 % 가 나오므로,
 * 1/4 로 줄여 다시 재서 "자리가 어긋났는지"를 본다. 그 값이 작으면 자리는 맞는 것이다.
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const srcDir = process.argv[2] || 'canvas';
const outDir = process.argv[3] || 'out';
const canvas = JSON.parse(fs.readFileSync(path.join(srcDir, 'canvas.json'), 'utf8'));
const order = canvas.order;

// playwright 는 인자를 하나만 넘기므로 배열로 받아 푼다
const DIFF = function ([aSrc, bSrc, w, h]) {
  const load = (s) => new Promise((ok, no) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = no;
    im.src = s;
  });
  return Promise.all([load(aSrc), load(bSrc)]).then(([A, B]) => {
    const grab = (im, sw, sh) => {
      const c = document.createElement('canvas');
      c.width = sw; c.height = sh;
      const g = c.getContext('2d');
      g.drawImage(im, 0, 0, sw, sh);
      return g.getImageData(0, 0, sw, sh).data;
    };
    const lum = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const a = grab(A, w, h), b = grab(B, w, h);
    let fine = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(lum(a, i) - lum(b, i)) > 28) fine++;
    const cw = Math.floor(w / 4), ch = Math.floor(h / 4);
    const a4 = grab(A, cw, ch), b4 = grab(B, cw, ch);
    let coarse = 0;
    for (let i = 0; i < a4.length; i += 4) if (Math.abs(lum(a4, i) - lum(b4, i)) > 18) coarse++;
    return { fine: (100 * fine) / (w * h), coarse: (100 * coarse) / (cw * ch) };
  });
};

(async () => {
  const browser = await chromium.launch();
  // 비교는 SVG 문서가 아니라 빈 HTML 문서에서 한다.
  // SVG 문서 안에서는 createElement('canvas') 가 HTML 캔버스가 아니다.
  const judge = await browser.newPage();
  await judge.setContent('<!doctype html><html><body></body></html>');
  const rows = [];
  for (let i = 0; i < order.length; i++) {
    const file = order[i];
    const name = file.replace(/\.dc\.html$/, '');
    const bd = canvas.boards[file];
    const svg = path.resolve(outDir, 'ir', 'v' + (i + 1) + '.svg');
    const shot = path.resolve(outDir, 'ir', 'v' + (i + 1) + '.png');
    const ref = path.resolve(outDir, 'ir', name + '.ref.png');
    if (!fs.existsSync(svg) || !fs.existsSync(ref)) { rows.push([i + 1, name, null, null]); continue; }

    const p = await browser.newPage({ viewport: { width: bd.w, height: bd.h }, deviceScaleFactor: 1 });
    await p.goto('file://' + svg, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    await p.screenshot({ path: shot });

    await p.close();
    // file:// 끼리는 캔버스가 오염되어 픽셀을 못 읽는다. data URI 로 넘긴다.
    const uri = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
    const d = await judge.evaluate(DIFF, [uri(ref), uri(shot), bd.w, bd.h]);
    rows.push([i + 1, bd.title, d.fine, d.coarse]);
  }
  await browser.close();

  console.log('\n면별 대조 — 1:1 은 글자 외곽 차이가 섞이므로, 자리 판정은 1/4 값으로 본다');
  console.log('쪽  이름                         1:1      1/4     판정');
  let worst = 0;
  for (const [n, title, fine, coarse] of rows) {
    if (fine === null) { console.log(`${String(n).padEnd(3)} ${title}  — 비교할 그림이 없음`); continue; }
    worst = Math.max(worst, coarse);
    const ok = coarse < 2.0 ? '자리 맞음' : coarse < 4.0 ? '확인 필요' : '어긋남';
    console.log(`${String(n).padEnd(3)} ${title.padEnd(28)} ${fine.toFixed(2).padStart(6)}% ${coarse.toFixed(2).padStart(7)}%  ${ok}`);
  }
  console.log(`\n가장 큰 1/4 차이 ${worst.toFixed(2)}% — 2% 아래면 자리는 맞는 것으로 본다.`);
  process.exit(worst < 4.0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
