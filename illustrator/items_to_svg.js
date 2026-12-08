#!/usr/bin/env node
/* items_to_svg.js — ir_to_jsx.py 가 Illustrator 에 넘기는 mm 수치를 그대로 SVG 로 되돌린다.
 * 좌표 환산·재단 연장·괘선·베이스라인이 맞는지 원본 렌더와 1:1 로 대조하는 용도.
 *   node items_to_svg.js <items.json> <면번호> <palette.json> > out.svg
 */
const fs = require('fs');
const pages = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const want = parseInt(process.argv[3], 10);
const pal = JSON.parse(fs.readFileSync(process.argv[4], 'utf8'));
const FIT = process.argv.indexOf('--fit') > -1;   // .jsx 의 FIT_LINE_WIDTH 와 같은 뜻
const pg = pages.find((p) => p.page === want);
const sw = {};
for (const s of pal.swatches) {
  const f = (v, k) => Math.round(255 * (1 - v / 100) * (1 - k / 100));
  sw[s.name] = `rgb(${f(s.c, s.k)},${f(s.m, s.k)},${f(s.y, s.k)})`;
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const MM = 25.4 / 72;                        // pt → mm
const W = pg.fw, H = pg.fh;                  // 캔버스 px 크기
const vb = `${pg.ox} ${pg.oy} ${W * 25.4 / 96} ${H * 25.4 / 96}`;
const o = [`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${vb}">`];
const weightOf = (ps) => ({ Thin: 100, ExtraLight: 200, Light: 300, Regular: 400, Medium: 500, SemiBold: 600, Bold: 700, ExtraBold: 800, Black: 900 }[ps.split('-')[1]] || 400);
for (const it of pg.items) {
  if (it[0] === 'R') {
    o.push(`<rect x="${it[1]}" y="${it[2]}" width="${it[3]}" height="${it[4]}" fill="${sw[it[5]]}" fill-opacity="${it[6]}"/>`);
  } else if (it[0] === 'L') {
    o.push(`<line x1="${it[1]}" y1="${it[2]}" x2="${it[3]}" y2="${it[4]}" stroke="${sw[it[5]]}" stroke-width="${it[6]}" stroke-dasharray="${it[7].join(" ")}" stroke-linecap="${it[7][0]===0?"round":"butt"}"/>`);
  } else {
    const sizeMm = it[5] * MM;
    const ls = (it[6] / 1000) * sizeMm;
    o.push(`<text x="${it[1]}" y="${it[2]}" font-family="Pretendard" font-weight="${weightOf(it[4])}" font-size="${sizeMm}"` +
      (ls ? ` letter-spacing="${ls}"` : '') +
      ` fill="${sw[it[7]]}" fill-opacity="${it[8]}"${FIT ? ` textLength="${it[9]}" lengthAdjust="spacing"` : ''} xml:space="preserve">${esc(it[3])}</text>`);
  }
}
o.push('</svg>');
process.stdout.write(o.join('\n'));
