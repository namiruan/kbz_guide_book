#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ir_to_jsx.py — dc_extract.js 가 뽑은 레이아웃 IR 을 Illustrator 실행용 .jsx 로 바꾼다.

    python3 ir_to_jsx.py --ir ir/Main.ir.json ir/Page2.ir.json \
        --out out/booklet.jsx --ai out/booklet.ai --pdf out/booklet.pdf

좌표 규칙
    캔버스 CSS px 는 96dpi 이므로 1px = 0.75pt = 25.4/96 mm 로 그대로 환산한다.
    794x1123px = 210.04 x 297.18mm 로 A4 재단(210x297)보다 아주 조금 크다.
    그 차이는 면 가운데 맞춤으로 흡수한다(사방 0.02~0.09mm).
색 규칙
    palette.json 의 map 에 없는 HEX 를 만나면 중단한다. --allow-unmapped 로 넘길 수 있다.
"""
import argparse, json, os, sys, datetime

MM_PER_PX = 25.4 / 96.0
TRIM_W, TRIM_H = 210.0, 297.0
BLEED = 3.0
EDGE_TOL_PX = 0.6          # 이 안쪽이면 지면 가장자리에 닿은 것으로 본다


def esc(s: str) -> str:
    """ExtendScript 안전 문자열 — ASCII 밖은 전부 \\uXXXX 로."""
    out = []
    for ch in s:
        o = ord(ch)
        if ch == '\\':
            out.append('\\\\')
        elif ch == '"':
            out.append('\\"')
        elif o < 0x20 or o > 0x7E:
            out.append('\\u%04X' % o)
        else:
            out.append(ch)
    return '"' + ''.join(out) + '"'


def num(v, nd=3):
    r = round(float(v), nd)
    return int(r) if r == int(r) else r


def hex_rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def cmyk_rgb(c, m, y, k):
    f = lambda v, n: 255.0 * (1 - v / 100.0) * (1 - n / 100.0)
    return (f(c, k), f(m, k), f(y, k))


class Palette:
    def __init__(self, path):
        d = json.load(open(path, encoding='utf-8'))
        self.swatches = {s['name']: s for s in d['swatches']}
        self.map = d['map']
        self.psnames = d['font']['psnames']
        self.family = d['font']['family']

    def swatch_for(self, hexv):
        return self.map.get(hexv.upper())

    def nearest(self, hexv):
        r, g, b = hex_rgb(hexv)
        best = None
        for name, s in self.swatches.items():
            rr, gg, bb = cmyk_rgb(s['c'], s['m'], s['y'], s['k'])
            d = (r - rr) ** 2 + (g - gg) ** 2 + (b - bb) ** 2
            if best is None or d < best[0]:
                best = (d, name)
        return best[1]

    def ps(self, weight):
        w = min(self.psnames, key=lambda k: abs(int(k) - int(weight)))
        return self.psnames[w]


class Page:
    def __init__(self, ir, index, title=None):
        self.ir = ir
        self.index = index                      # 0부터
        self.no = index + 1                     # 쪽번호 1부터
        self.title = title or ir.get('name')
        fw, fh = ir['frame']['w'], ir['frame']['h']
        self.ox = (TRIM_W - fw * MM_PER_PX) / 2.0
        self.oy = (TRIM_H - fh * MM_PER_PX) / 2.0
        self.fw, self.fh = fw, fh

    def mx(self, px): return px * MM_PER_PX + self.ox
    def my(self, px): return px * MM_PER_PX + self.oy
    def ml(self, px): return px * MM_PER_PX          # 길이


def build_items(page: Page, pal: Palette, rep: dict):
    ir = page.ir
    items = []
    use = rep.setdefault('colors', {})

    def swatch(hexv, where):
        hexv = hexv.upper()
        ent = pal.swatch_for(hexv)
        rec = use.setdefault(hexv, {'count': 0, 'swatch': None, 'fit': None, 'where': set()})
        rec['count'] += 1
        rec['where'].add(where)
        if ent:
            rec['swatch'], rec['fit'], rec['note'] = ent['swatch'], ent['fit'], ent.get('비고', '')
            return ent['swatch']
        rec['swatch'], rec['fit'], rec['note'] = pal.nearest(hexv), '대응없음', '팔레트에 없음 — 가장 가까운 견본으로 임시 대체'
        rep.setdefault('unmapped', set()).add(hexv)
        return rec['swatch']

    merged = ([('box', b) for b in ir['boxes']] + [('run', r) for r in ir['runs']])
    merged.sort(key=lambda t: t[1]['z'])

    for kind, v in merged:
        if kind == 'box':
            x, y, w, h = v['x'], v['y'], v['w'], v['h']
            if v['type'] == 'fill':
                if v.get('isRoot') and v['color'].upper() == '#FFFFFF':
                    rep.setdefault('skipped', []).append('지면 전체 흰 바탕 — 종이색이므로 생략')
                    continue
                # 재단까지 닿는 면은 재단선 밖 3mm 까지 늘린다
                bl = {'l': x <= EDGE_TOL_PX, 't': y <= EDGE_TOL_PX,
                      'r': x + w >= page.fw - EDGE_TOL_PX, 'b': y + h >= page.fh - EDGE_TOL_PX}
                X, Y = page.mx(x), page.my(y)
                W, H = page.ml(w), page.ml(h)
                if bl['l']: X -= BLEED + page.ox; W += BLEED + page.ox
                if bl['t']: Y -= BLEED + page.oy; H += BLEED + page.oy
                if bl['r']: W += BLEED + page.ox
                if bl['b']: H += BLEED + page.oy
                if any(bl.values()):
                    rep.setdefault('bleed', []).append(
                        '%s %s → 재단 밖 3mm 연장' % (v['tag'], ''.join(k for k, s in bl.items() if s)))
                items.append(['R', num(X), num(Y), num(W), num(H),
                              swatch(v['color'], '면'), num(v.get('alpha', 1), 3)])
            else:
                t = v['thickness']
                side = v['side']
                solid = v['style'] in ('solid', 'double', 'groove', 'ridge', 'inset', 'outset')
                if solid:
                    if side == 'top':    bx, by, bw, bh = x, y, w, t
                    elif side == 'bottom': bx, by, bw, bh = x, y + h - t, w, t
                    elif side == 'left': bx, by, bw, bh = x, y, t, h
                    else:                bx, by, bw, bh = x + w - t, y, t, h
                    items.append(['R', num(page.mx(bx)), num(page.my(by)),
                                  num(page.ml(bw)), num(page.ml(bh)),
                                  swatch(v['color'], '괘선'), num(v.get('alpha', 1), 3)])
                else:
                    tm = page.ml(t)
                    if side == 'top':      p1, p2 = (x, y + t / 2), (x + w, y + t / 2)
                    elif side == 'bottom': p1, p2 = (x, y + h - t / 2), (x + w, y + h - t / 2)
                    elif side == 'left':   p1, p2 = (x + t / 2, y), (x + t / 2, y + h)
                    else:                  p1, p2 = (x + w - t / 2, y), (x + w - t / 2, y + h)
                    dash = [0, tm * 2] if v['style'] == 'dotted' else [tm * 3, tm * 2]
                    items.append(['L', num(page.mx(p1[0])), num(page.my(p1[1])),
                                  num(page.mx(p2[0])), num(page.my(p2[1])),
                                  swatch(v['color'], '점선'), num(tm, 4),
                                  [num(d, 4) for d in dash]])
        else:
            size_pt = v['fontSize'] * 0.75
            tracking = int(round(v['letterSpacing'] / v['fontSize'] * 1000)) if v['fontSize'] else 0
            items.append(['T', num(page.mx(v['x'])), num(page.my(v['top'] + v['toBaseline'])),
                          v['text'], pal.ps(v['weight']), num(size_pt, 2), tracking,
                          swatch(v['color'], '글자'), num(v.get('alpha', 1), 3),
                          num(page.ml(v['w']))])
            rep.setdefault('sizes', {}).setdefault(
                (num(size_pt, 2), pal.ps(v['weight'])), 0)
            rep['sizes'][(num(size_pt, 2), pal.ps(v['weight']))] += 1
    return items


def jsx_item(it):
    if it[0] == 'R':
        return '["R",%s,%s,%s,%s,%s,%s]' % (it[1], it[2], it[3], it[4], esc(it[5]), it[6])
    if it[0] == 'L':
        return '["L",%s,%s,%s,%s,%s,%s,[%s]]' % (
            it[1], it[2], it[3], it[4], esc(it[5]), it[6], ','.join(str(d) for d in it[7]))
    return '["T",%s,%s,%s,%s,%s,%s,%s,%s,%s]' % (
        it[1], it[2], esc(it[3]), esc(it[4]), it[5], it[6], esc(it[7]), it[8], it[9])


HEADER = r'''﻿/*
 * %(name)s — 클로드 디자인 캔버스 → Illustrator 변환본
 * 자동 생성: %(when)s  (ir_to_jsx.py)
 * 손으로 고치지 말 것. 캔버스를 고치고 다시 생성한다.
 *
 * 면 %(pages)d개 · 1px = 0.75pt (96dpi) · 재단 210x297mm · 재단여백 3mm
 */
var __here = null;
try { if ($.fileName) __here = File($.fileName).parent; } catch (e) {}
var __tpl = __here ? File(__here + "/guidebook-A4-template.jsx") : null;
if (__tpl && !__tpl.exists && __here.parent) {
  var __up = File(__here.parent + "/guidebook-A4-template.jsx");
  if (__up.exists) { __tpl = __up; }
}
if (!__tpl || !__tpl.exists) {
  alert("guidebook-A4-template.jsx \uB97C \uCC3E\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.\n"
      + "\uC774 \uC2A4\uD06C\uB9BD\uD2B8\uC640 \uAC19\uC740 \uD3F4\uB354\uC5D0 \uB450\uC138\uC694.");
  throw new Error("template not found");
}
$.evalFile(__tpl);

/* 줄 길이 맞추기.
 * 꺼두면 Pretendard 본래 자간으로 흐른다(권장).
 * 켜면 각 줄이 캔버스에서 잰 폭과 같아지도록 자간을 미세 조정한다.
 * Illustrator 의 폭 측정 기준이 브라우저와 달라 과보정될 수 있으니,
 * 줄 끝이 눈에 띄게 어긋날 때만 켠다. */
var FIT_LINE_WIDTH = %(fit)s;

function draw(lay, items) {
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    if (it[0] == "R") {
      GB.rect(lay, it[1], it[2], it[3], it[4], it[5], it[6]);
    } else if (it[0] == "L") {
      GB.line(lay, it[1], it[2], it[3], it[4], it[5], it[6], it[7]);
    } else {
      GB.text(lay, it[1], it[2], it[3], {
        font: it[4], size: it[5], tracking: it[6],
        swatch: it[7], opacity: it[8],
        targetW: FIT_LINE_WIDTH ? it[9] : 0
      });
    }
  }
}

GB.begin({ pages: %(pages)d, cols: %(cols)d });
'''

FOOTER = '''
%(save)s
var __w = GB.warnings();
if (__w.length) {
  $.writeln("\\u2500 \\uACBD\\uACE0 " + __w.length + "\\uAC74 \\u2500");
  for (var i = 0; i < __w.length; i++) $.writeln("  " + __w[i]);
}
$.writeln("\\uC644\\uB8CC: %(name)s");
'''


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ir', nargs='+', required=True)
    ap.add_argument('--palette', default=os.path.join(os.path.dirname(__file__), 'palette.json'))
    ap.add_argument('--out', required=True)
    ap.add_argument('--ai', default=None)
    ap.add_argument('--pdf', default=None)
    ap.add_argument('--name', default=None)
    ap.add_argument('--titles', default=None, help='쉼표로 구분한 면 이름')
    ap.add_argument('--allow-unmapped', action='store_true')
    ap.add_argument('--fit-width', action='store_true', help='자간으로 줄 길이를 캔버스와 강제로 맞춘다')
    ap.add_argument('--items-json', default=None, help='검증용 — 실제로 Illustrator 에 넘기는 수치를 JSON 으로도 쓴다')
    a = ap.parse_args()

    pal = Palette(a.palette)
    titles = a.titles.split(',') if a.titles else []
    pages = []
    for i, p in enumerate(a.ir):
        ir = json.load(open(p, encoding='utf-8'))
        pages.append(Page(ir, i, titles[i].strip() if i < len(titles) else None))

    rep = {}
    blocks = []
    for pg in pages:
        items = build_items(pg, pal, rep)
        blocks.append((pg, items))

    unmapped = sorted(rep.get('unmapped', set()))
    if unmapped and not a.allow_unmapped:
        print('대응되는 CMYK 견본이 없는 색이 있습니다. palette.json 의 map 에 추가하세요:', file=sys.stderr)
        for h in unmapped:
            print('  %s  (가장 가까운 견본: %s)' % (h, pal.nearest(h)), file=sys.stderr)
        sys.exit(3)

    name = a.name or os.path.splitext(os.path.basename(a.out))[0]
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    cols = min(len(pages), 6)
    out = [HEADER % {'name': name, 'when': datetime.datetime.now().strftime('%Y-%m-%d %H:%M'),
                     'pages': len(pages), 'cols': cols,
                     'fit': 'true' if a.fit_width else 'false'}]
    for pg, items in blocks:
        out.append('\n/* ---- %d. %s ---- */' % (pg.no, pg.title))
        out.append('GB.page(%d);' % pg.index)
        out.append('GB.guides(%d);' % pg.no)
        out.append('var L%d = GB.layer(%s);' % (pg.no, esc('%02d %s' % (pg.no, pg.title))))
        out.append('draw(L%d, [' % pg.no)
        out.append(',\n'.join(jsx_item(it) for it in items))
        out.append(']);')
        out.append('L%d.zOrder(ZOrderMethod.SENDTOBACK);' % pg.no)

    def outpath(v):
        # 상대경로는 .jsx 가 놓인 폴더 기준으로 런타임에 푼다 — 다른 PC 에서도 돈다
        if not v:
            return 'null'
        if os.path.isabs(v):
            return esc(v)
        return '(__here + %s)' % esc('/' + v.lstrip('./'))

    save = ''
    if a.ai or a.pdf:
        save = 'GB.save(%s, %s);' % (outpath(a.ai), outpath(a.pdf))
    out.append(FOOTER % {'save': save, 'name': name})

    with open(a.out, 'w', encoding='utf-8') as f:
        f.write('\n'.join(out))

    if a.items_json:
        json.dump([{'page': pg.no, 'title': pg.title, 'ox': pg.ox, 'oy': pg.oy,
                    'fw': pg.fw, 'fh': pg.fh, 'items': items} for pg, items in blocks],
                  open(a.items_json, 'w', encoding='utf-8'), ensure_ascii=False)

    write_report(a.out + '.report.md', name, blocks, rep, pal)
    n_it = sum(len(i) for _, i in blocks)
    print('%s: 면 %d · 객체 %d · 색 %d종 → %s' % (name, len(pages), n_it, len(rep.get('colors', {})), a.out))
    approx = [h for h, v in rep.get('colors', {}).items() if v['fit'] != '정확']
    if approx:
        print('  확인 필요한 색: ' + ', '.join('%s→%s(%s)' % (h, rep['colors'][h]['swatch'], rep['colors'][h]['fit'])
                                             for h in approx))


def write_report(path, name, blocks, rep, pal):
    L = ['# %s — 변환 보고' % name, '',
         '생성 %s' % datetime.datetime.now().strftime('%Y-%m-%d %H:%M'), '',
         '## 면', '',
         '판형 기준 여백: 위 13.3 / 아래 13.0 / 제본쪽 14.7 / 바깥쪽 16.4mm.',
         '홀수 쪽은 오른쪽 면(제본 왼쪽), 짝수 쪽은 왼쪽 면(제본 오른쪽)이다.', '',
         '| 쪽 | 이름 | 객체 | 기준 여백 좌/우 | 글자 실측 좌/우 | 판정 |',
         '|---|---|---|---|---|---|']
    for pg, items in blocks:
        odd = pg.no % 2 == 1
        inner, outer = 14.7, 16.4
        left, right = (inner, outer) if odd else (outer, inner)
        side = '오른쪽 면' if odd else '왼쪽 면'
        txt = [it for it in items if it[0] == 'T']
        if pg.no == 1:
            tl = min((it[1] for it in txt), default=0)
            tr = TRIM_W - max((it[1] + it[9] for it in txt), default=TRIM_W)
            L.append('| %d | %s | %d | 표지 — 좌우 대칭 | %.1f / %.1f mm | 표지는 제본쪽/바깥쪽 규칙 적용 안 함 |'
                     % (pg.no, pg.title, len(items), tl, tr))
            continue
        if txt:
            ml = min(it[1] for it in txt)
            mr = TRIM_W - max(it[1] + it[9] for it in txt)
            ok = '맞음' if (abs(ml - left) < 1.2 and abs(mr - right) < 1.2) else \
                 ('좌우 뒤바뀜 — 면 방향 확인' if (abs(ml - right) < 1.2 and abs(mr - left) < 1.2) else '기준과 다름')
            meas = '%.1f / %.1f mm' % (ml, mr)
        else:
            meas, ok = '—', '—'
        L.append('| %d | %s | %d | %.1f / %.1f mm (%s) | %s | %s |'
                 % (pg.no, pg.title, len(items), left, right, side, meas, ok))
    L += ['', '## 색 대응', '', '| 캔버스 HEX | CMYK 견본 | 정확도 | 쓰임 | 비고 |', '|---|---|---|---|---|']
    for h, v in sorted(rep.get('colors', {}).items(), key=lambda kv: -kv[1]['count']):
        s = pal.swatches.get(v['swatch'], {})
        cm = 'C%s M%s Y%s K%s' % (s.get('c'), s.get('m'), s.get('y'), s.get('k'))
        L.append('| %s | %s (%s) | %s | %s ×%d | %s |' %
                 (h, v['swatch'], cm, v['fit'], '·'.join(sorted(v['where'])), v['count'], v.get('note', '')))
    bad = [h for h, v in rep.get('colors', {}).items() if v['fit'] in ('근사', '미대응', '대응없음')]
    L += ['', '### 확인이 필요한 색', '']
    L += ['- 없음'] if not bad else ['- `%s` → %s (%s) — %s' % (h, rep['colors'][h]['swatch'],
                                                               rep['colors'][h]['fit'], rep['colors'][h].get('note', ''))
                                     for h in bad]
    L += ['', '## 글자 크기', '', '| pt | 폰트 | 줄 수 |', '|---|---|---|']
    for (pt, ps), n in sorted(rep.get('sizes', {}).items(), key=lambda kv: -kv[0][0]):
        L.append('| %s | %s | %d |' % (pt, ps, n))
    if rep.get('bleed'):
        L += ['', '## 재단 밖으로 늘린 요소', ''] + ['- %s' % s for s in sorted(set(rep['bleed']))]
    if rep.get('skipped'):
        L += ['', '## 생략', ''] + ['- %s' % s for s in sorted(set(rep['skipped']))]
    open(path, 'w', encoding='utf-8').write('\n'.join(L) + '\n')


if __name__ == '__main__':
    main()
