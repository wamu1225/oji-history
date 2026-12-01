// 記事本文に付随する自作SVG図のSSOT。React（ArticlePage.tsx）と prerender.ts が
// 同じHTML文字列を共有する（単一ソース化＝prerender-svg-guard対策）。
import { routeStops } from './route';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// 実座標地図：routeStops の緯度経度を正距円筒図法（経度をcos(緯度)で補正）で
// 平面に投影する。座標は施設の公表座標にもとづく概算であり、測量精度ではない
// 相対位置の目安（route.ts の注記を参照）。
function buildRouteMapSvg(): string {
  const R_EARTH_M = 111_320;
  const lat0 = routeStops.reduce((s, p) => s + p.lat, 0) / routeStops.length;
  const cosLat = Math.cos((lat0 * Math.PI) / 180);

  const toXY = (lat: number, lng: number) => ({
    x: lng * cosLat * R_EARTH_M,
    y: -lat * R_EARTH_M,
  });

  const pts = routeStops.map((s) => ({ ...s, ...toXY(s.lat, s.lng) }));
  const minX = Math.min(...pts.map((p) => p.x));
  const maxX = Math.max(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y));
  const maxY = Math.max(...pts.map((p) => p.y));

  const PAD = 30;
  const W = 300;
  const H = 340;
  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  const scale = Math.min((W - PAD * 2) / spanX, (H - PAD * 2 - 40) / spanY);

  const px = (x: number) => PAD + (x - minX) * scale;
  const py = (y: number) => PAD + (y - minY) * scale;

  const line = pts.map((p) => `${px(p.x).toFixed(1)},${py(p.y).toFixed(1)}`).join(' ');

  const dots = pts
    .map((p) => {
      const cx = px(p.x).toFixed(1);
      const cy = py(p.y).toFixed(1);
      const color = p.category === 'faith' ? '#8a4a2f' : '#35547a';
      return `<g>
        <circle cx="${cx}" cy="${cy}" r="11" fill="${color}" stroke="#fff" stroke-width="2" />
        <text x="${cx}" y="${cy}" font-size="12" font-weight="700" fill="#fff" text-anchor="middle" dominant-baseline="central">${p.order}</text>
      </g>`;
    })
    .join('\n');

  const legM = pts.map((p, i) =>
    i === 0 ? 0 : Math.round(Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) / 10) * 10,
  );
  const barMeters = 200;
  const barPx = barMeters * scale;
  const barX0 = PAD;
  const barY = H - 40;

  return `<figure class="fig fig--map">
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="oji-map-title oji-map-desc">
    <title id="oji-map-title">王子の見どころ6地点、実座標にもとづく位置関係図</title>
    <desc id="oji-map-desc">各地点の緯度経度から算出した相対位置を示す図。測量精度の地図ではなく、公表されている座標にもとづく概略図。番号は下の凡例と対応する。</desc>
    <polyline points="${line}" fill="none" stroke="#b5aa8f" stroke-width="2" stroke-dasharray="3 5" />
    ${dots}
    <g transform="translate(${W - 26}, 26)">
      <line x1="0" y1="16" x2="0" y2="0" stroke="#262420" stroke-width="2" marker-end="url(#oji-map-n-arrow)" />
      <text x="0" y="-4" font-size="13" text-anchor="middle" fill="#262420">N</text>
    </g>
    <g transform="translate(${barX0}, ${barY})">
      <line x1="0" y1="0" x2="${barPx.toFixed(1)}" y2="0" stroke="#262420" stroke-width="2" />
      <line x1="0" y1="-4" x2="0" y2="4" stroke="#262420" stroke-width="2" />
      <line x1="${barPx.toFixed(1)}" y1="-4" x2="${barPx.toFixed(1)}" y2="4" stroke="#262420" stroke-width="2" />
      <text x="${(barPx / 2).toFixed(1)}" y="16" font-size="11" text-anchor="middle" fill="#262420">${barMeters}m</text>
    </g>
    <defs>
      <marker id="oji-map-n-arrow" markerWidth="8" markerHeight="8" refX="4" refY="1" orient="auto">
        <path d="M0,8 L4,0 L8,8 Z" fill="#262420" />
      </marker>
    </defs>
  </svg>
  <div class="fig-map__legend">
    <ol>
      ${pts.map((p) => `<li><span class="fig-map__dot fig-map__dot--${p.category}">${p.order}</span>${esc(p.name)}${legM[p.order - 1] ? `<span class="fig-map__leg">前の地点から直線約${legM[p.order - 1]}m</span>` : ''}</li>`).join('\n      ')}
    </ol>
    <p class="fig-map__key">
      <span class="fig-map__key-item"><span class="fig-map__dot fig-map__dot--faith">●</span>社寺・信仰</span>
      <span class="fig-map__key-item"><span class="fig-map__dot fig-map__dot--heritage">●</span>公園・近代遺産</span>
    </p>
  </div>
  <figcaption>6地点の位置関係を、各施設の公表座標から算出して描いた図。測量精度ではなく、実座標にもとづく相対位置の目安。凡例の距離は地点間の直線で、6区間の合計は約1.9km。道のりは道路により長くなる。</figcaption>
</figure>`;
}

// 通史の年表（4点）
function buildHistoryTimelineSvg(): string {
  const x = (yr: number) => 16 + (yr - 1591) * (268 / 417);
  const t = (px: number, y: number, s: string, anchor: string, bold = false) =>
    `<text x="${px.toFixed(1)}" y="${y}" font-size="11.5" ${bold ? 'font-weight="700" ' : ''}fill="#262420" text-anchor="${anchor}">${s}</text>`;
  const dot = (yr: number, color: string) => `<circle cx="${x(yr).toFixed(1)}" cy="60" r="5" fill="${color}"/>`;
  const leader = (yr: number, y1: number, y2: number) => `<line x1="${x(yr).toFixed(1)}" y1="${y1}" x2="${x(yr).toFixed(1)}" y2="${y2}" stroke="#8a8170" stroke-width="1"/>`;
  return (
    `<figure class="fig">` +
    `<svg class="diagram-single" viewBox="0 0 300 112" width="100%" role="img" aria-label="1591年から1947年までを年に比例して並べた王子の年表">` +
    `<rect width="300" height="112" fill="#f0ede3"/>` +
    `<line x1="${x(1591)}" y1="60" x2="${x(1947).toFixed(1)}" y2="60" stroke="#8a8170" stroke-width="2.2"/>` +
    leader(1728, 44, 60) + `<rect x="${x(1720).toFixed(1)}" y="57" width="${(x(1737) - x(1720)).toFixed(1)}" height="6" fill="#b8923f"/>` +
    leader(1591, 60, 78) + dot(1591, '#35547a') +
    leader(1873, 60, 78) + dot(1873, '#b0463a') +
    leader(1947, 44, 60) + dot(1947, '#262420') +
    t(x(1728), 28, '1720〜37年', 'middle', true) + t(x(1728), 40, '吉宗が桜を植え寄進', 'middle') +
    t(16, 92, '1591年', 'start', true) + t(16, 104, '家康が朱印地を寄進', 'start') +
    t(x(1873), 92, '1873年', 'middle', true) + t(x(1873), 104, '公園指定・抄紙会社', 'middle') +
    t(x(1947), 28, '1947年', 'end', true) + t(x(1947), 40, '北区が発足', 'end') +
    t(x(1732), 76, '282年', 'middle') + t(x(1910), 54, '74年', 'middle') +
    `</svg>` +
    `<figcaption>家康の朱印地から北区の発足まで、356年を年に比例して並べました。公園指定と抄紙会社は同じ1873年です。</figcaption>` +
    `</figure>`
  );
}

// 抄紙会社の3年（拡大）と、社名の移り変わり76年（縮小）を年に比例した2段で見せる
function buildSeishiTimelineSvg(): string {
  const ax = (yr: number) => 20 + (yr - 1872) * (280 / 6);
  const bx = (yr: number) => 20 + (yr - 1873) * (280 / 76);
  const t = (x: number, y: number, s: string, anchor = 'middle', bold = false) =>
    `<text x="${x.toFixed(1)}" y="${y}" font-size="11.5" ${bold ? 'font-weight="700" ' : ''}fill="#262420" text-anchor="${anchor}">${s}</text>`;
  const dot = (x: number, color: string) => `<circle cx="${x.toFixed(1)}" cy="64" r="5" fill="${color}"/>`;
  const leader = (x: number, y1: number, y2: number) => `<line x1="${x.toFixed(1)}" y1="${y1}" x2="${x.toFixed(1)}" y2="${y2}" stroke="#8a8170" stroke-width="1"/>`;
  let a = '';
  a += t(20, 14, '1872〜1877年の6年を拡大', 'start', true);
  a += `<line x1="20" y1="64" x2="300" y2="64" stroke="#8a8170" stroke-width="2"/>`;
  for (let y = 1872; y <= 1878; y++) a += `<line x1="${ax(y).toFixed(1)}" y1="60" x2="${ax(y).toFixed(1)}" y2="68" stroke="#8a8170" stroke-width="1"/>`;
  const up = (yr: number, l1: string, l2: string, anchor: string, tx: number, color: string) =>
    leader(ax(yr), 54, 64) + dot(ax(yr), color) + t(tx, 36, l1, anchor, true) + t(tx, 48, l2, anchor);
  const down = (yr: number, l1: string, l2: string, anchor: string, tx: number, color: string) =>
    leader(ax(yr), 64, 76) + dot(ax(yr), color) + t(tx, 90, l1, anchor, true) + t(tx, 102, l2, anchor);
  a += up(1872.87, '1872年11月', '12名が出願', 'start', 20, '#8a8170');
  a += down(1873.12, '1873年2月', '抄紙会社の設立', 'start', 20, '#35547a');
  a += up(1874.5, '1874年', '外国人技師2人', 'start', 100, '#b8923f');
  a += down(1875.96, '1875年12月', '開業式', 'middle', ax(1875.96), '#b0463a');
  a += up(1877.5, '1877年', '2人が退社', 'middle', 262, '#262420');
  // 下段：社名の移り変わり（1873〜1949）
  let b = '';
  b += t(20, 128, '1873〜1949年の76年を縮小', 'start', true);
  const seg = (y0: number, y1: number, fill: string, label: string) =>
    `<rect x="${bx(y0).toFixed(1)}" y="138" width="${(bx(y1) - bx(y0)).toFixed(1)}" height="22" fill="${fill}"/>` +
    (label ? `<text x="${((bx(y0) + bx(y1)) / 2).toFixed(1)}" y="153" font-size="11.5" fill="#fff" text-anchor="middle">${label}</text>` : '');
  b += seg(1873, 1876, '#35547a', '') + seg(1876, 1893, '#8a8170', '製紙会社') + seg(1893, 1949, '#b0463a', '王子製紙（56年）');
  const tick = (yr: number, y: number, s: string, anchor: string, tx: number) =>
    `<line x1="${bx(yr).toFixed(1)}" y1="160" x2="${bx(yr).toFixed(1)}" y2="${y - 10}" stroke="#8a8170" stroke-width="1"/>` + t(tx, y, s, anchor);
  b += tick(1873, 176, '1873 設立', 'start', 20);
  b += tick(1893, 190, '1893 王子製紙へ改称', 'start', bx(1893));
  b += tick(1933, 176, '1933 富士製紙と合併', 'middle', bx(1933));
  b += tick(1949, 190, '1949 3社に分割', 'end', 300);
  return (
    `<figure class="fig">` +
    `<svg class="diagram-single" viewBox="0 0 320 200" width="100%" role="img" aria-label="抄紙会社の設立から開業までの3年と、1949年の3社分割までの社名の移り変わりを、年に比例して描いた図">` +
    `<title>抄紙会社の3年と社名の移り変わりの図</title>` +
    `<rect width="320" height="200" fill="#f0ede3"/>` + a + b +
    `</svg>` +
    `<figcaption>上は出願から開業までの3年。出願・設立・開業は3つの別の年で、外国人技師が雇われたのは設立の翌年でした。下は社名の移り変わりで、「抄紙会社」と呼ばれたのは3年ほどです。</figcaption>` +
    `</figure>`
  );
}

// 十条台の用地の移り変わりを、年に比例した縦の帯で見せる（陸軍→米軍→返還後）
function buildGunjuTimelineSvg(): string {
  const Y0 = 34;
  const k = 4.2;
  const y = (yr: number) => (Y0 + (yr - 1904) * k).toFixed(1);
  const AX = 74;
  const band = (y0: number, y1: number, fill: string) =>
    `<rect x="${AX - 6}" y="${y(y0)}" width="12" height="${((y1 - y0) * k).toFixed(1)}" fill="${fill}"/>`;
  const ev = (yr: number, label: string, ty = 0) => {
    const [l1, l2] = label.split('|');
    const yy = Number(y(yr));
    return `<line x1="${AX + 6}" y1="${yy}" x2="${AX + 16}" y2="${yy}" stroke="#262420" stroke-width="1.2"/>` +
      `<text x="${AX - 12}" y="${yy + 4}" font-size="11.5" font-weight="700" fill="#262420" text-anchor="end">${yr === 1904.5 ? '1904〜05' : yr === 1918.5 ? '1918〜19' : Math.round(yr)}</text>` +
      `<text x="${AX + 22}" y="${yy + 4 + ty}" font-size="11.5" fill="#262420">${l1}</text>` +
      (l2 ? `<text x="${AX + 22}" y="${yy + 18 + ty}" font-size="11.5" fill="#262420">${l2}</text>` : '');
  };
  const leg = (x: number, fill: string, s: string) =>
    `<rect x="${x}" y="8" width="11" height="11" fill="${fill}"/><text x="${x + 15}" y="18" font-size="11.5" fill="#262420">${s}</text>`;
  return (
    `<figure class="fig">` +
    `<svg class="diagram-single" viewBox="0 0 300 ${Number(y(2008)) + 30}" width="100%" role="img" aria-label="十条台の用地が、陸軍の工場、米軍の接収、返還後と移り変わった年表を、年に比例した帯で描いた図">` +
    `<title>十条台の用地の移り変わりの図</title>` +
    `<rect width="300" height="${Number(y(2008)) + 30}" fill="#f0ede3"/>` +
    leg(10, '#7a3a2e', '陸軍の工場') + leg(104, '#8a8170', '米軍の接収') + leg(202, '#35547a', '返還後') +
    band(1904.5, 1945, '#7a3a2e') + band(1945, 1971, '#8a8170') + band(1971, 2008, '#35547a') +
    ev(1904.5, '弾丸工場を設置|銃包製造所が小石川から移る') +
    ev(1918.5, '変圧所（254号棟）|弾丸鉛身場（275号棟）') +
    ev(1930, '火工廠の本部事務所が建つ') +
    ev(1945, '敗戦。一部を米軍が接収') +
    ev(1959, '駐屯地側は自衛隊へ') +
    ev(1971, '中央公園側の用地を返還') +
    ev(1981, '文化センターが開館') +
    ev(2008, '中央図書館が開館') +
    `</svg>` +
    `<figcaption>帯の長さは年数に比例しています。陸軍の工場だったのは約40年、米軍の接収が26年、返還から図書館の開館までが37年です。</figcaption>` +
    `</figure>`
  );
}

// 平塚神社へ：北区「尾久・上中里コース」の8地点を順に並べた図
function buildWagashiRouteSvg(): string {
  const stops: [string, string][] = [
    ['JR尾久駅', ''],
    ['東灌森稲荷神社', '石鳥居は吉原の尾張屋彦太郎の奉納'],
    ['東覚寺', '赤紙仁王'],
    ['上田端八幡神社', '上田端の村の鎮守'],
    ['富士見橋エコー広場館', 'リサイクル活動の拠点'],
    ['北区防災センター', '1984年11月開館'],
    ['平塚神社', '豊島氏の館・甲冑塚'],
    ['JR上中里駅', '橋上駅舎・終点'],
  ];
  const X = 40;
  const gap = 40;
  const y = (i: number) => 38 + i * gap;
  const H = y(stops.length - 1) + 30;
  const items = stops
    .map(([n, d], i) => {
      const hot = i === 6;
      const yy = y(i);
      return `<circle cx="${X}" cy="${yy}" r="${hot ? 10 : 7}" fill="${hot ? '#b0463a' : '#35547a'}"/>` +
        `<text x="${X}" y="${yy + 4}" font-size="11.5" font-weight="700" fill="#fff" text-anchor="middle">${i + 1}</text>` +
        `<text x="${X + 22}" y="${yy + (d ? -2 : 4)}" font-size="12" font-weight="700" fill="#262420">${n}</text>` +
        (d ? `<text x="${X + 22}" y="${yy + 13}" font-size="11.5" fill="#262420">${d}</text>` : '');
    })
    .join('');
  return (
    `<figure class="fig">` +
    `<svg class="diagram-single" viewBox="0 0 300 ${H}" width="100%" role="img" aria-label="北区の尾久・上中里コースの8か所を歩く順に並べた図。7番目が平塚神社">` +
    `<title>尾久・上中里コースの8か所の図</title>` +
    `<rect width="300" height="${H}" fill="#f0ede3"/>` +
    `<line x1="${X}" y1="${y(0)}" x2="${X}" y2="${y(stops.length - 1)}" stroke="#8a8170" stroke-width="2.2"/>` +
    `<text x="10" y="16" font-size="11.5" font-weight="700" fill="#262420">全長4.0km・約60分（地点の間隔は等間隔の模式）</text>` +
    items +
    `</svg>` +
    `<figcaption>平塚神社は7番目で、終点の上中里駅の1つ手前です。尾久駅から歩くと、神社の前に5か所を回ります。</figcaption>` +
    `</figure>`
  );
}

// 年に比例した縦の軸（items: 年の帯と、右に出す見出し）
function verticalYearAxis(opts: {
  aria: string;
  title: string;
  y0: number;
  y1: number;
  sc: number;
  ticks: number[];
  items: { y0: number; y1: number; color: string; head: string; sub: string }[];
  caption: string;
}): string {
  const AX = 44;
  const T = 26;
  const DARK = '#262420';
  const yy = (y: number) => T + (y - opts.y0) * opts.sc;
  const RY = 40;
  const RH = 46;
  const H = Math.max(RY + (opts.items.length - 1) * RH + 40, yy(opts.y1) + 24);
  const ticks = opts.ticks
    .map((y) => `<line x1="${AX - 5}" y1="${yy(y).toFixed(1)}" x2="${AX + 5}" y2="${yy(y).toFixed(1)}" stroke="#8a8170" stroke-width="1"/><text x="${AX - 9}" y="${(yy(y) + 4).toFixed(1)}" font-size="11" fill="${DARK}" text-anchor="end">${y}</text>`)
    .join('');
  const marks = opts.items
    .map((it, i) => {
      const ry = RY + i * RH;
      const ya = yy(it.y0);
      const yb = Math.max(yy(it.y1), ya + 3);
      const ym = ((ya + yb) / 2).toFixed(1);
      return `<rect x="${AX - 4}" y="${ya.toFixed(1)}" width="8" height="${(yb - ya).toFixed(1)}" fill="${it.color}"/>` +
        `<polyline points="${AX + 4},${ym} 96,${ym} 104,${ry}" fill="none" stroke="${it.color}" stroke-width="1.2"/>` +
        `<circle cx="116" cy="${ry}" r="9" fill="${it.color}"/><text x="116" y="${ry}" font-size="12" font-weight="700" fill="#fff" text-anchor="middle" dominant-baseline="central">${i + 1}</text>` +
        `<text x="132" y="${ry - 3}" font-size="12.5" font-weight="700" fill="${DARK}">${it.head}</text>` +
        `<text x="132" y="${ry + 13}" font-size="11.5" fill="${DARK}">${it.sub}</text>`;
    })
    .join('');
  return (
    `<figure class="fig">` +
    `<svg class="diagram-single" viewBox="0 0 300 ${H.toFixed(0)}" width="100%" role="img" aria-label="${opts.aria}">` +
    `<title>${opts.title}</title>` +
    `<rect width="300" height="${H.toFixed(0)}" fill="#f0ede3"/>` +
    `<line x1="${AX}" y1="${T}" x2="${AX}" y2="${yy(opts.y1).toFixed(1)}" stroke="#8a8170" stroke-width="2"/>` +
    ticks + marks +
    `</svg>` +
    `<figcaption>${opts.caption}</figcaption>` +
    `</figure>`
  );
}

function buildAkarengaTimelineSvg(): string {
  const BLUE = '#35547a';
  const GOLD = '#b8923f';
  const DARK = '#262420';
  return verticalYearAxis({
    aria: '赤レンガ図書館の建物を、1919年の竣工から2022年までの年に比例した縦の軸に置いた図',
    title: '赤レンガ図書館の年表の図',
    y0: 1919,
    y1: 2026,
    sc: 1.9,
    ticks: [1919, 1950, 2000],
    items: [
      { y0: 1919, y1: 2008, color: BLUE, head: '1919〜2008年　89年', sub: '弾丸工場、戦後は自衛隊の建物' },
      { y0: 2008.5, y1: 2008.5, color: GOLD, head: '2008年6月28日　開館', sub: '3月に建物が完成' },
      { y0: 2011.8, y1: 2013, color: DARK, head: '2011〜13年　キーンの蔵書', sub: '寄贈の後、コーナー開設' },
      { y0: 2020, y1: 2022.05, color: BLUE, head: '2020〜22年　来館者', sub: '900万人から1000万人へ' },
      { y0: 2022.4, y1: 2022.5, color: GOLD, head: '2022年6月　都の選定', sub: '歴史的建造物に選定' },
    ],
    caption: '軸は年に比例します。工場だった89年と、図書館になってからの18年を同じ縮尺で並べました。',
  });
}

// 飛鳥山公園の年表（4点）
function buildAsukayamaTimelineSvg(): string {
  const Y0 = 1720;
  const Y1 = 2026;
  const AX = 44;
  const T = 26;
  const SC = 0.75;
  const yy = (y: number) => T + (y - Y0) * SC;
  const BLUE = '#35547a';
  const GOLD = '#b8923f';
  const DARK = '#262420';
  const items: { n: number; y0: number; y1: number; color: string; head: string; sub: string }[] = [
    { n: 1, y0: 1720, y1: 1721, color: GOLD, head: '1720〜21年　桜を植える', sub: '吉宗。計1270本' },
    { n: 2, y0: 1737, y1: 1737, color: BLUE, head: '1737年　飛鳥山碑', sub: '王子権現社へ寄進' },
    { n: 3, y0: 1781, y1: 1788, color: GOLD, head: '1781〜88年　花見の絵', sub: '春潮の三枚続き' },
    { n: 4, y0: 1873, y1: 1873, color: DARK, head: '1873年　公園に認定', sub: '明治6年' },
    { n: 5, y0: 1998, y1: 1998, color: BLUE, head: '1998年　3つの博物館', sub: '北区飛鳥山博物館が開館' },
  ];
  const RY = 40;
  const RH = 46;
  const H = RY + 4 * RH + 56;
  const ticks = [1720, 1800, 1900, 2000]
    .map((y) => `<line x1="${AX - 5}" y1="${yy(y).toFixed(1)}" x2="${AX + 5}" y2="${yy(y).toFixed(1)}" stroke="#8a8170" stroke-width="1"/><text x="${AX - 9}" y="${(yy(y) + 4).toFixed(1)}" font-size="11" fill="${DARK}" text-anchor="end">${y}</text>`)
    .join('');
  const marks = items
    .map((it, i) => {
      const ry = RY + i * RH;
      const ya = yy(it.y0);
      const yb = Math.max(yy(it.y1), ya + 3);
      return `<rect x="${AX - 4}" y="${ya.toFixed(1)}" width="8" height="${(yb - ya).toFixed(1)}" fill="${it.color}"/>` +
        `<polyline points="${AX + 4},${((ya + yb) / 2).toFixed(1)} 96,${((ya + yb) / 2).toFixed(1)} 104,${ry}" fill="none" stroke="${it.color}" stroke-width="1.2"/>` +
        `<circle cx="116" cy="${ry}" r="9" fill="${it.color}"/><text x="116" y="${ry}" font-size="12" font-weight="700" fill="#fff" text-anchor="middle" dominant-baseline="central">${it.n}</text>` +
        `<text x="132" y="${ry - 3}" font-size="12.5" font-weight="700" fill="${DARK}">${it.head}</text>` +
        `<text x="132" y="${ry + 13}" font-size="11.5" fill="${DARK}">${it.sub}</text>`;
    })
    .join('');
  return (
    `<figure class="fig">` +
    `<svg class="diagram-single" viewBox="0 0 300 ${H}" width="100%" role="img" aria-label="飛鳥山の桜の植樹から博物館までを、年に比例した縦の軸に置いた図">` +
    `<title>飛鳥山の306年の図</title>` +
    `<rect width="300" height="${H}" fill="#f0ede3"/>` +
    `<line x1="${AX}" y1="${T}" x2="${AX}" y2="${yy(Y1).toFixed(1)}" stroke="#8a8170" stroke-width="2"/>` +
    ticks + marks +
    `</svg>` +
    `<figcaption>軸は年に比例します。植樹から碑までは17年、公園認定までは153年、博物館までは278年です。</figcaption>` +
    `</figure>`
  );
}

// 渋沢栄一の飛鳥山邸の年表（4点）
function buildShibusawaTeiTimelineSvg(): string {
  const GOLD = '#b8923f';
  const BLUE = '#35547a';
  const DARK = '#262420';
  const B = 144;
  const s2 = 110;
  const s1 = s2 / Math.sqrt(330 / 72);
  const x1 = 18;
  const x2 = 160;
  const col = (x: number, lines: string[]) =>
    lines.map((t, i) => `<text x="${x}" y="${B + 24 + i * 16}" font-size="11.5" ${i === 0 ? 'font-weight="700" ' : ''}fill="${DARK}">${t}</text>`).join('');
  return (
    `<figure class="fig">` +
    `<svg class="diagram-single" viewBox="0 0 300 250" width="100%" role="img" aria-label="晩香廬と青淵文庫の延べ面積を、同じ縮尺の正方形で比べた図">` +
    `<title>晩香廬と青淵文庫の床面積の比較</title>` +
    `<rect width="300" height="250" fill="#f0ede3"/>` +
    `<text x="18" y="20" font-size="11.5" fill="${DARK}">延べ面積を同じ縮尺の正方形で表した図</text>` +
    `<rect x="${x1}" y="${(B - s1).toFixed(1)}" width="${s1.toFixed(1)}" height="${s1.toFixed(1)}" fill="${GOLD}"/>` +
    `<text x="${(x1 + s1 / 2).toFixed(1)}" y="${(B - s1 / 2).toFixed(1)}" font-size="12" font-weight="700" fill="#fff" text-anchor="middle" dominant-baseline="central">約72㎡</text>` +
    `<rect x="${x2}" y="${B - s2}" width="${s2}" height="${s2}" fill="${BLUE}"/>` +
    `<text x="${x2 + s2 / 2}" y="${B - s2 / 2}" font-size="14" font-weight="700" fill="#fff" text-anchor="middle" dominant-baseline="central">約330㎡</text>` +
    `<line x1="10" y1="${B}" x2="290" y2="${B}" stroke="#8a8170" stroke-width="1.5"/>` +
    col(x1 - 8, ['晩香廬', '1917年竣工※', '77歳の祝い', '贈り主：清水組', '木造平屋・栗材']) +
    col(x2 - 8, ['青淵文庫', '1925年竣工', '80歳と子爵昇格の祝い', '贈り主：竜門社', '煉瓦・RC造 2階建て']) +
    `</svg>` +
    `<figcaption>面積は4.6倍。※晩香廬の竣工を、文化庁は1918年とします。</figcaption>` +
    `</figure>`
  );
}

// 装束稲荷の狐火伝承から「狐の行列」までの年表
function buildSozokuInariTimelineSvg(): string {
  const Y0 = 40;
  const k = 2.7;
  const y = (yr: number) => Y0 + (yr - 1834) * k;
  const AX = 74;
  const H = Math.round(y(2026)) + 40;
  const band = (y0: number, y1: number, fill: string) =>
    `<rect x="${AX - 6}" y="${y(y0).toFixed(1)}" width="12" height="${((y1 - y0) * k).toFixed(1)}" fill="${fill}"/>`;
  const ev = (yr: number, yearLabel: string, label: string) => {
    const [l1, l2] = label.split('|');
    const yy = y(yr);
    return `<line x1="${AX + 6}" y1="${yy.toFixed(1)}" x2="${AX + 16}" y2="${yy.toFixed(1)}" stroke="#262420" stroke-width="1.2"/>` +
      `<text x="${AX - 12}" y="${(yy + 4).toFixed(1)}" font-size="11.5" font-weight="700" fill="#262420" text-anchor="end">${yearLabel}</text>` +
      `<text x="${AX + 22}" y="${(yy + 4).toFixed(1)}" font-size="11.5" fill="#262420">${l1}</text>` +
      (l2 ? `<text x="${AX + 22}" y="${(yy + 18).toFixed(1)}" font-size="11.5" fill="#262420">${l2}</text>` : '');
  };
  return (
    `<figure class="fig">` +
    `<svg class="diagram-single" viewBox="0 0 300 ${H}" width="100%" role="img" aria-label="装束榎の絵、榎の伐採、狐の行列の始まりまでを年に比例した縦の軸で描いた図">` +
    `<title>装束榎と狐の行列の年表の図</title>` +
    `<rect width="300" height="${H}" fill="#f0ede3"/>` +
    `<line x1="${AX}" y1="${y(1834).toFixed(1)}" x2="${AX}" y2="${y(2026).toFixed(1)}" stroke="#8a8170" stroke-width="2"/>` +
    band(1926, 1935, '#7a3a2e') + band(1993, 2026, '#35547a') +
    ev(1834, '1834', '『江戸名所図会』に|「衣裳榎」の挿絵') +
    ev(1857, '1857', '広重が榎の下の|狐火を描く') +
    ev(1930, '昭和初期', '道路拡張で榎を切る') +
    ev(1993, '1993', '狐の行列が始まる') +
    ev(1999, '1999', '自治大臣表彰を受ける') +
    ev(2026, '2026', '第34回の大晦日') +
    `</svg>` +
    `<figcaption>縦の長さは年数に比例しています。絵から行列の始まりまで136年、行列は第34回まで続いています。昭和初期は年を特定せず、目安の幅で示しています。</figcaption>` +
    `</figure>`
  );
}

// 王子両社の1年：4つの行事を月の軸と対応させる
function buildOjiYearSvg(): string {
  const X0 = 6;
  const W = 276;
  const mw = W / 12;
  const mx = (m: number) => X0 + (m - 0.5) * mw;
  const dayX = (m: number, d: number) => X0 + ((m - 1) + d / 31) * mw;
  const BLUE = '#35547a';
  const BROWN = '#8a4a2f';
  const AY = 44;
  const items: { n: number; color: string; head: string; sub: string }[] = [
    { n: 1, color: BLUE, head: '2月の初午の日　凧市', sub: '王子稲荷神社。初午の日ににぎわった' },
    { n: 2, color: BROWN, head: '8月　例大祭（槍祭）', sub: '王子神社。槍形の御守護を授与' },
    { n: 3, color: BROWN, head: '12月6日　熊手市', sub: '王子神社。酉の市は11月が多いが毎年この日' },
    { n: 4, color: BLUE, head: '12月31日　狐の行列', sub: '装束稲荷神社から王子稲荷神社へ' },
  ];
  const RY = 118;
  const RH = 40;
  const H = RY + (items.length - 1) * RH + 52;
  const months = Array.from({ length: 12 }, (_, i) => i + 1)
    .map((m) => `<text x="${mx(m).toFixed(1)}" y="${AY + 22}" font-size="11" fill="#262420" text-anchor="middle">${m}</text>`)
    .join('');
  const ticks = Array.from({ length: 13 }, (_, i) => `<line x1="${(X0 + i * mw).toFixed(1)}" y1="${AY - 4}" x2="${(X0 + i * mw).toFixed(1)}" y2="${AY + 4}" stroke="#8a8170" stroke-width="1"/>`).join('');
  const bars =
    `<rect x="${(X0 + mw).toFixed(1)}" y="${AY - 4}" width="${mw.toFixed(1)}" height="8" fill="${BLUE}"/>` +
    `<rect x="${(X0 + 7 * mw).toFixed(1)}" y="${AY - 4}" width="${mw.toFixed(1)}" height="8" fill="${BROWN}"/>`;
  const pins = [
    { n: 1, x: mx(2), color: BLUE },
    { n: 2, x: mx(8), color: BROWN },
    { n: 3, x: dayX(12, 6), color: BROWN },
    { n: 4, x: dayX(12, 31), color: BLUE },
  ]
    .map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${AY - 22}" r="8.5" fill="${p.color}"/><text x="${p.x.toFixed(1)}" y="${AY - 22}" font-size="11.5" font-weight="700" fill="#fff" text-anchor="middle" dominant-baseline="central">${p.n}</text>` +
      `<line x1="${p.x.toFixed(1)}" y1="${AY - 13}" x2="${p.x.toFixed(1)}" y2="${AY - 4}" stroke="${p.color}" stroke-width="1.5"/>`)
    .join('');
  const rows = items
    .map((it, i) => {
      const yy = RY + i * RH;
      return `<circle cx="20" cy="${yy}" r="9" fill="${it.color}"/><text x="20" y="${yy}" font-size="12" font-weight="700" fill="#fff" text-anchor="middle" dominant-baseline="central">${it.n}</text>` +
        `<text x="38" y="${yy - 3}" font-size="12.5" font-weight="700" fill="#262420">${it.head}</text>` +
        `<text x="38" y="${yy + 13}" font-size="11.5" fill="#262420">${it.sub}</text>`;
    })
    .join('');
  const ly = H - 12;
  return (
    `<figure class="fig">` +
    `<svg class="diagram-single" viewBox="0 0 300 ${H}" width="100%" role="img" aria-label="王子神社と王子稲荷神社の4つの行事を、1年の月の軸に置いた図">` +
    `<title>王子両社の1年の図</title>` +
    `<rect width="300" height="${H}" fill="#f0ede3"/>` +
    `<line x1="${X0}" y1="${AY}" x2="${X0 + W}" y2="${AY}" stroke="#8a8170" stroke-width="2"/>` +
    ticks + bars + pins + months +
    `<text x="${X0}" y="${AY + 40}" font-size="11" fill="#262420">（月）</text>` +
    rows +
    `<rect x="12" y="${ly - 10}" width="11" height="11" fill="${BROWN}"/><text x="28" y="${ly}" font-size="11.5" fill="#262420">王子神社</text>` +
    `<rect x="104" y="${ly - 10}" width="11" height="11" fill="${BLUE}"/><text x="120" y="${ly}" font-size="11.5" fill="#262420">王子稲荷神社</text>` +
    `</svg>` +
    `<figcaption>2月の初午と8月の例大祭は日が年により変わるため、その月を帯で示しました。12月の2つは日付で示しています。</figcaption>` +
    `</figure>`
  );
}

const chimeiFigure = () => {
  const t = (x: number, y: number, v: string, anchor = 'middle', bold = false) =>
    `<text x="${x.toFixed(1)}" y="${y}" font-size="11.8" ${bold ? 'font-weight="700" ' : ''}fill="#262420" text-anchor="${anchor}">${v}</text>`;
  const ax = (yr: number) => 24 + (yr - 1300) * (272 / 200);
  const a = ax(1322);
  const b = ax(1478);
  let g = t(24, 16, '「王子」の始まりは、資料で156年ずれる', 'start', true);
  g += `<line x1="24" y1="62" x2="296" y2="62" stroke="#8a8170" stroke-width="2"/>`;
  g += `<line x1="${a.toFixed(1)}" y1="62" x2="${b.toFixed(1)}" y2="62" stroke="#b0463a" stroke-width="6"/>`;
  g += `<circle cx="${a.toFixed(1)}" cy="62" r="5" fill="#b8923f"/><circle cx="${b.toFixed(1)}" cy="62" r="5" fill="#35547a"/>`;
  g += t(a, 42, '1322年', 'start', true) + t(a, 84, '元亨2年・勧請', 'start');
  g += t(a, 98, '（通説・豊島氏）', 'start');
  g += t(b, 42, '1478年', 'end', true) + t(b, 84, '文明10年・鎮座', 'end');
  g += t(b, 98, '（『水府志料』）', 'end');
  g += t((a + b) / 2, 62 + 22, '', 'middle');
  g += t(24, 118, '1300', 'start') + t(296, 118, '1500年', 'end');
  return (
    `<figure class="fig"><svg class="diagram-single" viewBox="0 0 320 126" width="100%" role="img" aria-labelledby="chimei-title chimei-desc">` +
    `<title id="chimei-title">王子の地名が生まれた年の二つの説の図</title>` +
    `<desc id="chimei-desc">1322年と1478年の2つの年を、年に比例して並べた図。間は156年。</desc>` +
    `<rect width="320" height="126" fill="#f0ede3"/>${g}</svg>` +
    `<figcaption>どちらの年も勧請・鎮座の年で、岸村から王子村への改称の時期は確定していません。</figcaption></figure>`
  );
};

// 扇屋：開業の年の食い違い（拡大前）と、広重の絵までの年表を、年に比例した2段で描く
function buildOgiyaSvg(): string {
  const t = (x: number, y: number, s: string, anchor = 'middle', bold = false) =>
    `<text x="${x.toFixed(1)}" y="${y}" font-size="11.5" ${bold ? 'font-weight="700" ' : ''}fill="#262420" text-anchor="${anchor}">${s}</text>`;
  const ax = (yr: number) => 20 + (yr - 1640) * (280 / 170);
  const bx = (yr: number) => 20 + (yr - 1795) * (280 / 100);
  let a = t(20, 14, '開業の年は、資料で151年ずれる', 'start', true);
  a += `<line x1="20" y1="52" x2="300" y2="52" stroke="#8a8170" stroke-width="2"/>`;
  a += `<line x1="${ax(1648).toFixed(1)}" y1="52" x2="${ax(1799).toFixed(1)}" y2="52" stroke="#b0463a" stroke-width="5"/>`;
  a += `<circle cx="${ax(1648).toFixed(1)}" cy="52" r="5" fill="#8a8170"/><circle cx="${ax(1799).toFixed(1)}" cy="52" r="5" fill="#35547a"/>`;
  a += t(ax(1648), 34, '1648年', 'start', true) + t(ax(1648), 74, '店の案内の創業', 'start');
  a += t(ax(1799), 34, '1799年', 'end', true) + t(ax(1799), 74, '北区の資料の開業', 'end');
  a += t((ax(1648) + ax(1799)) / 2, 94, '151年', 'middle', true);
  let b = t(20, 124, '1795〜1895年の100年を拡大', 'start', true);
  b += `<line x1="20" y1="150" x2="300" y2="150" stroke="#8a8170" stroke-width="2"/>`;
  b += `<rect x="${bx(1804).toFixed(1)}" y="144" width="${(bx(1830) - bx(1804)).toFixed(1)}" height="12" fill="#b8923f"/>`;
  b += `<circle cx="${bx(1799).toFixed(1)}" cy="150" r="5" fill="#35547a"/><circle cx="${bx(1839).toFixed(1)}" cy="150" r="5" fill="#b0463a"/><circle cx="${bx(1887).toFixed(1)}" cy="150" r="5" fill="#8a8170"/>`;
  b += t(bx(1799), 136, '1799年 開業', 'start') + t(bx(1817), 172, '文化・文政期 番付で上位', 'start');
  b += t(bx(1839), 136, '1838〜40年頃 広重の絵', 'start') + t(bx(1887), 192, '明治中ごろ 海老屋が消える', 'end');
  return (
    `<figure class="fig">` +
    `<svg class="diagram-single" viewBox="0 0 320 200" width="100%" role="img" aria-label="扇屋の開業年が資料で151年ずれることと、1799年の開業から明治中ごろまでの年表を、年に比例して描いた図">` +
    `<title>扇屋の開業年と、広重の絵までの年表の図</title>` +
    `<rect width="320" height="200" fill="#f0ede3"/>` + a + b +
    `</svg>` +
    `<figcaption>上は、北区の資料（1799年）と店の案内（1648年）の開き。下は開業と伝わる1799年から、広重が描いた1838〜40年頃、海老屋が消えた明治中ごろまでです。</figcaption>` +
    `</figure>`
  );
}

// 名主の滝公園の沿革（年に比例した縦の軸）
function buildNanushiSvg(): string {
  const BLUE = '#35547a';
  const GOLD = '#b8923f';
  const DARK = '#262420';
  const GREY = '#8a8170';
  return verticalYearAxis({
    aria: '名主の滝公園の沿革を、1854年から2028年までの年に比例した縦の軸に置いた図',
    title: '名主の滝公園の沿革の図',
    y0: 1854,
    y1: 2028.3,
    sc: 1.3,
    ticks: [1860, 1900, 1950, 2000],
    items: [
      { y0: 1854, y1: 1860, color: GOLD, head: '1854〜60年　滝を開く', sub: '名主の畑野孫八が自邸に' },
      { y0: 1938, y1: 1938, color: BLUE, head: '1938年　精養軒が買う', sub: '明治の庭園を引き継ぐ' },
      { y0: 1945.3, y1: 1945.3, color: DARK, head: '1945年4月　空襲で焼ける', sub: '庭園は焼失' },
      { y0: 1960.9, y1: 1960.9, color: GOLD, head: '1960年11月　都が公開', sub: '焼けてから15年7か月' },
      { y0: 1975, y1: 1975, color: BLUE, head: '1975年　北区の公園に', sub: '都から移管' },
      { y0: 2025.6, y1: 2028.25, color: GREY, head: '2025年8月〜28年3月末', sub: '男滝が止まる（2年8か月）' },
    ],
    caption: '軸は年に比例します。滝を開いてから焼失までが約90年、止まっている期間は右下の細い帯です。',
  });
}

// トップの絵：左に桜の飛鳥山、中ほどに王子神社・王子稲荷の鳥居と社殿、右に赤レンガの建物（弾丸工場→図書館）、手前に石神井川（音無川）（模式図）
export function heroSceneSvg(): string {
  const tree = (x: number, y: number, r: number) =>
    `<rect x="${x - 1.5}" y="${y}" width="3" height="${r + 4}" fill="#6b5a48"/>` +
    `<circle cx="${x}" cy="${y}" r="${r}" fill="#e7c3cb"/><circle cx="${x - r * 0.6}" cy="${y + 3}" r="${r * 0.7}" fill="#efd3d9"/>`;
  let windows = '';
  for (let i = 0; i < 6; i++) {
    const x = 236 + i * 18;
    windows += `<path d="M${x} 146 v-16 a5 5 0 0 1 10 0 v16 z" fill="#f3e3cf"/>`;
  }
  let bricks = '';
  for (let y = 112; y < 150; y += 7) bricks += `<line x1="226" y1="${y}" x2="346" y2="${y}" stroke="#8f4733" stroke-width="0.8"/>`;
  return `<svg viewBox="0 0 360 210" width="100%" role="img" aria-label="王子の町の模式的な絵。左に桜の咲く飛鳥山、中ほどに神社の鳥居と社殿、右に赤レンガの建物、手前に石神井川の流れ">
  <rect width="360" height="210" fill="#e8eef5"/>
  <circle cx="300" cy="40" r="16" fill="#f3d9a4"/>
  <path d="M0 150 L0 104 Q40 72 84 70 Q128 72 168 150 Z" fill="#9fb39a"/>
  ${tree(28, 98, 11)}${tree(56, 82, 12)}${tree(88, 78, 12)}${tree(118, 92, 11)}${tree(142, 116, 10)}
  <g transform="translate(160,104)"><path d="M6 20 L34 6 L62 20 Z" fill="#35547a"/><rect x="12" y="20" width="44" height="26" fill="#efe6d6" stroke="#35547a" stroke-width="1.2"/><rect x="28" y="30" width="12" height="16" fill="#35547a"/></g>
  <g transform="translate(176,118)" fill="#b0463a"><rect x="3" y="7" width="3" height="25"/><rect x="25" y="7" width="3" height="25"/><path d="M-3 2 Q15.5 5 34 2 L34 6 Q15.5 9 -3 6 Z"/><rect x="0" y="11" width="31" height="3"/></g>
  <path d="M222 108 L232 98 L340 98 L350 108 Z" fill="#5a4a3e"/>
  <rect x="226" y="108" width="120" height="42" fill="#b35e45"/>
  ${bricks}${windows}
  <rect x="0" y="150" width="360" height="10" fill="#cbbf9f"/>
  <path d="M0 160 H360 V210 H0 Z" fill="#7d9bb8"/>
  <path d="M0 160 Q60 168 120 162 T240 164 T360 160" fill="none" stroke="#a9c0d6" stroke-width="2"/>
  <path d="M24 182 h44 M110 194 h56 M214 180 h48 M290 198 h46" stroke="#a9c0d6" stroke-width="2" stroke-linecap="round"/>
</svg>`;
}

function buildStarHouseSvg(): string {
  const RED = '#b35e45';
  const BLUE = '#35547a';
  const DARK = '#262420';
  const wing = [0, 120, 240]
    .map((a) => `<g transform="translate(78,98) rotate(${a})"><rect x="-17" y="-66" width="34" height="50" fill="${RED}" stroke="#f0ede3" stroke-width="2"/></g>`)
    .join('');
  const k = 200 / 374;
  const w41 = (374 * k).toFixed(1);
  const w42 = (148 * k).toFixed(1);
  const t = (x: number, y: number, str: string, bold = false) =>
    `<text x="${x}" y="${y}" font-size="11.5" ${bold ? 'font-weight="700" ' : ''}fill="${DARK}">${str}</text>`;
  return (
    `<figure class="fig">` +
    `<svg class="diagram-single" viewBox="0 0 300 290" width="100%" role="img" aria-label="スターハウスのY字の平面と、41号棟との建築面積・戸数の比較">` +
    `<title>スターハウスのY字の平面と、41号棟との比較</title>` +
    `<rect width="300" height="290" fill="#f0ede3"/>` +
    t(14, 20, '42〜44号棟の平面（模式図）', true) +
    wing +
    `<polygon points="78,84 91,106 65,106" fill="${DARK}"/>` +
    t(160, 70, '赤い3つが各階の住戸') +
    t(160, 90, '黒い三角が階段室') +
    t(160, 118, 'どの住戸も', true) +
    t(160, 134, '3方向が外に面する') +
    t(14, 196, '建築面積と戸数（1棟）', true) +
    `<rect x="14" y="208" width="${w41}" height="22" fill="${BLUE}"/>` +
    t(18, 223, '41号棟 374㎡・40戸').replace(`fill="${DARK}"`, 'fill="#fff"') +
    `<rect x="14" y="240" width="${w42}" height="22" fill="${RED}"/>` +
    t(14 + Number(w42) + 6, 255, '42号棟 148㎡・15戸') +
    t(14, 282, '棒の長さは面積に比例。出典：UR都市機構') +
    `</svg>` +
    `<figcaption>どちらも5階建て。南向きに住戸が並ぶ板状の41号棟は40戸、Y字のスターハウスは1棟15戸です。</figcaption>` +
    `</figure>`
  );
}


// 記事一覧の頭に置く図：全記事が扱う年を、1322〜2026年の縦の軸の上に置く（年は本文の記述にもとづく）
export function articlesOverviewSvg(): string {
  const BLUE = '#35547a';
  const BROWN = '#8a4a2f';
  const mk = (y: number, color: string, head: string, sub: string) => ({ y0: y, y1: y, color, head, sub });
  return verticalYearAxis({
    aria: '王子の記事9本が扱う年を、1322年から2026年までの縦の軸に並べた図',
    title: '記事が扱う年の分布',
    y0: 1322,
    y1: 2026,
    sc: 0.4,
    ticks: [1322, 1600, 1800, 2000],
    items: [
      mk(1322, BROWN, '地名の由来', '若一王子を迎えたと伝わる'),
      mk(1720, BROWN, '飛鳥山の桜', '吉宗が植え始める'),
      mk(1799, BROWN, '扇屋の開業', '料理屋の名店'),
      mk(1873, BLUE, '公園と製紙会社', '1月に公園、2月に設立'),
      mk(1875, BLUE, '洋紙の製造', '王子の工場で始まる'),
      mk(1905, BLUE, '陸軍の工場', '十条台へ移転'),
      mk(1962, BLUE, 'スターハウス', '赤羽台団地の管理開始'),
      mk(1993, BROWN, '狐の行列', '大晦日に始まる'),
      mk(2008, BLUE, '赤レンガ図書館', '6月28日に開館'),
    ],
    caption: '9件のうち6件が、1873年から2026年までの153年に入ります。その前の551年に置けるのは、1322・1720・1799年の3件です。茶は地名・信仰・行楽、青は産業と近代の建物です。',
  });
}

const figures: Record<string, string> = {
  meguru: buildRouteMapSvg(),
  chimei: chimeiFigure(),
  ogiya: buildOgiyaSvg(),
  history: buildHistoryTimelineSvg(),
  seishi: buildSeishiTimelineSvg(),
  gunju: buildGunjuTimelineSvg(),
  wagashi: buildWagashiRouteSvg(),
  'akarenga-library': buildAkarengaTimelineSvg(),
  'sozoku-inari': buildSozokuInariTimelineSvg(),
  'oji-jinja': buildOjiYearSvg(),
  asukayama: buildAsukayamaTimelineSvg(),
  'shibusawa-tei': buildShibusawaTeiTimelineSvg(),
  'nanushi-no-taki': buildNanushiSvg(),
  'star-house': buildStarHouseSvg(),
};

// 図を、何番目の節のあとに置くか（無ければ記事の末尾）
const figureAfter: Record<string, number> = { 'nanushi-no-taki': 1, 'akarenga-library': 1, gunju: 1, 'sozoku-inari': 1, 'oji-jinja': 0, 'star-house': 0, asukayama: 1, 'shibusawa-tei': 1 };
export function figureSlot(slug: string): number {
  return figureAfter[slug] ?? -1;
}

export function figureHtml(slug: string): string | null {
  return figures[slug] ?? null;
}
