#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
extend_palette.py — 추출한 IR 들에 쓰인 HEX 중 대응표에 없는 색을 찾아
CMYK 견본을 새로 만들어 palette.json 에 채워 넣는다.

    python3 extend_palette.py --ir <ir디렉터리> --palette palette.json [--svg <에셋디렉터리>] [--dry]

CMYK 산출 규칙(자동 변환에 맡기지 않고 여기서 못박는다)
  · 어두운 무채색(채널 최대-최소 ≤ 20, 최대 < 204) → 먹 단색. 리치 블랙을 만들지 않는다.
  · 그 밖에는 C=1-R, M=1-G, Y=1-B.
  · 그 중 최솟값이 0.4를 넘으면(어두운 색) 그 60%를 먹으로 빼내 4도 겹침을 줄인다.
새 견본은 전부 global swatch 로 들어가므로, 값이 마음에 안 들면 견본 하나만 고치면
그 색을 쓴 요소가 모두 따라온다.
"""
import argparse, collections, colorsys, glob, io, json, os, re, sys

SVG_COLOR = re.compile(r'(?:fill|stroke)\s*[:=]\s*["\']?(#[0-9A-Fa-f]{6})')

# 기존 견본으로 충분히 설명되는 색은 새 견본을 만들지 않고 그쪽에 붙인다
TO_SWATCH = {
    '#B4231F': ('강조 빨강',      '경고 빨강. 견본이 조금 더 밝다'),
    '#1E6B4F': ('초록',          '초록 글자'),
    '#5B3E8E': ('보라',          '보라 글자'),
    '#4A3B7A': ('보라',          '보라 글자(조금 더 진함)'),
    '#B0601A': ('주황',          '갈색 기운 주황 글자'),
    '#064A96': ('페이지 제목 블루', '파란 글자. 견본이 조금 더 가라앉는다'),
    '#000000': ('제목 K100',       'QR 의 검정. 먹 단색이라 QR 에 가장 좋다'),
    '#F5D824': ('노랑',            '로고 노랑. 기준 파일 노랑과 사실상 같은 색'),
}

# 자동 작명으로는 뜻이 안 사는 색은 이름을 직접 준다
NAME_OVERRIDE = {
    '#113569': '김반장 로고 남색',
}

HUES  = [(20,'빨강'),(45,'주황'),(70,'노랑'),(160,'초록'),(195,'청록'),
         (250,'블루'),(290,'보라'),(340,'자주'),(361,'빨강')]
SHORT = {'빨강':'적','주황':'황','노랑':'황','초록':'녹','청록':'청','블루':'청','보라':'자','자주':'적'}

NEUTRAL_SPAN = 20     # 0~255. 이 안쪽이면 무채색으로 본다
NEUTRAL_MAX  = 204    # 0~255. 이보다 밝으면 옅은 기운을 살린다


def ints(h):
    return [int(h[i:i+2], 16) for i in (1, 3, 5)]


def to_cmyk(hex_):
    R, G, B = ints(hex_)
    if (max(R, G, B) - min(R, G, B)) <= NEUTRAL_SPAN and max(R, G, B) < NEUTRAL_MAX:
        return 0, 0, 0, round((1 - max(R, G, B) / 255) * 100)
    c, m, y = 1 - R / 255, 1 - G / 255, 1 - B / 255
    k = min(c, m, y)
    if k > 0.4:
        k *= 0.6
        c, m, y = [(v - k) / (1 - k) for v in (c, m, y)]
    else:
        k = 0.0
    return tuple(round(v * 100) for v in (c, m, y, k))


def name_of(hex_):
    R, G, B = ints(hex_)
    h, s, v = colorsys.rgb_to_hsv(R / 255, G / 255, B / 255)
    h *= 360
    tone = '아주 옅은' if v > 0.93 else '옅은' if v > 0.80 else '중간' if v > 0.55 else '진한'
    pale = v > 0.90
    if s < (0.02 if pale else 0.06):
        return tone + ' 회색'
    fam = next(n for lim, n in HUES if h < lim)
    if fam in ('빨강', '주황') and v < 0.55 and s < 0.6:
        fam = '갈색'
    elif not pale and s < 0.18:
        fam = '회' + SHORT[fam]
    return '%s %s' % (tone, fam)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ir', required=True, help='*.ir.json 이 든 디렉터리')
    ap.add_argument('--svg', default=None, help='벡터 에셋(*.svg)이 든 디렉터리. 그림 안의 색도 함께 본다')
    ap.add_argument('--palette', required=True)
    ap.add_argument('--dry', action='store_true', help='저장하지 않고 보기만')
    a = ap.parse_args()

    pal = json.load(open(a.palette, encoding='utf-8'))
    m = pal['map']

    tot, uses = collections.Counter(), {}
    files = sorted(glob.glob(os.path.join(a.ir, '*.ir.json')))
    if not files:
        sys.exit('IR 파일이 없습니다: ' + a.ir)
    for f in files:
        for c in json.load(open(f, encoding='utf-8'))['colors']:
            tot[c['hex']] += c['count']
            uses.setdefault(c['hex'], set()).update(c['uses'])

    if a.svg:
        for f in sorted(glob.glob(os.path.join(a.svg, '*.svg'))):
            t = io.open(f, encoding='utf-8', errors='replace').read()
            for h in set(x.upper() for x in SVG_COLOR.findall(t)):
                tot[h] += 1
                uses.setdefault(h, set()).add('그림:' + os.path.basename(f)[:8])

    new = sorted([h for h in tot if h not in m and h not in TO_SWATCH], key=lambda h: -tot[h])
    used = {s['name'] for s in pal['swatches']}
    rows = []
    for hex_ in new:
        cmyk = to_cmyk(hex_)
        # 먹 단색으로 떨어진 색은 이름도 회색으로 맞춘다
        base = NAME_OVERRIDE.get(hex_) or name_of(hex_)
        if hex_ not in NAME_OVERRIDE and cmyk[0] == cmyk[1] == cmyk[2] == 0 and '회색' not in base:
            base = base.split(' ', 1)[0] if ' ' not in base else base.rsplit(' ', 1)[0] + ' 회색'
        nm = base; i = 2
        while nm in used:
            nm = '%s %d' % (base, i); i += 1
        used.add(nm)
        c, mm, y, k = cmyk
        pal['swatches'].append({'name': nm, 'c': c, 'm': mm, 'y': y, 'k': k,
                                '용도': '캔버스 신규 (%s)' % hex_})
        m[hex_] = {'swatch': nm, 'fit': '신규',
                   '비고': '기준 파일에 없던 색. CMYK 는 규칙으로 뽑은 값이라 확인이 필요하다'}
        rows.append((hex_, tot[hex_], nm, (c, mm, y, k), sorted(uses[hex_])[:3]))

    for hex_, (sw, note) in TO_SWATCH.items():
        if hex_ in tot and (hex_ not in m or m[hex_].get('fit') != '정확'):
            m[hex_] = {'swatch': sw, 'fit': '근사', '비고': note}

    pal['_cmyk규칙'] = (
        '기준 파일에 없던 색의 CMYK 산출 규칙 — 어두운 무채색(채널 최대-최소 %d 이하, 최대 %d 미만)은 먹 단색, '
        '그 밖에는 C=1-R, M=1-G, Y=1-B 로 잡고 네 값의 최솟값이 0.4를 넘으면 그 60%%를 먹으로 빼낸다. '
        '견본은 모두 global swatch 라 값 하나만 고치면 그 색을 쓴 요소가 모두 따라온다.'
        % (NEUTRAL_SPAN, NEUTRAL_MAX))

    if not a.dry:
        json.dump(pal, open(a.palette, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

    print('캔버스 색 %d종 · 신규 견본 %d종%s\n' % (len(tot), len(rows), ' (저장 안 함)' if a.dry else ''))
    for hex_, n, nm, (c, mm, y, k), u in rows:
        print('  %-8s %4d  %-14s C%-3d M%-3d Y%-3d K%-3d  %s' % (hex_, n, nm, c, mm, y, k, ', '.join(u)))


if __name__ == '__main__':
    main()
