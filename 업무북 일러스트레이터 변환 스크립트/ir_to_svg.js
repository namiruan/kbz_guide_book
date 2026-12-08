#!/usr/bin/env node
/* ir_to_svg.js — 레이아웃 IR 을 SVG 로 되돌려 원본 렌더와 대조한다.
 * Illustrator 가 없는 환경에서 IR 충실도를 검증하는 용도.
 *   node ir_to_svg.js <ir.json> > out.svg
 */
const fs = require('fs');
const ir = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const out = [`<svg xmlns="http://www.w3.org/2000/svg" width="${ir.frame.w}" height="${ir.frame.h}" viewBox="0 0 ${ir.frame.w} ${ir.frame.h}">`];

const dashFor = (style, t) => style === 'dashed' ? `stroke-dasharray="${t * 3} ${t * 2}"`
  : style === 'dotted' ? `stroke-dasharray="${t} ${t}" stroke-linecap="round"` : '';

const items = [...ir.boxes.map((b) => ({ z: b.z, kind: 'box', v: b })),
               ...ir.runs.map((r) => ({ z: r.z, kind: 'run', v: r }))].sort((a, b) => a.z - b.z);

for (const it of items) {
  const v = it.v;
  if (it.kind === 'box') {
    if (v.type === 'fill') {
      const rx = v.radius && v.radius[0] ? ` rx="${v.radius[0]}"` : '';
      out.push(`<rect x="${v.x}" y="${v.y}" width="${v.w}" height="${v.h}"${rx} fill="${v.color}" fill-opacity="${v.alpha}"/>`);
    } else {
      const t = v.thickness;
      let x1, y1, x2, y2;
      if (v.side === 'top')    { x1 = v.x; x2 = v.x + v.w; y1 = y2 = v.y + t / 2; }
      if (v.side === 'bottom') { x1 = v.x; x2 = v.x + v.w; y1 = y2 = v.y + v.h - t / 2; }
      if (v.side === 'left')   { y1 = v.y; y2 = v.y + v.h; x1 = x2 = v.x + t / 2; }
      if (v.side === 'right')  { y1 = v.y; y2 = v.y + v.h; x1 = x2 = v.x + v.w - t / 2; }
      out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${v.color}" stroke-opacity="${v.alpha}" stroke-width="${t}" ${dashFor(v.style, t)}/>`);
    }
  } else {
    const y = v.top + v.toBaseline;
    out.push(`<text x="${v.x}" y="${y}" font-family="${ir.font}" font-size="${v.fontSize}" font-weight="${v.weight}"` +
      (v.letterSpacing ? ` letter-spacing="${v.letterSpacing}"` : '') +
      ` fill="${v.color}" fill-opacity="${v.alpha}" xml:space="preserve">${esc(v.text)}</text>`);
  }
}
out.push('</svg>');
process.stdout.write(out.join('\n'));
