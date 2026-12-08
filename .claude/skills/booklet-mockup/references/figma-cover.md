# Figma 표지 목업 레시피

책자 PDF 표지 → Figma 중철 책자 커버 컴포넌트 + 인스턴스.

## 대상 파일

가이드북 표지·썸네일은 **전용 파일 하나에 모은다.** Figma 「김반장」 폴더의 파일이다.

| 항목 | 값 |
|------|-----|
| fileKey | `MMraO2qJEX4CENJyxFcAaj` |
| 파일명 | KBZ · 가이드북 표지 & 썸네일 |
| 마스터 페이지 | `컴포넌트 · 마스터` (파일의 첫 페이지) |
| 마스터 | 컴포넌트 `KBZ / Mockup · 책자 커버 (가이드북 · 중철)` — 페이지 직속 |
| 산출물 페이지 | `가이드북 랜딩페이지 소스 모음` — **책자마다 새 페이지를 만들지 않는다.** 모든 책자가 이 페이지 하나에 섹션으로 쌓인다 |
| 파일 썸네일 | `컴포넌트 · 마스터` 페이지 좌상단 프레임 `파일 썸네일 · 1600×960` — **지우거나 옮기지 않는다** |

**노드 ID로 찾지 말고 이름으로 찾는다.** ID는 재생성 시 바뀐다.

마스터는 첫 페이지에 있고 `use_figma` 는 매 호출마다 첫 페이지에서 시작하므로,
마스터 조회는 페이지 전환 없이 `figma.currentPage.findAllWithCriteria` 로 바로 된다.
그 뒤 `가이드북 랜딩페이지 소스 모음` 페이지를 **이름으로 찾아** `await figma.setCurrentPageAsync(page)`
로 옮겨 작업한다. 페이지 전환은 한 호출에 한 번만 한다.

### 책자 페이지 구성 — 섹션 하나에 모은다

산출물을 페이지에 흩어놓지 않는다. **책자마다 SECTION 하나**를 만들고 그 안에 전부 넣는다.
면은 `#FAFBFC`.

**섹션 이름은 `[순번] 표지제목`** 이다. 예: `[01] 건설업 노무관리 가이드북`

| 부분 | 규칙 |
|------|------|
| 순번 | 이 파일에 쌓인 책자 섹션 순서대로 `01`, `02`, `03`… 2자리 0채움. VOL 시리즈 번호와는 무관 |
| 표지제목 | 컴포넌트의 `Title` 프로퍼티 기본값. **줄바꿈은 공백으로 바꾼다** (`건설업\n노무관리 가이드북` → `건설업 노무관리 가이드북`) |

순번과 세로 위치는 새 섹션을 만들기 전에 **기존 섹션에서 계산**한다.
섹션은 `x = 0` 에 두고 위에서 아래로 240 간격으로 쌓는다.

```js
const sections = page.children.filter(c => c.type === 'SECTION');
const seq = String(sections.length + 1).padStart(2, '0');
const title = CONTENT.title.replace(/\s*\n\s*/g, ' ').trim();
sec.name = `[${seq}] ${title}`;
sec.x = 0;
sec.y = sections.length
  ? Math.max(...sections.map(s => s.y + s.height)) + 240
  : 0;
```

| 항목 | 규격 |
|------|------|
| 표지 컴포넌트 | 400×558 — 마스터 복제본, 이름 `KBZ / Mockup · 책자 커버 — <책자명>` |
| 썸네일 | 프레임 `썸네일 · 1440×850`, 면은 `surface/mockup-stage`, 그 안에 표지 인스턴스 **500×697** @ (470, 76) — `rescale` 로 키우고 가운데 정렬. 랜딩 `.wb-cover` 이미지가 여기서 나온다 |
| 펼침면 슬라이드 | `slide<n> · <쪽>` 1065×750 프레임 3개 — `scripts/pdf_booklet.py` 로 만든 PNG 를 `upload_assets` 로 채운다 |
| 안내 이미지 | 프레임 `안내 이미지 · 1519×676` — 섹션 A 를 닫는 손실 시나리오. 랜딩 `.wb-info` 이미지가 여기서 나온다 |

섹션 안 배치 (padding 80, 가로 간격 80):

```
[순번] 표지제목  (SECTION 3515×2090, fill #FAFBFC)
├ 머리말 32 Bold + 부제 15 Regular            (80, 80) / (80, 128)
├ 「표지 컴포넌트 400×558」 라벨 + 컴포넌트      (80, 210) / (80, 244)
├ 「썸네일 …」 라벨 + 썸네일 프레임               (560, 210) / (560, 244)
├ 「웹 슬라이드 펼침면 …」 라벨 + 캡션 + 슬라이드   (80, 1204) / 슬라이드 y = 1260
│  슬라이드 x = 80 · 1225 · 2370
└ 「안내 이미지 …」 라벨 + 안내 이미지 프레임       (80, 2170) / (80, 2204)
```

썸네일 프레임은 kbz.co.kr 랜딩 화면과 같은 크기다. 랜딩 배경 스크린샷은 UI 파일
(`QD2Av2gkDSmkL7Lxaxofgj` · `KBZ 화면 시안`)에만 있고 플러그인 API 로는 파일 간 복사가
안 되므로, 배경은 **`surface/mockup-stage` 단색**으로 둔다. 실제 랜딩 배경이 필요하면
사람이 Figma 에서 붙여넣는다.

### 파일 썸네일

파일 목록에서 무슨 파일인지 바로 알아보도록 `컴포넌트 · 마스터` 페이지에 썸네일 프레임을 둔다.

- 프레임 `파일 썸네일 · 1600×960`, 위치 `(0, -1240)` — 첫 페이지의 **좌상단 최상위 프레임**
- 표지 밴드와 같은 네이비 그라디언트 + sheen, 흰색으로 반전한 김반장 로고, 마스터 인스턴스 452px
- Figma 는 첫 페이지의 좌상단 프레임을 기본 썸네일로 쓴다. 확실히 하려면 사람이
  그 프레임에서 우클릭 → **Set as thumbnail** 을 한 번 눌러 고정한다

`figma.setFileThumbnailNodeAsync` 는 타이핑에는 있지만 **MCP 환경에서 `not a supported API`
로 거부된다.** 자동 지정은 시도하지 않는다 — 실패하면 그 호출 이전 변경까지 전부 롤백된다.

### Figma 는 이미지만, 글은 HTML 로

**카피 블록을 Figma 에 만들지 않는다.** 글은 `landing/<책자>.html` 한 곳에서만 관리한다.
두 군데 두면 어느 쪽이 최신인지 매번 확인해야 한다. Figma 섹션이 내놓는 것은 **이미지 세 종류**다.

| 랜딩 자리 | Figma 출처 | 파일명 |
|-----------|-----------|--------|
| `.wb-cover` | 프레임 `썸네일 · 1440×850` | `images/cover.png` |
| `.wb-info` | 프레임 `안내 이미지 · 1519×676` | `images/info.png` |
| `.wb-slider` | 프레임 `slide1~3 · <쪽>` | `images/preview-1~3.png` |

### 안내 이미지 — 섹션 A 를 닫는 손실 시나리오

운영 1호의 `info.jpg` 와 같은 역할이다. 체크리스트 다음 손실 문단을 **그림 한 장으로 다시 보여준다.**

**고정되는 것은 이미지 크기와 톤뿐이다.** 안쪽 구성은 그 책자 콘텐츠에 맞춰 새로 짠다.

| 고정 | 값 |
|------|-----|
| 캔버스 | **1519×676** — 운영 1호 `info.jpg` 와 같은 카드 이미지 크기. 바꾸지 않는다 |
| 바탕 | `#FEF7E8` (경고 톤 — 표지 네이비와 일부러 다르게 간다) |
| 카드 면 | 작년 `#FEF2C8`, 올해 `#FAE0C0` — 단계가 갈수록 진해진다 |
| 강조색 | `#E8400A` — 머리말 핵심어, 올해 라벨, 마지막 한 단어에만 쓴다 |
| 글자 | 머리말 32 Medium + 44 Bold, 카드 라벨 20 Bold · 본문 28 Bold, 맺음 30 Bold |

**그릴 장면은 「작년 기준만 아는 담당자」다.** 숫자를 늘어놓지 말고
*작년 기준으로 일하다 올해 바뀐 걸 뒤늦게 아는 순간*을 보여준다.
2027년판 구성이 기본형이다.

```
┌──────────────────┬──────────────────────────────────────┐
│ 3D 카툰 일러스트   │ 「<작년>년 기준은 알고 있는데」   32 Medium │
│ 560×560 @ (70,58)│ 「<올해>년 기준은 모르고 있다면」 44 Bold  │
│                  │ ┌ 작년 카드 — 라벨 + 바뀌기 전 기준 ┐     │
│                  │ └ 올해 카드 — 라벨 + 바뀐 기준     ┘     │
│                  │ 맺음 한 줄 — 모르고 지나가면 생기는 것   │
└──────────────────┴──────────────────────────────────────┘
오른쪽 단 x 680, 폭 759 / 카드 y 266 · 392, 높이 106, radius 10
```

**일러스트는 `generate_image` 로 만든다** (Figma AI 크레딧 소모 — 쓰고 나면 사용자에게 알린다).

- 프롬프트에 **배경색을 캔버스 색 그대로 박는다** (`plain flat background color #FEF7E8`).
  안 박으면 흰 네모가 캔버스 위에 떠 보인다
- **글자를 넣지 말라고 명시한다** — `no text, no letters, no numbers, no words anywhere`.
  모델이 넣는 한글은 거의 깨진다
- 3D 카툰(Pixar 풍), 책상에 앉아 당황한 표정, 서류가 날리고 머리 위에 느낌표 — 운영 1호의 삽화 톤과 같다
- 생성된 노드의 `fills[0].imageHash` 를 꺼내 안내 이미지 안 프레임의 `IMAGE` fill 로 옮기고,
  생성 노드는 지운다. 파일에 떠돌이 프레임을 남기지 않는다

`setRangeFills` 로 강조할 때 **인덱스를 세지 말고 `characters.indexOf(단어)` 로 잡는다.**
한 칸씩 밀려 엉뚱한 글자가 물든다.

- **본문 카피와 같은 변화를 쓴다.** 섹션 A 도입에서 제일 앞에 둔 변경 하나를 그대로 가져온다
- 금액·요율은 여기서 써도 된다. **법 조문 번호는 여기서도 쓰지 않는다**
- 텍스트는 `lineHeight = 폰트 × 1.45`, **밴드 중심 y 에서 높이의 절반을 빼서** 올린다

### 이미지를 내려받아 미리보기에 넣는 경로

```
Figma 프레임  →  download_assets(fileKey, nodeId, png, scale 1)
              →  curl -f -L -o <파일>  (www.figma.com 허용 필요)
              →  landing/images/<파일>.png
```

`landing/images/` 는 `.gitignore` 에 있다. 커밋하지 않고 `SendUserFile` 로 보낸다.
`www.figma.com` 이 막혀 있으면 환경 네트워크 허용 목록에 추가한다 — 에셋 URL 이 그 호스트다.

### 다른 파일에 만들어야 할 때

이 표의 fileKey·페이지만 바꾼다. 마스터 컴포넌트와 `KBZ / Color` 토큰 7개
(`surface/base` `text/inverse` `primitive/navy/ink` `primitive/rust/600`
`surface/paper-blue` `surface/paper-peach` `text/paper-muted`)와 `surface/mockup-stage`
가 그 파일에 있어야 한다.
없으면 아래 「쓰는 토큰」 표의 값으로 먼저 만든다. 원본 UI 파일의 라이브러리는
**발행돼 있지 않아 `importComponentByKeyAsync` / `importVariableByKeyAsync` 가 실패한다** —
파일 간 복사가 필요하면 노드를 직렬화해 재생성하거나, 사람이 Figma 에서 복사·붙여넣기 한다.

UI 파일(`QD2Av2gkDSmkL7Lxaxofgj`)에는 다른 표지 형식도 있다 —
`KBZ / Mockup · 책자 커버 (중철)`(제목만), `KBZ / Mockup · 책자 커버 (세로)`(양장본).

## 마스터 구조

```
COMPONENT 400×558  (중철 제본 처리 + 그림자, radius 좌1/우3)
├ FRAME  표지 밴드        높이 230 (41%) · 네이비 그라디언트 · sheen 2개(ABSOLUTE)
│  ├ FRAME kicker        TEXT "kicker" + spacer + TEXT "year"
│  └ TEXT  title          36 Bold, 줄바꿈 유지
├ FRAME  일정 요약        padding 26 / 상단 22 · ← 그리드를 여기서 갈아끼운다
├ FRAME  spacer          FILL (세로)
├ FRAME  footer          Badge 박스 + 로고 블록
└ RECTANGLE × 7          ABSOLUTE — 접지·책배·스테이플 (z 최상단, 건드리지 않는다)
```

텍스트 프로퍼티 4개: `Kicker` `Year` `Title` `Badge` (이름 뒤 `#id` 는 런타임에 읽는다).
**일정 카드는 프로퍼티가 아니다.** 내용이 다르면 그리드를 다시 만들어야 한다.

## 쓰는 토큰

| 용도 | 토큰 |
|------|------|
| 밴드 그라디언트 | `#1D57B2` → `#184CA0` → `#0F3576` (raw — 그라디언트 스톱은 변수 바인딩 불가) |
| 카드 면 | `surface/paper-blue` `surface/paper-peach` |
| 날짜 숫자 | `primitive/navy/ink` `primitive/rust/600` |
| 설명·태그라인 | `text/paper-muted` |
| 배지 테두리·로고 워드마크 | `primitive/navy/ink` |
| 밴드 텍스트 | `text/inverse` |
| 썸네일 배경(스테이지) | `surface/mockup-stage` `#E1EDF3` — 운영 `.wb-cover` 배경과 같은 값. 이음새가 보이지 않게 **반드시 일치시킨다** |

## 실행 코드

`use_figma` 한 번에 돌린다. `CONTENT` 만 PDF에서 뽑은 값으로 채운다.

```js
// ── 1. 이 책자의 내용 ───────────────────────────────────
const CONTENT = {
  name:   '2027 노무관리 가이드북',          // 컴포넌트 이름에 붙는다
  kicker: '연간 신고 기한부터 매달 반복 업무까지',
  year:   '2027년판',
  title:  '건설업\n노무관리 가이드북',
  badge:  '4대보험 · 퇴직공제 담당자 필독서',
  rows: [                                    // 비우면 그리드 없이 제목만 남는다
    { label: '상반기', fillSlots: true, items: [
      ['1/31', '중소기업 사업주 등급신고', 'blue'],
      ['2/15', '건설공사 기성실적 신고', 'peach'],
      ['3/31', '고용·산재보수총액 개산·확정보험료', 'peach'],
      ['4/15', '실적신고 재무제표(법인) 정산 착오자 변경', 'blue'],
      ['5/15', '자진신고 분할납부 2기', 'peach'],
      ['5/31', '실적신고 재무제표(개인)', 'blue'] ] },
    { label: '하반기', fillSlots: false, items: [   // 6칸 그리드에 좌측 정렬
      ['7/1',   '국민연금 기준소득월액 상·하한 조정', 'blue'],
      ['8/15',  '자진신고 분할납부 3기', 'blue'],
      ['11/15', '자진신고 분할납부 4기', 'blue'],
      ['12/31', '건강검진 마감', 'blue'] ] }
  ]
};
const TARGET_FRAME = null;   // 넣을 프레임 노드 ID. null 이면 보관함 옆에 둔다
const TARGET_W = 301;        // 그 프레임 안에서의 표시 폭

// ── 2. 준비 ─────────────────────────────────────────────
const cols = await figma.variables.getLocalVariableCollectionsAsync();
const vars = await Promise.all(cols.flatMap(c => c.variableIds).map(id => figma.variables.getVariableByIdAsync(id)));
const V = {}; for (const v of vars) if (v) V[v.name] = v;
const P = s => ({ family: 'Pretendard', style: s });
await Promise.all(['Regular','Medium','SemiBold','Bold'].map(w => figma.loadFontAsync(P(w))));
const paint = n => figma.variables.setBoundVariableForPaint({ type:'SOLID', color:{ r:0,g:0,b:0 } }, 'color', V[n]);
const fill = (n, c) => { n.fills = [paint(c)]; return n; };
const AL = (d, p) => figma.createAutoLayout(d, p || {});
const spacer = () => { const f = figma.createFrame(); f.fills = []; f.name = 'spacer'; f.resize(8,1); return f; };
const TXT = (chars, size, weight, token, lh) => {
  const t = figma.createText();
  t.fontName = P(weight); t.characters = chars; t.fontSize = size;
  t.lineHeight = { unit:'PERCENT', value: lh || 140 };
  t.letterSpacing = { unit:'PERCENT', value: -1 };
  t.fills = [paint(token)]; t.textAutoResize = 'WIDTH_AND_HEIGHT';
  t.name = chars.split('\n')[0].slice(0,16); return t;
};

// ── 3. 마스터 복제 ──────────────────────────────────────
const master = figma.currentPage
  .findAllWithCriteria({ types: ['COMPONENT'] })
  .find(c => c.name === 'KBZ / Mockup · 책자 커버 (가이드북 · 중철)');
if (!master) return { error: '마스터 컴포넌트를 찾지 못했습니다' };

const comp = master.clone();
comp.name = 'KBZ / Mockup · 책자 커버 — ' + CONTENT.name;
master.parent.appendChild(comp);
comp.x = master.x; comp.y = master.y;   // 보관함이 오토레이아웃이면 무시된다

// 텍스트 프로퍼티는 '기본값'을 고쳐야 반영된다 (characters 직접 수정 아님)
const defs = comp.componentPropertyDefinitions;
const propOf = base => Object.keys(defs).find(k => k.split('#')[0] === base);
for (const [base, value] of [['Kicker', CONTENT.kicker], ['Year', CONTENT.year],
                             ['Title', CONTENT.title],  ['Badge', CONTENT.badge]]) {
  const key = propOf(base);
  if (key) comp.editComponentProperty(key, { defaultValue: value });
}

// ── 4. 일정 그리드 교체 ─────────────────────────────────
const body = comp.query('FRAME[name="일정 요약"]').first();
for (const id of body.children.map(c => c.id)) {
  const n = await figma.getNodeByIdAsync(id); if (n) n.remove();
}
const INNER = 400 - 26 * 2, GAP = 5, CARD_W = (INNER - GAP * 5) / 6;  // 6칸 고정 그리드
for (const row of CONTENT.rows) {
  body.appendChild(TXT(row.label, 11, 'Bold', 'primitive/navy/ink', 130));
  const r = AL('HORIZONTAL', { name: row.label });
  r.itemSpacing = GAP; r.fills = []; r.counterAxisAlignItems = 'MIN';
  body.appendChild(r); r.layoutSizingHorizontal = 'FILL';
  const made = [];
  for (const [d, desc, tone] of row.items) {
    const c = AL('VERTICAL', { name: 'card ' + d });
    c.paddingTop = 7; c.paddingBottom = 7; c.paddingLeft = 6; c.paddingRight = 5;
    c.itemSpacing = 4; c.cornerRadius = 3;
    fill(c, tone === 'peach' ? 'surface/paper-peach' : 'surface/paper-blue');
    c.appendChild(TXT(d, 12, 'Bold', tone === 'peach' ? 'primitive/rust/600' : 'primitive/navy/ink', 110));
    const ds = TXT(desc, 6.5, 'Regular', 'text/paper-muted', 142);
    c.appendChild(ds);
    r.appendChild(c);
    if (row.fillSlots) c.layoutSizingHorizontal = 'FILL';
    else { c.resize(CARD_W, c.height); c.layoutSizingHorizontal = 'FIXED'; }
    ds.textAutoResize = 'HEIGHT'; ds.layoutSizingHorizontal = 'FILL';
    made.push(c);
  }
  if (!row.fillSlots) { const s = spacer(); r.appendChild(s); s.layoutSizingHorizontal = 'FILL'; }
  const maxH = Math.max(...made.map(f => f.height));          // 카드 높이 통일
  r.resize(r.width, maxH); r.counterAxisSizingMode = 'FIXED';
  for (const f of made) f.layoutSizingVertical = 'FILL';
  const g = spacer(); g.resize(8, 7); body.appendChild(g); g.layoutSizingHorizontal = 'FILL';
}

// ── 5. 인스턴스 배치 ────────────────────────────────────
let placed = null;
const target = TARGET_FRAME ? await figma.getNodeByIdAsync(TARGET_FRAME) : null;
if (target) {
  const inst = comp.createInstance();
  inst.name = CONTENT.name + ' 표지';
  target.appendChild(inst);
  inst.rescale(TARGET_W / comp.width);        // resize 가 아니라 rescale — 글자까지 줄인다
  inst.x = Math.round((target.width  - inst.width)  / 2);
  inst.y = Math.round((target.height - inst.height) / 2);
  placed = { id: inst.id, w: Math.round(inst.width), h: Math.round(inst.height) };
}

await comp.screenshot({ scale: 2 });
return { createdNodeIds: [comp.id], componentId: comp.id, placed };
```

## 걸렸던 것

| 증상 | 원인 | 해결 |
|------|------|------|
| 인스턴스 축소 시 글자가 안 줄어듦 | `resize()` 는 오토레이아웃만 다시 흐르게 한다 | `rescale(비율)` |
| 컴포넌트 텍스트 수정이 안 먹음 | 프로퍼티에 바인딩된 노드 | `editComponentProperty(key, { defaultValue })` |
| `counterAxisAlignItems = 'STRETCH'` 거부 | 유효값은 MIN/MAX/CENTER/BASELINE | `'MIN'` + 자식 `layoutSizingVertical='FILL'` |
| INSTANCE_SWAP 기본값 거부 | 미발행 로컬 컴포넌트는 `.key` 가 비어 있을 수 있다 | 노드 **ID** 를 기본값으로 넣는다 |
| 높이가 고정돼 내용이 잘림 | `resize()` 는 세로도 FIXED 로 잠근다 | 뒤에 `primaryAxisSizingMode='AUTO'` 복구 |
