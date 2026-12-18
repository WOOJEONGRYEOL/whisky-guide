/* ══════════════════════════════════════════════════════════
   주류 도감 · 위스키 · 맥주 · 와인 · 사케 취향 파인더 — app.js
   ══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  // 진단용: 발생한 JS 오류를 window.__errors 에 기록한다 (검증·디버깅 공용).
  window.__errors = window.__errors || [];
  window.addEventListener('error', function (e) { window.__errors.push(String((e && e.message) || e)); });
  window.addEventListener('unhandledrejection', function (e) { window.__errors.push('unhandledrejection: ' + String(e && e.reason)); });

  const EXTRA = window.WHISKY_EXTRA || { PRESETS: {}, PROCESS: [], REGION_GUIDE: [], GLOSSARY: [] };

  /* ── 유틸 ─────────────────────────────────────────── */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function shortDist(w) { return String(w.distillery || '').replace(/\s*\(.*\)\s*$/, ''); }
  function shortProd(s) { return String(s || '').replace(/\s*\(.*\)\s*$/, ''); }
  function abvText(w) { return (Math.round(w.abv * 10) / 10) + '%'; }
  function ageText(w) { return w.age === 'NAS' || w.age == null ? 'NAS' : w.age + '년'; }
  function priceWon(band) {
    const s = String(band || '').replace(/\s/g, '');
    const parts = s.split('~');
    const first = parts[0] || '';
    const rest = parts[1] || '';
    const n = parseFloat(first);
    if (isNaN(n)) return 0;
    if (first.includes('만')) return n * 10000;
    if (first.includes('천')) return n * 1000;
    if (rest.includes('만')) return n * 10000;
    if (rest.includes('천')) return n * 1000;
    return n * 10000;
  }
  function nihonshuText(v) { return '일본주도 ' + (v > 0 ? '+' : '') + v; }

  const SERIES_COLORS = ['#e0913f', '#4a9fd8', '#5bbf85'];
  const USER_COLOR = '#4a9fd8';
  let uidCounter = 0;

  /* ══════════════════════════════════════════════════
     0. 일러스트 SVG (위스키는 기존 그대로 · 맥주/와인/사케 신규)
     ══════════════════════════════════════════════════ */
  const REGION_COLORS = {
    '스페이사이드': '#b4561b', '하이랜드': '#6a8f3f', '아일라': '#2f6f9f', '아일랜즈': '#7a5aa6',
    '캠벨타운': '#9a5b2c', '로우랜드': '#3f8a83', '켄터키': '#b23a2e', '테네시': '#8a3b2e',
    '아일랜드': '#3c8c4a', '일본': '#b23a5a', '대만': '#c08a1e', '인도': '#c26a1a',
    '호주': '#7a3b6a', '웨일스': '#2e7a4e'
  };
  const PEAT_LABEL = ['피트 없음', '피트 약', '피트 중', '피트 강'];

  const SHAPES = {
    classic: {
      body: 'M50,62 C50,78 26,78 26,98 L26,194 Q26,204 36,204 L84,204 Q94,204 94,194 L94,98 C94,78 70,78 70,62 Z',
      capX: 46, capW: 28
    },
    square: {
      body: 'M50,52 C50,62 20,58 20,74 L20,196 Q20,204 28,204 L92,204 Q100,204 100,196 L100,74 C100,58 70,62 70,52 Z',
      capX: 46, capW: 28
    },
    tapered: {
      body: 'M52,66 C52,84 30,88 30,106 C30,140 24,172 22,196 Q21,204 30,204 L90,204 Q99,204 98,196 C96,172 90,140 90,106 C90,88 68,84 68,66 Z',
      capX: 49, capW: 22
    },
    round: {
      body: 'M52,66 C52,86 24,90 24,116 L24,190 Q24,204 38,204 L82,204 Q96,204 96,190 L96,116 C96,90 68,86 68,66 Z',
      capX: 49, capW: 22
    },
    tall: {
      body: 'M52,58 C52,72 30,76 30,94 L30,194 Q30,204 40,204 L80,204 Q90,204 90,194 L90,94 C90,76 68,72 68,58 Z',
      capX: 50, capW: 20
    }
  };

  function shapeOf(w) {
    if (['버번', '라이', '테네시 위스키'].includes(w.type)) return 'square';
    if (w.type === '블렌디드' || w.type === '블렌디드 몰트') return 'tapered';
    if (w.distillery === 'Glenmorangie' || w.distillery === 'Ardmore') return 'round';
    if (w.distillery === 'Laphroaig' || w.distillery === 'Bruichladdich' || w.distillery === 'Lagavulin') return 'tall';
    return 'classic';
  }
  function liquidColors(w) {
    const sh = w.flavor.sherry_dried, pt = w.flavor.peat_smoke, sp = w.flavor.spicy_oak;
    const age = typeof w.age === 'number' ? w.age : 8;
    if (sh >= 60) return ['#d98a3a', '#a8501c', '#6e2e0e'];
    if (age >= 18 || sp >= 56) return ['#e2a24e', '#c06a22', '#8a4212'];
    if (pt >= 60) return ['#e8c472', '#d79a3e', '#a56a22'];
    if (['버번', '라이', '테네시 위스키'].includes(w.type)) return ['#f0b95a', '#d98428', '#a85a18'];
    return ['#f2d27f', '#e0a840', '#b77724'];
  }
  function bottleSvg(w, opts) {
    opts = opts || {};
    const gid = 'bg' + (++uidCounter);
    const lc = liquidColors(w);
    const accent = REGION_COLORS[w.region] || '#b4561b';
    const sh = SHAPES[shapeOf(w)];
    const capColor = w.price_tier === '하이엔드' ? '#2a2320' : (w.price_tier === '프리미엄' ? '#3b2c20' : '#59432e');
    const dname = shortDist(w).replace(/^The\s+/i, '').slice(0, 12);
    const line2 = ageText(w);
    const line3 = abvText(w);
    return '<svg class="' + (opts.cls || 'bottle-svg') + '" viewBox="0 0 120 210" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<defs>' +
        '<linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="' + lc[0] + '"/><stop offset=".55" stop-color="' + lc[1] + '"/><stop offset="1" stop-color="' + lc[2] + '"/>' +
        '</linearGradient>' +
        '<clipPath id="' + gid + 'c"><path d="' + sh.body + '"/></clipPath>' +
        '<linearGradient id="' + gid + 'g" x1="0" x2="1">' +
          '<stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".32" stop-color="#fff" stop-opacity="0"/>' +
          '<stop offset=".78" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<ellipse cx="60" cy="205" rx="35" ry="4" fill="#000" opacity=".15"/>' +
      '<path d="' + sh.body + '" fill="currentColor" opacity=".13"/>' +
      '<rect x="' + sh.capX + '" y="4" width="' + sh.capW + '" height="17" rx="3.5" fill="' + capColor + '"/>' +
      '<rect x="' + sh.capX + '" y="7" width="' + sh.capW + '" height="3" fill="#fff" opacity=".18"/>' +
      '<rect x="' + (sh.capX - 1) + '" y="22" width="' + (sh.capW + 2) + '" height="5" rx="1.5" fill="' + accent + '"/>' +
      '<path d="' + sh.body + '" fill="url(#' + gid + ')"/>' +
      '<g clip-path="url(#' + gid + 'c)">' +
        '<rect x="14" y="0" width="92" height="210" fill="url(#' + gid + 'g)"/>' +
        '<ellipse cx="60" cy="97" rx="34" ry="5" fill="#fff" opacity=".22"/>' +
      '</g>' +
      '<path d="' + sh.body + '" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="2"/>' +
      '<rect x="50" y="27" width="3" height="70" rx="1.5" fill="#fff" opacity=".28"/>' +
      '<rect x="35" y="116" width="50" height="56" rx="4" fill="#fbf3e4" stroke="' + accent + '" stroke-width="1.4"/>' +
      '<rect x="35" y="116" width="50" height="9" rx="3" fill="' + accent + '"/>' +
      '<text x="60" y="140" text-anchor="middle" font-family="Georgia, serif" font-size="7.2" font-weight="700" fill="#2c2016">' + esc(dname) + '</text>' +
      '<text x="60" y="153" text-anchor="middle" font-family="Georgia, serif" font-size="8.4" font-weight="700" fill="#2c2016">' + esc(line2) + '</text>' +
      '<line x1="44" y1="158" x2="76" y2="158" stroke="' + accent + '" stroke-width=".8" opacity=".6"/>' +
      '<text x="60" y="166" text-anchor="middle" font-family="Georgia, serif" font-size="6.6" fill="#5a4632">' + esc(line3) + '</text>' +
      '<circle cx="60" cy="186" r="5.5" fill="none" stroke="' + accent + '" stroke-width="1.2" opacity=".8"/>' +
      '<circle cx="60" cy="186" r="1.8" fill="' + accent + '" opacity=".9"/>' +
      '</svg>';
  }

  /* ── 맥주 일러스트 ─────────────────────────────────── */
  const BEER_TYPE_COLORS = {
    '라거·필스너': '#c9932b', '페일에일': '#b86b1e', 'IPA·NEIPA': '#c26a22', '바이젠·화이트': '#c9a83a',
    '스타우트·포터': '#5a3a20', '트라피스트·벨지안': '#8a5a1e', '사워·람빅': '#a5433a', '한국 크래프트': '#b28a2c'
  };
  const BEER_LIQUID = {
    '라거·필스너': ['#f7dc86', '#e9bc46', '#c08f22'],
    '페일에일': ['#f0ad4e', '#cf7a22', '#96500f'],
    'IPA·NEIPA': ['#f4b552', '#e08a22', '#ad5c12'],
    '바이젠·화이트': ['#f8e8b0', '#eccf74', '#c49a3e'],
    '스타우트·포터': ['#6b4a2a', '#3a2412', '#170c06'],
    '트라피스트·벨지안': ['#e0a24e', '#a8622a', '#6f3a16'],
    '사워·람빅': ['#eeaa74', '#cf6e4e', '#8f3a2a'],
    '한국 크래프트': ['#f5cf7a', '#e5a93a', '#b77b1e']
  };
  const BEER_SHAPE = 'M52,28 L52,50 C52,60 30,62 30,84 L30,196 Q30,204 40,204 L80,204 Q90,204 90,196 L90,84 C90,62 68,60 68,50 L68,28 Z';

  function beerBottleSvg(it, opts) {
    opts = opts || {};
    const gid = 'bb' + (++uidCounter);
    const lc = BEER_LIQUID[it.type] || BEER_LIQUID['라거·필스너'];
    const accent = BEER_TYPE_COLORS[it.type] || '#c9932b';
    const name = shortProd(it.brewery).replace(/^The\s+/i, '').slice(0, 11);
    const typeShort = it.type.replace('·', '·').slice(0, 9);
    return '<svg class="' + (opts.cls || 'bottle-svg') + '" viewBox="0 0 120 210" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<defs>' +
        '<linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="' + lc[0] + '"/><stop offset=".55" stop-color="' + lc[1] + '"/><stop offset="1" stop-color="' + lc[2] + '"/>' +
        '</linearGradient>' +
        '<clipPath id="' + gid + 'c"><path d="' + BEER_SHAPE + '"/></clipPath>' +
        '<linearGradient id="' + gid + 'g" x1="0" x2="1">' +
          '<stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/>' +
          '<stop offset=".78" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<ellipse cx="60" cy="205" rx="32" ry="4" fill="#000" opacity=".15"/>' +
      '<path d="' + BEER_SHAPE + '" fill="currentColor" opacity=".12"/>' +
      '<rect x="46" y="8" width="28" height="12" rx="2.5" fill="' + accent + '"/>' +
      '<path d="M48,11 h4 M56,11 h4 M64,11 h4 M72,11 h2" stroke="#fff" stroke-opacity=".5" stroke-width="1.4"/>' +
      '<rect x="51" y="20" width="18" height="9" rx="1.5" fill="#e4cf98"/>' +
      '<path d="' + BEER_SHAPE + '" fill="url(#' + gid + ')"/>' +
      '<g clip-path="url(#' + gid + 'c)">' +
        '<rect x="14" y="0" width="92" height="210" fill="url(#' + gid + 'g)"/>' +
        '<ellipse cx="60" cy="86" rx="32" ry="5" fill="#fff" opacity=".22"/>' +
        '<circle cx="48" cy="104" r="2" fill="#fff" opacity=".35"/><circle cx="70" cy="122" r="1.6" fill="#fff" opacity=".3"/>' +
      '</g>' +
      '<path d="' + BEER_SHAPE + '" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="2"/>' +
      '<rect x="55" y="30" width="3" height="54" rx="1.5" fill="#fff" opacity=".3"/>' +
      '<rect x="32" y="104" width="56" height="66" rx="4" fill="#fbf3e4" stroke="' + accent + '" stroke-width="1.4"/>' +
      '<rect x="32" y="104" width="56" height="10" rx="3" fill="' + accent + '"/>' +
      '<text x="60" y="128" text-anchor="middle" font-family="Georgia, serif" font-size="7.2" font-weight="700" fill="#2c2016">' + esc(name) + '</text>' +
      '<text x="60" y="141" text-anchor="middle" font-family="Georgia, serif" font-size="8.2" font-weight="700" fill="#2c2016">' + esc(typeShort) + '</text>' +
      '<line x1="42" y1="147" x2="78" y2="147" stroke="' + accent + '" stroke-width=".8" opacity=".6"/>' +
      '<text x="60" y="157" text-anchor="middle" font-family="Georgia, serif" font-size="6.6" fill="#5a4632">IBU ' + esc(it.ibu) + ' · ' + esc(abvText(it)) + '</text>' +
      '<circle cx="60" cy="164" r="2.2" fill="' + accent + '" opacity=".85"/>' +
      '</svg>';
  }

  /* ── 와인 일러스트 ─────────────────────────────────── */
  const WINE_TYPE_COLORS = {
    '레드': '#7d1f33', '화이트': '#a88c2c', '스파클링': '#b8921e', '로제': '#c9687c', '주정강화': '#8a4a26', '디저트': '#b8862a'
  };
  const WINE_LIQUID = {
    '레드': ['#8e2a3f', '#5d1526', '#2e0912'],
    '화이트': ['#eadb90', '#cbb65e', '#93802e'],
    '스파클링': ['#f4e096', '#dbbb4e', '#a58322'],
    '로제': ['#f4b8ad', '#e18f86', '#b45e57'],
    '주정강화': ['#b45a2a', '#7a3216', '#40160a'],
    '디저트': ['#eab54e', '#c27e20', '#7c4810']
  };
  const WINE_SHAPES = {
    bordeaux: 'M50,34 L50,58 C50,68 28,70 28,92 L28,196 Q28,204 38,204 L82,204 Q92,204 92,196 L92,92 C92,70 70,68 70,58 L70,34 Z',
    burgundy: 'M52,32 L52,56 C52,64 40,72 34,92 C28,112 28,152 30,196 Q30,204 40,204 L80,204 Q90,204 90,196 C92,152 92,112 86,92 C80,72 68,64 68,56 L68,32 Z',
    champagne: 'M50,36 L50,56 C50,64 30,68 28,96 C26,124 26,160 30,196 Q30,204 40,204 L80,204 Q90,204 90,196 C94,160 94,124 92,96 C90,68 70,64 70,56 L70,36 Z'
  };
  function wineShapeKey(it) {
    if (it.type === '스파클링') return 'champagne';
    if (it.variety === '피노 누아' || it.variety === '샤르도네') return 'burgundy';
    return 'bordeaux';
  }
  function wineBottleSvg(it, opts) {
    opts = opts || {};
    const gid = 'wb' + (++uidCounter);
    const lc = WINE_LIQUID[it.type] || WINE_LIQUID['레드'];
    const accent = WINE_TYPE_COLORS[it.type] || '#7d1f33';
    const body = WINE_SHAPES[wineShapeKey(it)];
    const name = shortProd(it.winery).slice(0, 12);
    const vint = it.vintage === 'NV' ? 'NV' : String(it.vintage);
    const vari = it.variety.slice(0, 10);
    const foil = it.type === '스파클링';
    return '<svg class="' + (opts.cls || 'bottle-svg') + '" viewBox="0 0 120 210" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<defs>' +
        '<linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="' + lc[0] + '"/><stop offset=".55" stop-color="' + lc[1] + '"/><stop offset="1" stop-color="' + lc[2] + '"/>' +
        '</linearGradient>' +
        '<clipPath id="' + gid + 'c"><path d="' + body + '"/></clipPath>' +
        '<linearGradient id="' + gid + 'g" x1="0" x2="1">' +
          '<stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".32" stop-color="#fff" stop-opacity="0"/>' +
          '<stop offset=".78" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<ellipse cx="60" cy="205" rx="33" ry="4" fill="#000" opacity=".15"/>' +
      '<path d="' + body + '" fill="currentColor" opacity=".12"/>' +
      (foil
        ? '<rect x="47" y="6" width="26" height="34" rx="3" fill="#c9a227"/><rect x="47" y="30" width="26" height="5" fill="#8f6f14"/><rect x="52" y="8" width="4" height="24" rx="2" fill="#fff" opacity=".25"/>'
        : '<rect x="49" y="6" width="22" height="26" rx="2.5" fill="' + accent + '"/><rect x="49" y="6" width="22" height="4" fill="#fff" opacity=".2"/>') +
      '<path d="' + body + '" fill="url(#' + gid + ')"/>' +
      '<g clip-path="url(#' + gid + 'c)">' +
        '<rect x="14" y="0" width="92" height="210" fill="url(#' + gid + 'g)"/>' +
        '<ellipse cx="60" cy="84" rx="32" ry="5" fill="#fff" opacity=".2"/>' +
      '</g>' +
      '<path d="' + body + '" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="2"/>' +
      '<rect x="55" y="40" width="3" height="50" rx="1.5" fill="#fff" opacity=".28"/>' +
      '<rect x="33" y="108" width="54" height="64" rx="4" fill="#fbf3e4" stroke="' + accent + '" stroke-width="1.4"/>' +
      '<rect x="33" y="108" width="54" height="9" rx="3" fill="' + accent + '"/>' +
      '<text x="60" y="131" text-anchor="middle" font-family="Georgia, serif" font-size="6.6" font-weight="700" fill="#2c2016">' + esc(name) + '</text>' +
      '<text x="60" y="146" text-anchor="middle" font-family="Georgia, serif" font-size="10" font-weight="700" fill="#2c2016">' + esc(vint) + '</text>' +
      '<line x1="43" y1="151" x2="77" y2="151" stroke="' + accent + '" stroke-width=".8" opacity=".6"/>' +
      '<text x="60" y="161" text-anchor="middle" font-family="Georgia, serif" font-size="6.2" fill="#5a4632">' + esc(vari) + '</text>' +
      '<circle cx="60" cy="166" r="2" fill="' + accent + '" opacity=".85"/>' +
      '</svg>';
  }

  /* ── 사케 일러스트 ─────────────────────────────────── */
  const SAKE_TYPE_COLORS = {
    '준마이 다이긴조': '#3b5b8c', '준마이 긴조': '#3f7a9c', '다이긴조': '#6a4fa3', '긴조': '#3f8a83',
    '준마이': '#6a8f3f', '혼조조': '#8a6a3a', '나마·니고리': '#c07a8a', '스파클링': '#4a9fd8'
  };
  const SAKE_SHAPE = 'M53,30 L53,46 C53,56 36,60 36,82 L36,196 Q36,204 46,204 L74,204 Q84,204 84,196 L84,82 C84,60 67,56 67,46 L67,30 Z';

  function sakeBottleSvg(it, opts) {
    opts = opts || {};
    const gid = 'sb' + (++uidCounter);
    const accent = SAKE_TYPE_COLORS[it.type] || '#3b5b8c';
    const name = shortProd(it.brewery).slice(0, 11);
    const typeShort = it.type.replace('준마이 ', 'J·').replace('·', '·').slice(0, 9);
    return '<svg class="' + (opts.cls || 'bottle-svg') + '" viewBox="0 0 120 210" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<defs>' +
        '<linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#f6f5ea"/><stop offset=".55" stop-color="#dfe3d0"/><stop offset="1" stop-color="#aeb59e"/>' +
        '</linearGradient>' +
        '<clipPath id="' + gid + 'c"><path d="' + SAKE_SHAPE + '"/></clipPath>' +
        '<linearGradient id="' + gid + 'g" x1="0" x2="1">' +
          '<stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/>' +
          '<stop offset=".78" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".2"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<ellipse cx="60" cy="205" rx="28" ry="4" fill="#000" opacity=".15"/>' +
      '<path d="' + SAKE_SHAPE + '" fill="currentColor" opacity=".12"/>' +
      '<rect x="50" y="8" width="20" height="13" rx="2.5" fill="' + accent + '"/>' +
      '<rect x="50" y="8" width="20" height="4" fill="#fff" opacity=".22"/>' +
      '<rect x="52" y="21" width="16" height="7" rx="1.5" fill="#e6d7a8"/>' +
      '<path d="' + SAKE_SHAPE + '" fill="url(#' + gid + ')"/>' +
      '<g clip-path="url(#' + gid + 'c)">' +
        '<rect x="14" y="0" width="92" height="210" fill="url(#' + gid + 'g)"/>' +
        '<rect x="30" y="58" width="60" height="10" fill="' + accent + '" opacity=".2"/>' +
        '<ellipse cx="60" cy="86" rx="24" ry="4" fill="#fff" opacity=".3"/>' +
      '</g>' +
      '<path d="' + SAKE_SHAPE + '" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="2"/>' +
      '<rect x="36" y="108" width="48" height="64" rx="3" fill="#fbf7ec" stroke="' + accent + '" stroke-width="1.4"/>' +
      '<rect x="36" y="108" width="48" height="8" rx="2.5" fill="' + accent + '"/>' +
      '<text x="60" y="131" text-anchor="middle" font-family="Georgia, serif" font-size="7" font-weight="700" fill="#2c2016">' + esc(name) + '</text>' +
      '<text x="60" y="144" text-anchor="middle" font-family="Georgia, serif" font-size="8" font-weight="700" fill="#2c2016">' + esc(typeShort) + '</text>' +
      '<line x1="44" y1="150" x2="76" y2="150" stroke="' + accent + '" stroke-width=".8" opacity=".6"/>' +
      '<text x="60" y="160" text-anchor="middle" font-family="Georgia, serif" font-size="6.4" fill="#5a4632">精米 ' + esc(it.seimaibuai) + '% · ' + esc(abvText(it)) + '</text>' +
      '<circle cx="60" cy="166" r="2" fill="' + accent + '" opacity=".85"/>' +
      '</svg>';
  }

  /* ── 히어로용 잔·병 일러스트 ────────────────────────── */
  function beerGlassSvg(lc, opts) {
    opts = opts || {};
    const gid = 'hg' + (++uidCounter);
    return '<svg class="' + (opts.cls || 'hero-bottle') + '" viewBox="0 0 120 210" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="' + lc[0] + '"/><stop offset=".55" stop-color="' + lc[1] + '"/><stop offset="1" stop-color="' + lc[2] + '"/></linearGradient>' +
        '<clipPath id="' + gid + 'c"><path d="M34,34 L26,190 Q26,202 40,202 L80,202 Q94,202 94,190 L86,34 Z"/></clipPath></defs>' +
      '<ellipse cx="60" cy="205" rx="36" ry="4" fill="#000" opacity=".15"/>' +
      '<g clip-path="url(#' + gid + 'c)">' +
        '<rect x="20" y="54" width="80" height="160" fill="url(#' + gid + ')"/>' +
        '<ellipse cx="60" cy="55" rx="30" ry="4" fill="#fff" opacity=".35"/>' +
        '<path d="M24,34 Q28,18 44,24 Q52,12 64,22 Q78,14 84,26 Q94,26 92,38 L90,54 L28,54 Z" fill="#fff8ea"/>' +
        '<rect x="20" y="46" width="80" height="10" fill="#fff8ea" opacity=".95"/>' +
        '<circle cx="48" cy="98" r="2" fill="#fff" opacity=".5"/><circle cx="66" cy="122" r="1.6" fill="#fff" opacity=".45"/><circle cx="56" cy="152" r="2.2" fill="#fff" opacity=".4"/>' +
      '</g>' +
      '<path d="M34,34 L26,190 Q26,202 40,202 L80,202 Q94,202 94,190 L86,34" fill="none" stroke="#dfe6ea" stroke-width="2.5" opacity=".8"/>' +
      '<path d="M86,34 L94,190" stroke="#fff" stroke-width="3" opacity=".25"/>' +
      '</svg>';
  }
  function wheatGlassSvg(lc, opts) {
    opts = opts || {};
    const gid = 'wg' + (++uidCounter);
    return '<svg class="' + (opts.cls || 'hero-bottle') + '" viewBox="0 0 120 210" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="' + lc[0] + '"/><stop offset=".55" stop-color="' + lc[1] + '"/><stop offset="1" stop-color="' + lc[2] + '"/></linearGradient>' +
        '<clipPath id="' + gid + 'c"><path d="M40,30 C40,50 30,60 28,84 C26,120 30,170 38,196 Q42,204 52,204 L68,204 Q78,204 82,196 C90,170 94,120 92,84 C90,60 80,50 80,30 Z"/></clipPath></defs>' +
      '<ellipse cx="60" cy="205" rx="34" ry="4" fill="#000" opacity=".15"/>' +
      '<g clip-path="url(#' + gid + 'c)">' +
        '<rect x="20" y="50" width="80" height="160" fill="url(#' + gid + ')"/>' +
        '<ellipse cx="60" cy="51" rx="24" ry="4" fill="#fff" opacity=".4"/>' +
        '<path d="M32,30 Q36,16 48,22 Q56,10 66,20 Q78,12 82,24 Q92,24 90,34 L88,50 L30,50 Z" fill="#fff8ea"/>' +
        '<rect x="20" y="42" width="80" height="10" fill="#fff8ea" opacity=".95"/>' +
        '<circle cx="52" cy="96" r="2" fill="#fff" opacity=".5"/><circle cx="70" cy="130" r="1.7" fill="#fff" opacity=".45"/>' +
      '</g>' +
      '<path d="M40,30 C40,50 30,60 28,84 C26,120 30,170 38,196 Q42,204 52,204 L68,204 Q78,204 82,196 C90,170 94,120 92,84 C90,60 80,50 80,30" fill="none" stroke="#dfe6ea" stroke-width="2.4" opacity=".8"/>' +
      '</svg>';
  }
  function wineGlassSvg(lc, opts) {
    opts = opts || {};
    const gid = 'wg' + (++uidCounter);
    return '<svg class="' + (opts.cls || 'hero-bottle') + '" viewBox="0 0 120 210" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="' + lc[0] + '"/><stop offset=".55" stop-color="' + lc[1] + '"/><stop offset="1" stop-color="' + lc[2] + '"/></linearGradient>' +
        '<clipPath id="' + gid + 'c"><path d="M28,26 C28,80 38,122 60,128 C82,122 92,80 92,26 Z"/></clipPath></defs>' +
      '<ellipse cx="60" cy="198" rx="32" ry="6" fill="#dfe6ea" opacity=".75"/>' +
      '<rect x="58" y="126" width="4" height="68" fill="#dfe6ea" opacity=".8"/>' +
      '<g clip-path="url(#' + gid + 'c)">' +
        '<rect x="20" y="64" width="80" height="70" fill="url(#' + gid + ')"/>' +
        '<ellipse cx="60" cy="65" rx="30" ry="5" fill="' + lc[0] + '" opacity=".9"/>' +
        '<ellipse cx="60" cy="65" rx="30" ry="5" fill="#fff" opacity=".25"/>' +
      '</g>' +
      '<path d="M28,26 C28,80 38,122 60,128 C82,122 92,80 92,26" fill="none" stroke="#dfe6ea" stroke-width="2.4" opacity=".85"/>' +
      '<path d="M86,34 C86,78 80,112 64,124" fill="none" stroke="#fff" stroke-width="3" opacity=".35"/>' +
      '</svg>';
  }
  function fluteSvg(lc, opts) {
    opts = opts || {};
    const gid = 'fl' + (++uidCounter);
    return '<svg class="' + (opts.cls || 'hero-bottle') + '" viewBox="0 0 120 210" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="' + lc[0] + '"/><stop offset=".55" stop-color="' + lc[1] + '"/><stop offset="1" stop-color="' + lc[2] + '"/></linearGradient>' +
        '<clipPath id="' + gid + 'c"><path d="M44,22 C44,70 50,116 60,122 C70,116 76,70 76,22 Z"/></clipPath></defs>' +
      '<ellipse cx="60" cy="198" rx="26" ry="5" fill="#dfe6ea" opacity=".75"/>' +
      '<rect x="58.5" y="120" width="3" height="74" fill="#dfe6ea" opacity=".8"/>' +
      '<g clip-path="url(#' + gid + 'c)">' +
        '<rect x="36" y="40" width="48" height="90" fill="url(#' + gid + ')"/>' +
        '<circle cx="56" cy="80" r="1.6" fill="#fff" opacity=".55"/><circle cx="64" cy="100" r="1.4" fill="#fff" opacity=".5"/><circle cx="58" cy="112" r="1.2" fill="#fff" opacity=".45"/>' +
      '</g>' +
      '<path d="M44,22 C44,70 50,116 60,122 C70,116 76,70 76,22" fill="none" stroke="#dfe6ea" stroke-width="2.2" opacity=".85"/>' +
      '<path d="M73,30 C73,70 68,104 62,118" fill="none" stroke="#fff" stroke-width="2.4" opacity=".35"/>' +
      '</svg>';
  }
  function tokkuriSvg(accent, opts) {
    opts = opts || {};
    const gid = 'tk' + (++uidCounter);
    const shape = 'M52,34 L52,56 C52,64 28,74 28,116 C28,160 40,204 60,204 C80,204 92,160 92,116 C92,74 68,64 68,56 L68,34 Z';
    return '<svg class="' + (opts.cls || 'hero-bottle') + '" viewBox="0 0 120 210" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="#fbf8f0"/><stop offset=".6" stop-color="#ece5d6"/><stop offset="1" stop-color="#c9bfa9"/></linearGradient>' +
        '<clipPath id="' + gid + 'c"><path d="' + shape + '"/></clipPath></defs>' +
      '<ellipse cx="60" cy="205" rx="32" ry="4" fill="#000" opacity=".15"/>' +
      '<rect x="50" y="24" width="20" height="12" rx="2.5" fill="#c9a227"/>' +
      '<path d="' + shape + '" fill="url(#' + gid + ')"/>' +
      '<g clip-path="url(#' + gid + 'c)">' +
        '<rect x="20" y="98" width="80" height="12" fill="' + accent + '" opacity=".5"/>' +
        '<rect x="20" y="120" width="80" height="3" fill="' + accent + '" opacity=".4"/>' +
      '</g>' +
      '<path d="' + shape + '" fill="none" stroke="#b7ad98" stroke-width="2"/>' +
      '<text x="60" y="154" text-anchor="middle" font-family="Georgia, serif" font-size="30" font-weight="700" fill="' + accent + '">酒</text>' +
      '</svg>';
  }
  function ochokoSvg(accent, opts) {
    opts = opts || {};
    const gid = 'oc' + (++uidCounter);
    return '<svg class="' + (opts.cls || 'hero-bottle') + '" viewBox="0 0 120 210" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="#fbf8f0"/><stop offset=".6" stop-color="#ece5d6"/><stop offset="1" stop-color="#c9bfa9"/></linearGradient></defs>' +
      '<ellipse cx="60" cy="178" rx="24" ry="6" fill="#000" opacity=".12"/>' +
      '<path d="M22,62 Q22,156 60,170 Q98,156 98,62 Z" fill="url(#' + gid + ')" stroke="#b7ad98" stroke-width="2"/>' +
      '<ellipse cx="60" cy="62" rx="38" ry="8" fill="#f6f5ea" stroke="#b7ad98" stroke-width="2"/>' +
      '<ellipse cx="60" cy="64" rx="30" ry="5" fill="#e9ecd9"/>' +
      '<path d="M42,98 Q44,128 54,142" fill="none" stroke="' + accent + '" stroke-width="3" opacity=".55" stroke-linecap="round"/>' +
      '</svg>';
  }

  function heroBeer() {
    const pils = BEER_LIQUID['라거·필스너'], ipa = BEER_LIQUID['IPA·NEIPA'], stout = BEER_LIQUID['스타우트·포터'], wheat = BEER_LIQUID['바이젠·화이트'];
    return beerGlassSvg(pils, { cls: 'hero-bottle' }) +
      beerBottleSvg(CATS.beer.byId.get('sierra-nevada-pale-ale'), { cls: 'hero-bottle' }) +
      wheatGlassSvg(wheat, { cls: 'hero-bottle' }) +
      beerBottleSvg(CATS.beer.byId.get('guinness-draught'), { cls: 'hero-bottle' }) +
      beerGlassSvg(stout, { cls: 'hero-bottle' });
  }
  function heroWine() {
    return fluteSvg(WINE_LIQUID['스파클링'], { cls: 'hero-bottle' }) +
      wineBottleSvg(CATS.wine.byId.get('chateau-margaux'), { cls: 'hero-bottle' }) +
      wineGlassSvg(WINE_LIQUID['레드'], { cls: 'hero-bottle' }) +
      wineBottleSvg(CATS.wine.byId.get('dom-perignon'), { cls: 'hero-bottle' }) +
      wineGlassSvg(WINE_LIQUID['화이트'], { cls: 'hero-bottle' });
  }
  function heroSake() {
    return ochokoSvg('#3b5b8c', { cls: 'hero-bottle' }) +
      sakeBottleSvg(CATS.sake.byId.get('dassai-23'), { cls: 'hero-bottle' }) +
      tokkuriSvg('#3b5b8c', { cls: 'hero-bottle' }) +
      sakeBottleSvg(CATS.sake.byId.get('kubota-manju'), { cls: 'hero-bottle' }) +
      ochokoSvg('#b23a5a', { cls: 'hero-bottle' });
  }

  /* ══════════════════════════════════════════════════
     1. 카테고리 설정 (위스키 · 맥주 · 와인 · 사케)
     ══════════════════════════════════════════════════ */
  const REGION_ORDER_W = ['스페이사이드', '하이랜드', '아일라', '아일랜즈', '캠벨타운', '로우랜드', '켄터키', '테네시', '아일랜드', '일본', '대만', '인도', '호주', '웨일스'];
  const WHISKY_REGION_OPTS = [
    { group: '스코틀랜드', value: '스페이사이드' }, { group: '스코틀랜드', value: '하이랜드' },
    { group: '스코틀랜드', value: '아일라' }, { group: '스코틀랜드', value: '아일랜즈' },
    { group: '스코틀랜드', value: '캠벨타운' }, { group: '스코틀랜드', value: '로우랜드' },
    { group: '아메리카', value: '켄터키' }, { group: '아메리카', value: '테네시' },
    { group: '아메리카', value: '미국', label: '미국 (켄터키·테네시 전체)' },
    { group: '아시아 · 월드', value: '아일랜드' }, { group: '아시아 · 월드', value: '일본' },
    { group: '아시아 · 월드', value: '대만' }, { group: '아시아 · 월드', value: '인도' },
    { group: '아시아 · 월드', value: '호주' }, { group: '아시아 · 월드', value: '웨일스' },
    { group: '아시아 · 월드', value: '기타 월드', label: '기타 월드 (인도·호주·웨일스)' }
  ];
  function matchWhiskyRegion(w, val) {
    if (!val) return true;
    if (val === '미국') return w.country === '미국';
    if (val === '기타 월드') return ['인도', '호주', '웨일스'].includes(w.region);
    return w.region === val;
  }

  const BEER_TYPE_ORDER = ['라거·필스너', '페일에일', 'IPA·NEIPA', '바이젠·화이트', '스타우트·포터', '트라피스트·벨지안', '사워·람빅', '한국 크래프트'];
  const BEER_COUNTRY_ORDER = ['체코', '네덜란드', '멕시코', '일본', '중국', '독일', '벨기에', '미국', '영국', '아일랜드', '스코틀랜드', '호주', '한국'];
  const WINE_TYPE_ORDER = ['레드', '화이트', '스파클링', '로제', '주정강화', '디저트'];
  const WINE_COUNTRY_ORDER = ['프랑스', '이탈리아', '스페인', '미국', '칠레', '아르헨티나', '호주', '뉴질랜드', '독일', '포르투갈'];
  const WINE_BODY_ORDER = ['라이트', '미디엄', '풀'];
  const WINE_SWEET_ORDER = ['드라이', '오프드라이', '세미스위트', '스위트'];
  const SAKE_TYPE_ORDER = ['준마이 다이긴조', '준마이 긴조', '다이긴조', '긴조', '준마이', '혼조조', '나마·니고리', '스파클링'];
  const SAKE_REGION_ORDER = ['니가타', '효고', '야마구치', '교토', '야마가타', '후쿠이', '후쿠시마', '야마나시', '에히메'];

  function orderedUnique(items, key, order) {
    const present = Array.from(new Set(items.map(i => i[key])));
    const out = (order || []).filter(v => present.includes(v));
    present.forEach(v => { if (!out.includes(v)) out.push(v); });
    return out;
  }
  function sortedBands(items) {
    const bands = Array.from(new Set(items.map(i => i.price_krw_band)));
    bands.sort((a, b) => priceWon(a) - priceWon(b));
    return bands;
  }
  function optList(values) { return values.map(v => ({ value: v, label: v })); }

  const CATS = {
    whisky: {
      id: 'whisky', emoji: '🥃', ko: '위스키', en: 'WHISKY',
      doc: window.WHISKY_DATA || { whiskies: [] }, listKey: 'whiskies',
      axes: [
        { key: 'peat_smoke', label: '피트·스모키', short: '피트' },
        { key: 'sherry_dried', label: '셰리·건과일', short: '셰리' },
        { key: 'fruit_floral', label: '과일·플로럴', short: '과일' },
        { key: 'vanilla_honey', label: '바닐라·꿀', short: '바닐라' },
        { key: 'spicy_oak', label: '스파이시·오크', short: '스파이스' }
      ],
      producer: shortDist, producerLabel: '증류소', regionOf: it => it.region,
      hero: {
        eyebrow: 'SINGLE MALT · BOURBON · BLENDED · WORLD',
        title: '위스키 도감 <span class="h1-dot">·</span> <span class="h1-accent">내게 맞는 위스키 파인더</span>',
        lead: '110종의 스카치·아메리칸·아이리시·재패니식·월드 위스키를 <strong>사진</strong>, <strong>5축 맛 프로파일</strong>, <strong>제조 방식</strong>으로 살펴보고 내 입맛에 맞는 한 병을 찾아보세요.'
      },
      heroHtml: () => ['lagavulin-16', 'macallan-12-sherry', 'glenfiddich-12', 'ardbeg-10', 'hibiki-harmony']
        .map(id => CATS.whisky.byId.get(id)).filter(Boolean).map(w => bottleSvg(w, { cls: 'hero-bottle' })).join(''),
      statLabels: ['수록 위스키', '실사 사진 (Wikimedia)', '증류소', '산지'],
      exploreTitle: '위스키 탐색 &amp; 교차 필터',
      exploreDesc: '종류 · 산지 · 캐스크 · 가격대 · 피트 유무 · 키워드를 조합해 110종을 즉시 걸러냅니다. 카드의 <strong>비교 담기</strong>로 최대 3병을 나란히 비교할 수 있어요.',
      searchPlaceholder: '위스키 · 증류소 · 키워드 검색 (한글/영문, 예: 셰리, 피트, Islay)',
      emptyText: '조건에 맞는 위스키가 없습니다. 필터를 조금 넓혀 보세요. 🥃',
      finderTitle: '내게 맞는 위스키 파인더',
      finderDesc: '다섯 축의 맛 선호와 음용 목적 · 예산 · 도수를 고르면, 전체 110종 DB와의 코사인 유사도 + 가중 거리로 매칭률(%)을 실시간 계산해 상위 추천을 보여줍니다.',
      radarTitle: '내 취향 vs 추천 위스키',
      guideTitle: '제조 방식 · 산지 도감',
      guideDesc: '보리가 위스키가 되기까지의 6단계를 눌러 따라가 보고, 산지별 맛의 지형과 내 위스키가 어디서 왔는지 확인해 보세요.',
      processHeading: '위스키 제조 6단계 — 직접 눌러 보세요',
      regionGuideTitle: '산지 특성 가이드',
      regionSub: '카드의 맛 경향은 수록된 위스키 DB의 5축 값을 평균낸 값입니다. 카드를 누르면 그 산지로 도감이 필터링됩니다.',
      glossaryTitle: '위스키 용어 사전',
      glossaryDesc: '라벨에서 마주치는 약어부터 제조·캐스크 용어까지, 검색하거나 탭으로 골라 빠르게 확인하세요.',
      glossaryPlaceholder: '용어 검색 (예: NAS, 셰리, PPM, 피니시)',
      craftHeading: '제조 · 증류소 이야기',
      filters: [
        { key: 'type', label: '종류', allLabel: '전체 종류', options: items => optList(orderedUnique(items, 'type')), match: (i, v) => i.type === v, chip: v => v },
        { key: 'region', label: '산지', allLabel: '전체 산지', options: () => WHISKY_REGION_OPTS, match: matchWhiskyRegion, chip: v => v },
        { key: 'cask', label: '캐스크', allLabel: '전체 캐스크', options: items => {
            const casks = []; items.forEach(w => w.cask_family.forEach(c => { if (!casks.includes(c)) casks.push(c); }));
            const order = ['버번 배럴', '셰리', '포트', '와인', '아메리칸 오크', '새 오크', '미즈나라', '럼'];
            const out = order.filter(c => casks.includes(c)).concat(casks.filter(c => !order.includes(c)));
            return optList(out);
          }, match: (i, v) => i.cask_family.includes(v), chip: v => '캐스크: ' + v },
        { key: 'price', label: '가격대', allLabel: '전체 가격대', options: items => optList(sortedBands(items)), match: (i, v) => i.price_krw_band === v, chip: v => '가격: ' + v },
        { key: 'peat', label: '피트', allLabel: null, options: () => [
            { value: '', label: '피트 무관' }, { value: 'none', label: '피트 없음' },
            { value: 'any', label: '피트 있음 (약~강)' }, { value: 'strong', label: '강한 피트만' }
          ], match: (i, v) => v === 'none' ? i.peat_level === 0 : (v === 'any' ? i.peat_level !== 0 : i.peat_level === 3),
          chip: v => ({ none: '피트 없음', any: '피트 있음', strong: '강한 피트' }[v] || v) }
      ],
      sorts: [
        { value: 'default', label: '추천순' },
        { value: 'name', label: '이름 가나다순', cmp: (a, b) => a.name_ko.localeCompare(b.name_ko, 'ko') },
        { value: 'abv_desc', label: '도수 높은순', cmp: (a, b) => b.abv - a.abv },
        { value: 'abv_asc', label: '도수 낮은순', cmp: (a, b) => a.abv - b.abv },
        { value: 'price_asc', label: '가격 낮은순', cmp: (a, b) => priceWon(a.price_krw_band) - priceWon(b.price_krw_band) },
        { value: 'price_desc', label: '가격 높은순', cmp: (a, b) => priceWon(b.price_krw_band) - priceWon(a.price_krw_band) },
        { value: 'peat_desc', label: '피트 강한순', cmp: (a, b) => b.peat_level - a.peat_level || b.flavor.peat_smoke - a.flavor.peat_smoke }
      ],
      cardMeta: w => shortDist(w) + ' · ' + w.region + ' · ' + abvText(w) + ' · ' + ageText(w),
      cardBadgeHtml: w => '<span class="badge peat-' + w.peat_level + '">' + PEAT_LABEL[w.peat_level] + '</span>',
      detailBadgesHtml: w => '<span class="badge type">' + esc(w.type) + '</span>' + CATS.whisky.cardBadgeHtml(w) + '<span class="badge">' + esc(w.region) + '</span><span class="badge">' + esc(w.price_tier) + '</span>',
      detailSub: w => shortDist(w),
      recMeta: w => w.type + ' · ' + w.region + ' · ' + abvText(w) + ' · ' + w.price_krw_band,
      finderMeta: w => w.region + ' · ' + abvText(w) + ' · ' + ageText(w) + ' · ' + w.price_krw_band + ' · ' + w.price_tier,
      itemSvg: (w, opts) => bottleSvg(w, opts),
      detailSpecs: w => [
        ['증류소', esc(shortDist(w))], ['종류', esc(w.type)], ['산지 · 국가', esc(w.region) + ' · ' + esc(w.country)],
        ['도수', esc(abvText(w))], ['숙성', esc(ageText(w))], ['가격대', esc(w.price_krw_band) + ' (' + esc(w.price_tier) + ')'],
        ['캐스크', esc(w.cask), true], ['피트', esc(w.peat), true], ['논칠필터 · 캐스크 스트렝스', esc(w.ncf_cs), true]
      ],
      compareRows: w => [
        ['도수 · 숙성 · 등급', '<strong>' + esc(abvText(w)) + '</strong> · ' + esc(ageText(w)) + ' · ' + esc(w.price_tier)],
        ['종류 · 산지', esc(w.type) + ' · ' + esc(w.region) + ' (' + esc(w.country) + ')'],
        ['증류소', esc(shortDist(w))], ['캐스크', esc(w.cask)], ['피트', esc(w.peat)],
        ['논칠필터 · CS', esc(w.ncf_cs)], ['가격대', '<strong>' + esc(w.price_krw_band) + '</strong>'],
        ['테이스팅', 'Nose · ' + esc(w.tasting.nose) + '<br>Palate · ' + esc(w.tasting.palate) + '<br>Finish · ' + esc(w.tasting.finish)]
      ],
      detailSubmedia: w => {
        const img = w.image || {};
        const dimg = w.distillery_image;
        const kind = img.kind || 'bottle';
        if (dimg) {
          return '<div class="detail-submedia">' +
            '<div class="mini-bottle">' + bottleSvg(w) + '</div>' +
            '<figure><span class="img-slot" data-wid="' + w.id + '" data-src="' + esc(dimg.url) + '" data-kind="distillery" data-alt="' + esc(shortDist(w)) + ' 증류소"></span>' +
            '<figcaption>도감 일러스트(왼쪽)와 증류소 실사 사진 — ' + esc(dimg.title) + ' (' + esc(dimg.license || '') + ')</figcaption></figure>' +
          '</div>';
        }
        return '<div class="detail-submedia">' +
          '<div class="mini-bottle">' + bottleSvg(w) + '</div>' +
          '<p class="photo-credit">' + (kind === 'distillery' ? '병 실사 사진은 Wikimedia Commons에 없어, 도감 일러스트와 검증된 증류소 사진으로 대체했습니다.' : '도감 일러스트 — 액체 색과 병 실루엣을 위스키 스타일에 맞춰 그렸습니다.') + '</p>' +
        '</div>';
      },
      finder: {
        defaultValues: { peat_smoke: 35, sherry_dried: 40, fruit_floral: 50, vanilla_honey: 50, spicy_oak: 35 },
        presets: (() => {
          const labels = { easy: '부드러운 입문', sherry: '셰리 러버', peat: '피트 러버', highball: '하이볼·가성비' };
          const out = {};
          Object.keys(EXTRA.PRESETS).forEach(k => {
            const p = EXTRA.PRESETS[k];
            out[k] = {
              label: labels[k] || k, values: Object.assign({}, p.values), purpose: p.purpose,
              budget: p.budget === 'any' ? 'any' : String(Number(p.budget) * 10000), abv: p.abv
            };
          });
          return out;
        })(),
        purposes: [
          { value: 'any', label: '무관' }, { value: '입문', label: '입문' }, { value: '니트', label: '니트' },
          { value: '하이볼', label: '하이볼' }, { value: '선물', label: '선물' }
        ],
        budgets: [
          { value: 'any', label: '전체 예산' }, { value: '50000', label: '5만원 이하' }, { value: '100000', label: '10만원 이하' },
          { value: '200000', label: '20만원 이하' }, { value: '300000', label: '30만원 이하' }
        ],
        abvs: [
          { value: 'any', label: '무관' }, { value: 'low', label: '낮게 (40% 이하)' }, { value: 'mid', label: '중간 (40~46%)' },
          { value: 'high', label: '높게 (46% 이상)' }, { value: 'cs', label: '캐스크 스트렝스만' }
        ],
        abvMatch: (w, pref) => {
          if (pref === 'any') return true;
          if (pref === 'low') return w.abv <= 40;
          if (pref === 'mid') return w.abv > 40 && w.abv < 46;
          if (pref === 'high') return w.abv >= 46;
          if (pref === 'cs') return /캐스크 스트렝스|\(CS/.test(w.ncf_cs);
          return true;
        },
        boost: (w, purpose) => {
          let d = 0;
          const tags = w.tags.join(' ');
          if (purpose === '입문') {
            if (tags.includes('입문자 추천') || w.price_tier === '입문') d += 8;
            if (w.peat_level === 3) d -= 12; else if (w.peat_level === 2) d -= 4;
          } else if (purpose === '니트') {
            if (/캐스크 스트렝스|논칠필터/.test(w.ncf_cs)) d += 4;
            if (w.peat_level >= 2) d += 2;
            if (tags.includes('하이볼 최강')) d -= 4;
          } else if (purpose === '하이볼') {
            if (tags.includes('하이볼 최강')) d += 12;
            if (w.abv <= 43 && w.peat_level <= 1) d += 5;
            if (w.abv > 50 || w.peat_level === 3) d -= 12;
            if (w.price_tier === '하이엔드') d -= 6;
          } else if (purpose === '선물') {
            if (tags.includes('선물용')) d += 10;
            if (w.price_tier === '프리미엄' || w.price_tier === '하이엔드') d += 5;
            if (w.price_tier === '입문') d -= 4;
          }
          return d;
        }
      },
      process: EXTRA.PROCESS,
      regionGuide: EXTRA.REGION_GUIDE,
      regionFilterKey: 'region',
      regionMatch: (it, key) => key === '미국' ? it.country === '미국' : it.region === key,
      glossary: EXTRA.GLOSSARY,
      glossaryCats: ['전체', '기초', '제조', '캐스크', '피트·맛', '등급·표기'],
      guidesTitle: '산지별 맛 지형'
    },

    beer: {
      id: 'beer', emoji: '🍺', ko: '맥주', en: 'BEER',
      doc: window.BEER_DATA || { beers: [] }, listKey: 'beers',
      axes: [
        { key: 'hop_citrus', label: '홉·시트러스', short: '홉', radarLabel: '홉·시트러스' },
        { key: 'malt_grain', label: '몰트·곡물', short: '몰트', radarLabel: '몰트·곡물' },
        { key: 'fruity_ester', label: '과일·에스테르', short: '과일', radarLabel: '과일·에스테르' },
        { key: 'roast_chocolate', label: '로스트·초콜릿', short: '로스트', radarLabel: '로스트·초콜릿' },
        { key: 'sour_dry', label: '산미·드라이', short: '산미', radarLabel: '산미·드라이' }
      ],
      producer: it => shortProd(it.brewery), producerLabel: '양조장', regionOf: it => it.region,
      hero: {
        eyebrow: 'LAGER · PALE ALE · IPA · WEIZEN · STOUT · SOUR · CRAFT',
        title: '맥주 도감 <span class="h1-dot">·</span> <span class="h1-accent">내게 맞는 맥주 파인더</span>',
        lead: '58종의 라거·페일에일·IPA·바이젠·스타우트·트라피스트·사워·한국 크래프트를 <strong>사진</strong>, <strong>5축 맛 프로파일</strong>, <strong>양조 방식</strong>으로 살펴보고 내 입맛에 맞는 한 잔을 찾아보세요.'
      },
      heroHtml: heroBeer,
      statLabels: ['수록 맥주', '실사 사진 (Wikimedia)', '양조장', '산지'],
      exploreTitle: '맥주 탐색 &amp; 교차 필터',
      exploreDesc: '스타일 · 산지 · 도수 · IBU · 가격대 · 키워드를 조합해 58종을 즉시 걸러냅니다. 카드의 <strong>비교 담기</strong>로 최대 3종을 나란히 비교할 수 있어요.',
      searchPlaceholder: '맥주 · 양조장 · 키워드 검색 (예: IPA, 스타우트, Guinness)',
      emptyText: '조건에 맞는 맥주가 없습니다. 필터를 조금 넓혀 보세요. 🍺',
      finderTitle: '내게 맞는 맥주 파인더',
      finderDesc: '다섯 축의 맛 선호(홉·몰트·과일·로스트·산미)와 음용 목적 · 예산 · 도수를 고르면, 전체 58종 DB와의 코사인 유사도 + 가중 거리로 매칭률(%)을 실시간 계산해 상위 추천을 보여줍니다.',
      radarTitle: '내 취향 vs 추천 맥주',
      guideTitle: '양조 방식 · 산지 도감',
      guideDesc: '보리와 홉이 맥주가 되기까지의 6단계를 눌러 따라가 보고, 산지별 스타일 지형과 내 맥주가 어디서 왔는지 확인해 보세요.',
      processHeading: '맥주 양조 6단계 — 직접 눌러 보세요',
      regionGuideTitle: '산지별 스타일 가이드',
      regionSub: '카드의 맛 경향은 수록된 맥주 DB의 5축 값을 평균낸 값입니다. 카드를 누르면 그 산지로 도감이 필터링됩니다.',
      glossaryTitle: '맥주 용어 사전',
      glossaryDesc: '라거·에일 효모부터 IBU, 홉, 발효 방식까지 검색하거나 탭으로 골라 빠르게 확인하세요.',
      glossaryPlaceholder: '용어 검색 (예: 라거, IBU, 홉, 발효)',
      craftHeading: '양조 · 양조장 이야기',
      filters: [
        { key: 'type', label: '종류', allLabel: '전체 종류', options: items => optList(orderedUnique(items, 'type', BEER_TYPE_ORDER)), match: (i, v) => i.type === v, chip: v => v },
        { key: 'country', label: '산지', allLabel: '전체 산지', options: items => optList(orderedUnique(items, 'country', BEER_COUNTRY_ORDER)), match: (i, v) => i.country === v, chip: v => v },
        { key: 'abv', label: '도수', allLabel: '도수 무관', options: () => [
            { value: '', label: '도수 무관' }, { value: 'low', label: '4.5% 이하' }, { value: 'mid', label: '4.5~6%' },
            { value: 'high', label: '6~8%' }, { value: 'strong', label: '8% 이상' }
          ], match: (i, v) => v === 'low' ? i.abv <= 4.5 : v === 'mid' ? (i.abv > 4.5 && i.abv < 6) : v === 'high' ? (i.abv >= 6 && i.abv < 8) : i.abv >= 8,
          chip: v => '도수: ' + ({ low: '4.5% 이하', mid: '4.5~6%', high: '6~8%', strong: '8% 이상' }[v] || v) },
        { key: 'ibu', label: 'IBU', allLabel: 'IBU 무관', options: () => [
            { value: '', label: 'IBU 무관' }, { value: 'low', label: '20 이하 (순함)' }, { value: 'mid', label: '21~40' },
            { value: 'high', label: '41~60' }, { value: 'very', label: '61 이상 (쌉싸름)' }
          ], match: (i, v) => v === 'low' ? i.ibu <= 20 : v === 'mid' ? (i.ibu > 20 && i.ibu <= 40) : v === 'high' ? (i.ibu > 40 && i.ibu <= 60) : i.ibu > 60,
          chip: v => 'IBU: ' + ({ low: '20 이하', mid: '21~40', high: '41~60', very: '61 이상' }[v] || v) },
        { key: 'price', label: '가격대', allLabel: '전체 가격대', options: items => optList(sortedBands(items)), match: (i, v) => i.price_krw_band === v, chip: v => '가격: ' + v }
      ],
      sorts: [
        { value: 'default', label: '추천순' },
        { value: 'name', label: '이름 가나다순', cmp: (a, b) => a.name_ko.localeCompare(b.name_ko, 'ko') },
        { value: 'abv_desc', label: '도수 높은순', cmp: (a, b) => b.abv - a.abv },
        { value: 'abv_asc', label: '도수 낮은순', cmp: (a, b) => a.abv - b.abv },
        { value: 'ibu_desc', label: 'IBU 높은순', cmp: (a, b) => b.ibu - a.ibu },
        { value: 'price_asc', label: '가격 낮은순', cmp: (a, b) => priceWon(a.price_krw_band) - priceWon(b.price_krw_band) },
        { value: 'price_desc', label: '가격 높은순', cmp: (a, b) => priceWon(b.price_krw_band) - priceWon(a.price_krw_band) }
      ],
      cardMeta: it => shortProd(it.brewery) + ' · ' + it.region + ' · ' + abvText(it) + ' · IBU ' + it.ibu,
      cardBadgeHtml: it => '<span class="badge info">IBU ' + it.ibu + '</span>',
      detailBadgesHtml: it => '<span class="badge type">' + esc(it.type) + '</span>' + CATS.beer.cardBadgeHtml(it) + '<span class="badge">' + esc(it.region) + '</span><span class="badge">' + esc(it.price_tier) + '</span>',
      detailSub: it => shortProd(it.brewery),
      recMeta: it => it.type + ' · ' + it.region + ' · ' + abvText(it) + ' · ' + it.price_krw_band,
      finderMeta: it => it.region + ' · ' + abvText(it) + ' · IBU ' + it.ibu + ' · ' + it.price_krw_band + ' · ' + it.price_tier,
      itemSvg: (it, opts) => beerBottleSvg(it, opts),
      detailSpecs: it => [
        ['양조장', esc(shortProd(it.brewery))], ['스타일', esc(it.type)], ['산지 · 국가', esc(it.region) + ' · ' + esc(it.country)],
        ['도수', esc(abvText(it))], ['IBU', 'IBU ' + esc(it.ibu)], ['가격대', esc(it.price_krw_band) + ' (' + esc(it.price_tier) + ')']
      ],
      compareRows: it => [
        ['스타일 · 산지', esc(it.type) + ' · ' + esc(it.region) + ' (' + esc(it.country) + ')'],
        ['양조장', esc(shortProd(it.brewery))],
        ['도수 · IBU', '<strong>' + esc(abvText(it)) + '</strong> · IBU ' + esc(it.ibu)],
        ['가격대', '<strong>' + esc(it.price_krw_band) + '</strong>'],
        ['테이스팅', 'Nose · ' + esc(it.tasting.nose) + '<br>Palate · ' + esc(it.tasting.palate) + '<br>Finish · ' + esc(it.tasting.finish)],
        ['음용법', esc(it.serve)]
      ],
      detailSubmedia: it => detailSubGeneric('beer', it),
      finder: {
        defaultValues: { hop_citrus: 45, malt_grain: 50, fruity_ester: 35, roast_chocolate: 20, sour_dry: 30 },
        presets: {
          lager: { label: '라거 입문', values: { hop_citrus: 40, malt_grain: 50, fruity_ester: 15, roast_chocolate: 5, sour_dry: 35 }, purpose: '가벼운 목넘김', budget: '10000', abv: 'low' },
          hop: { label: 'IPA 홉 러버', values: { hop_citrus: 90, malt_grain: 45, fruity_ester: 55, roast_chocolate: 10, sour_dry: 25 }, purpose: '홉 향 가득', budget: 'any', abv: 'mid' },
          stout: { label: '스타우트 러버', values: { hop_citrus: 25, malt_grain: 55, fruity_ester: 30, roast_chocolate: 90, sour_dry: 20 }, purpose: '묵직한 한 잔', budget: 'any', abv: 'high' },
          sour: { label: '사워·과일', values: { hop_citrus: 15, malt_grain: 40, fruity_ester: 70, roast_chocolate: 5, sour_dry: 85 }, purpose: '안주 페어링', budget: 'any', abv: 'mid' }
        },
        purposes: [
          { value: 'any', label: '무관' }, { value: '가벼운 목넘김', label: '가벼운 목넘김' }, { value: '홉 향 가득', label: '홉 향 가득' },
          { value: '묵직한 한 잔', label: '묵직한 한 잔' }, { value: '안주 페어링', label: '안주 페어링' }
        ],
        budgets: [
          { value: 'any', label: '전체 예산' }, { value: '5000', label: '5천원 이하' }, { value: '10000', label: '1만원 이하' },
          { value: '20000', label: '2만원 이하' }, { value: '50000', label: '5만원 이하' }
        ],
        abvs: [
          { value: 'any', label: '무관' }, { value: 'low', label: '낮게 (4.5% 이하)' }, { value: 'mid', label: '중간 (4.5~6%)' },
          { value: 'high', label: '높게 (6~8%)' }, { value: 'strong', label: '강하게 (8% 이상)' }
        ],
        abvMatch: (it, pref) => {
          if (pref === 'any') return true;
          if (pref === 'low') return it.abv <= 4.5;
          if (pref === 'mid') return it.abv > 4.5 && it.abv < 6;
          if (pref === 'high') return it.abv >= 6 && it.abv < 8;
          if (pref === 'strong') return it.abv >= 8;
          return true;
        },
        boost: (it, purpose) => {
          let d = 0;
          const tags = it.tags.join(' ');
          if (purpose === '가벼운 목넘김') {
            if (it.abv <= 5 && it.ibu <= 30) d += 10;
            if (/가벼움|청량|라거|가성비|크리스프/.test(tags)) d += 4;
            if (it.abv > 7) d -= 10;
            if (it.ibu > 50) d -= 8;
            if (it.flavor.roast_chocolate >= 60) d -= 8;
          } else if (purpose === '홉 향 가득') {
            if (it.flavor.hop_citrus >= 65) d += 8;
            if (it.ibu >= 45) d += 6;
            if (/IPA|홉|열대과일|홉 향/.test(tags)) d += 5;
            if (it.flavor.hop_citrus < 35) d -= 8;
          } else if (purpose === '묵직한 한 잔') {
            if (it.flavor.roast_chocolate >= 55 || it.abv >= 8) d += 10;
            if (/스타우트|트라피스트|묵직|임페리얼|하이엔드/.test(tags)) d += 5;
            if (it.abv < 5 && it.flavor.roast_chocolate < 40) d -= 6;
          } else if (purpose === '안주 페어링') {
            if (it.flavor.sour_dry >= 35 && it.flavor.sour_dry <= 75) d += 5;
            if (it.flavor.hop_citrus >= 40 && it.flavor.malt_grain >= 40) d += 5;
            if (/페어링|안주|균형|밸런스/.test(tags)) d += 4;
            if (it.flavor.roast_chocolate >= 55 || it.flavor.sour_dry >= 85) d -= 4;
          }
          return d;
        }
      },
      process: [
        {
          ko: '몰팅', en: 'MALTING', emoji: '🌱',
          title: '몰팅 — 보리를 싹 틔우다',
          desc: '맥주보리를 물에 2~3일 불려 싹을 틔웁니다. 싹이 나면서 보리 안의 전분을 당으로 바꾸는 효소(아밀라아제)가 활성화되고, 이 단계를 거친 맥아(malt)가 맥주의 몸체와 향을 만듭니다.',
          facts: [
            ['원료', '보리(라거·에일) · 밀·귀리·호밀(바이젠·스타우트)'],
            ['핵심', '발아로 효소를 깨우는 과정. 열풍 건조해 수분을 줄인다.'],
            ['용어', '그린 몰트 · 브루어스 스펙 · 캐러멜 몰트']
          ]
        },
        {
          ko: '분쇄·당화', en: 'MASHING', emoji: '💧',
          title: '분쇄·당화 — 당을 우려내다',
          desc: '맥아를 굵게 갈아 62~68℃의 물과 섞어 1시간가량 젓습니다. 효소가 전분을 발효 가능한 당으로 바꾸고, 달콤한 맥아즙 "워트(wort)"를 얻습니다. 당화 온도가 낮으면 드라이하고, 높으면 단맛과 바디가 강해집니다.',
          facts: [
            ['도구', '매시 툰(Mash Tun)'],
            ['산출물', '워트(wort) — 설탕이 녹아 있는 단 맥아즙'],
            ['포인트', '물의 광물질과 당화 온도가 맛의 방향을 정한다.']
          ]
        },
        {
          ko: '끓임', en: 'BOILING', emoji: '🔥',
          title: '끓임 — 홉을 넣고 쓴맛·향을 뽑다',
          desc: '워트를 60~90분 끓이며 홉을 투입합니다. 홉의 알파산이 이소알파산으로 바뀌어 쓴맛(IBU)이 생기고, 늦게 넣은 홉과 건식 홉핑은 시트러스·꽃·솔 같은 신선한 향을 더합니다. 끓임으로 잡균을 제거하고 단백질을 응고시킵니다.',
          facts: [
            ['홉 투입', '초기=쓴맛 · 늦은/건식=아로마'],
            ['숫자', 'IBU는 이소알파산 ppm — 20 이하 순함, 50 이상 쌉싸름'],
            ['부원료', '설탕·쌀·옥수수는 바디를 가볍게 다듬는다']
          ]
        },
        {
          ko: '발효', en: 'FERMENTATION', emoji: '🫧',
          title: '발효 — 효모가 알코올과 향을 만들다',
          desc: '워트를 식혀 효모를 투입합니다. 라거는 저온(8~12℃)에서 하면발효 효모가, 에일은 상온(18~22℃)에서 상면발효 효모가 1~3주 동안 당을 알코올과 이산화탄소로 바꿉니다. 이때 에스테르와 고급 알코올이 과일·바나나·스파이스 같은 향을 만듭니다.',
          facts: [
            ['라거 효모', 'Saccharomyces pastorianus — 저온·깔끔'],
            ['에일 효모', 'Saccharomyces cerevisiae — 상온·과일 에스테르'],
            ['기간', '라거 2~3주 · 에일 1~2주']
          ]
        },
        {
          ko: '숙성', en: 'CONDITIONING', emoji: '🧊',
          title: '숙성 — 탄산을 맞추고 맛을 다듬다',
          desc: '발효가 끝난 맥주를 저온에서 수 주 숙성(라거링)하며 거친 아세트알데하이드와 황 화합물을 정리합니다. 병내 2차 발효로 자연 탄산을 넣거나 인공 카보네이션을 하며, 스타우트는 질소 가스로 크리미한 거품을 만듭니다.',
          facts: [
            ['라거링', '라거는 2~6주 저온 숙성'],
            ['탄산', '자연 카보네이션 vs 인공 카보네이션'],
            ['질소', '질소 충전은 미세한 거품과 벨벳 같은 질감을 만든다']
          ]
        },
        {
          ko: '여과·병입', en: 'PACKAGING', emoji: '🍺',
          title: '여과·병입 — 신선함을 가두다',
          desc: '여과 여부(필터/언필터), 탄산량, 캔·병·케그 중 어떤 용기에 담을지 결정합니다. 산소와 빛을 차단해야 홉 향이 오래 살아남으며, 특히 IPA는 산화에 민감해 신선하게 마시는 것이 중요합니다.',
          facts: [
            ['언필터드', '효모와 부유물을 남겨 질감이 풍부하고 탁하다'],
            ['용기', '캔은 빛·산소 차단에 유리, 병은 산소 투과가 적다'],
            ['신선도', 'IPA·홉 향은 산화에 민감 — 생산일 확인']
          ]
        }
      ],
      regionGuide: [
        { key: '독일', en: 'GERMANY', desc: '필스너·헤페바이젠·뮌헨 라거의 본고장. 1516년 순수법의 전통 속에서 홉의 쌉싸름함과 밀 맥주의 바나나 향이 공존한다.', tags: ['필스너', '헤페바이젠', '순수법'] },
        { key: '벨기에', en: 'BELGIUM', desc: '람빅·트라피스트·스트롱 에일의 나라. 야생 효모와 향신료, 병내 2차 발효로 복합적인 맥주 세계를 만들어냈다.', tags: ['트라피스트', '람빅', '과일 에스테르'] },
        { key: '체코', en: 'CZECHIA', desc: '플젠 라거의 탄생지. 연수와 사차 홉, 오픈 발효로 깔끔하면서 홉 쓴맛이 살아 있는 필스너를 빚는다.', tags: ['필스너', '사차 홉', '연수'] },
        { key: '영국', en: 'UNITED KINGDOM', desc: '에일의 고향. 비스킷 같은 몰트와 영국 홉, 캐스크·질소 서버로 부드럽고 둥근 에일과 포터를 만든다.', tags: ['에일', '베스트 비터', '포터'] },
        { key: '아일랜드', en: 'IRELAND', desc: '드라이 스타우트와 레드 에일의 나라. 로스티드 보리와 질소 거품의 크리미한 목넘김이 특징이다.', tags: ['스타우트', '질소', '레드 에일'] },
        { key: '미국', en: 'UNITED STATES', desc: '크래프트 혁명의 중심. 신대륙 홉의 시트러스·솔 향을 폭발시킨 IPA와 NEIPA, 실험적인 스타우트가 강세다.', tags: ['IPA·NEIPA', '홉', '크래프트'] },
        { key: '스코틀랜드', en: 'SCOTLAND', desc: '애버딘셔에서 시작된 크래프트 브루어리가 미국·뉴질랜드 홉을 과감하게 써서 과즙 같은 IPA를 대중화했다.', tags: ['IPA', '열대과일', '크래프트'] },
        { key: '호주', en: 'AUSTRALIA', desc: '신선한 홉과 라거 문화가 발달한 남반구. 열대과일 홉과 청량한 탄산을 살린 페일에일이 인기다.', tags: ['페일에일', '열대과일', '청량'] },
        { key: '일본', en: 'JAPAN', desc: '"카라쿠치(辛口)" 콘셉트의 깔끔하고 드라이한 라거가 대표적. 식사와 잘 어울리는 잡미 없는 맛을 추구한다.', tags: ['라거', '카라쿠치', '드라이'] },
        { key: '중국', en: 'CHINA', desc: '독일 이민자가 세운 양조장에서 출발해 가볍고 부드러운 라거로 세계 시장에 진출했다.', tags: ['라거', '가벼움', '가성비'] },
        { key: '네덜란드', en: 'NETHERLANDS', desc: '하이네켄 A-홉과 균일한 품질 관리로 전 세계에 퍼진 라거 스타일의 대표 주자다.', tags: ['라거', 'A-홉', '청량'] },
        { key: '멕시코', en: 'MEXICO', desc: '가볍고 청량한 라거에 라임을 곁들이는 스타일. 더운 기후에서 시원하게 마시기 좋은 목넘김이다.', tags: ['라거', '라임', '가벼움'] },
        { key: '한국', en: 'KOREA', desc: '대중 라거에서 시작해 제주 위트 에일·펠롱 에일 같은 지역 크래프트와 개성 있는 라거까지 폭을 넓혔다.', tags: ['한국 크래프트', '라거', '제주'] }
      ],
      regionFilterKey: 'country',
      regionMatch: (it, key) => it.country === key,
      glossary: [
        { term: '라거', en: 'Lager', cat: '기초', def: '저온에서 하면발효 효모로 발효한 맥주. 깔끔하고 청량한 맛이 특징이며 필스너·뮌헨 라거 등이 있다.' },
        { term: '에일', en: 'Ale', cat: '기초', def: '상온에서 상면발효 효모로 발효한 맥주. 과일·스파이스 에스테르가 풍부하고 몰트의 단맛이 살아 있다.' },
        { term: '바디', en: 'Body', cat: '기초', def: '맥주의 무게감·질감. 몰트 함량과 잔당, 도수가 영향을 주며 라이트부터 풀까지 나눈다.' },
        { term: '페일에일', en: 'Pale Ale', cat: '스타일', def: '영국에서 유래한 에일. 홉의 시트러스·꽃 향과 몰트 단맛의 균형이 특징이다.' },
        { term: 'IPA', en: 'India Pale Ale', cat: '스타일', def: '홉을 아낌없이 쓴 에일. 웨스트코스트 IPA는 맑고 쌉싸름, NEIPA는 탁하고 과즙 같다.' },
        { term: 'NEIPA', en: 'New England IPA', cat: '스타일', def: '대량 건식 홉핑으로 탁하고 과즙 같은 질감과 낮은 쓴맛을 내는 IPA. 망고·패션프루트 향이 풍부하다.' },
        { term: '필스너', en: 'Pilsner', cat: '스타일', def: '체코 플젠에서 탄생한 라거. 연수와 사차 홉, 크리스프한 홉 쓴맛과 드라이한 피니시가 특징이다.' },
        { term: '헤페바이젠', en: 'Hefeweizen', cat: '스타일', def: '밀 맥아 비율이 높은 독일 남부 밀맥주. 바나나·정향 향과 풍성한 거품이 난다.' },
        { term: '스타우트', en: 'Stout', cat: '스타일', def: '로스티드 보리·몰트를 많이 쓴 진한 에일. 커피·다크초콜릿 풍미와 크리미한 바디가 특징이다.' },
        { term: '포터', en: 'Porter', cat: '스타일', def: '18세기 런던에서 시작한 진한 에일. 스타우트보다 가볍고 초콜릿·카라멜·커피 풍미가 있다.' },
        { term: '트라피스트', en: 'Trappist', cat: '스타일', def: '트라피스트 수도원에서 수도사 감독 아래 양조하는 맥주. 벨기에·네덜란드 등 소수 수도원만 라벨을 쓸 수 있다.' },
        { term: '람빅', en: 'Lambic', cat: '스타일', def: '벨기에 람빅 강변에서 자연 야생 효모로 발효하는 산미 맥주. 괴즈·크릭·파르 등으로 나뉜다.' },
        { term: '괴즈', en: 'Gueuze', cat: '스타일', def: '여러 연수의 람빅을 블렌딩해 병내 2차 발효한 벨기에 산미 맥주. 레몬·사과식초 같은 산미가 특징이다.' },
        { term: '고제', en: 'Gose', cat: '스타일', def: '독일 고슬라어에서 유래한 맥주. 소금과 고수 씨를 넣어 짭조름하고 산뜻한 산미를 낸다.' },
        { term: '사워 에일', en: 'Sour Ale', cat: '스타일', def: '젖산균·야생 효모 등을 이용해 산미를 낸 맥주의 총칭. 과일 향과 상쾌한 산미가 매력이다.' },
        { term: 'IBU', en: 'International Bitterness Units', cat: '홉·맛', def: '맥주 1리터당 이소알파산 밀리그램으로 쓴맛 강도를 나타낸다. 20 이하면 순하고 50 이상이면 쌉싸름하다.' },
        { term: '홉', en: 'Hop', cat: '홉·맛', def: '맥주의 쓴맛과 향을 담당하는 덩굴 식물. 알파산이 이소알파산으로 변해 쓴맛을 내고 오일이 향을 만든다.' },
        { term: '몰트', en: 'Malt', cat: '제조', def: '보리·밀 등을 발아시켜 건조한 맥아. 전분을 당으로 바꾸는 효소와 색·향·바디를 제공한다.' },
        { term: '워트', en: 'Wort', cat: '제조', def: '당화 과정에서 얻는 달콤한 맥아즙. 끓임과 발효를 거치면 맥주가 된다.' },
        { term: '건식 홉핑', en: 'Dry Hopping', cat: '제조', def: '발효 중 또는 후에 홉을 그대로 투입해 끓이지 않고 신선한 아로마만 뽑아내는 방법.' },
        { term: '발효', en: 'Fermentation', cat: '제조', def: '효모가 당을 알코올과 이산화탄소로 바꾸는 과정. 온도와 효모에 따라 라거·에일로 갈린다.' },
        { term: '숙성', en: 'Conditioning', cat: '제조', def: '발효 후 거친 맛을 정리하고 탄산을 맞추는 과정. 라거는 저온에서 2~6주 숙성한다.' },
        { term: '언필터드', en: 'Unfiltered', cat: '제조', def: '여과하지 않아 효모와 부유물을 남긴 맥주. 질감이 풍부하고 탁하며 향이 잘 보존된다.' },
        { term: '질소 충전', en: 'Nitro', cat: '제조', def: '질소 가스를 섞어 미세한 거품과 크리미한 목넘김을 만드는 방식. 스타우트·크림 에일에 주로 쓴다.' },
        { term: 'ABV', en: 'Alcohol by Volume', cat: '등급·표기', def: '알코올 도수(%). 맥주는 보통 4~6%, 크래프트 IPA·스타우트는 7~12%까지 다양하다.' },
        { term: '세션 IPA', en: 'Session IPA', cat: '등급·표기', def: '도수를 4~5%로 낮추고 홉 향은 살린 IPA. 가볍게 여러 잔 즐기기 좋다.' }
      ],
      glossaryCats: ['전체', '기초', '스타일', '제조', '홉·맛', '등급·표기'],
      guidesTitle: '산지별 스타일 지형'
    },

    wine: {
      id: 'wine', emoji: '🍷', ko: '와인', en: 'WINE',
      doc: window.WINE_DATA || { wines: [] }, listKey: 'wines',
      axes: [
        { key: 'body', label: '바디감', short: '바디', radarLabel: '바디감' },
        { key: 'tannin', label: '타닌·구조감', short: '타닌', radarLabel: '타닌·구조' },
        { key: 'acidity', label: '산미', short: '산미', radarLabel: '산미' },
        { key: 'sweetness', label: '당도', short: '당도', radarLabel: '당도' },
        { key: 'fruit_oak', label: '과실·오크향', short: '과실', radarLabel: '과실·오크' }
      ],
      producer: it => shortProd(it.winery), producerLabel: '와이너리', regionOf: it => it.region,
      hero: {
        eyebrow: 'BORDEAUX · BURGUNDY · CHAMPAGNE · NAPA · TUSCANY · NEW WORLD',
        title: '와인 도감 <span class="h1-dot">·</span> <span class="h1-accent">내게 맞는 와인 파인더</span>',
        lead: '54종의 레드·화이트·스파클링·로제·주정강화·디저트 와인을 <strong>사진</strong>, <strong>5축 맛 프로파일</strong>, <strong>양조·산지 이야기</strong>로 살펴보고 내 취향에 맞는 한 병을 찾아보세요.'
      },
      heroHtml: heroWine,
      statLabels: ['수록 와인', '실사 사진 (Wikimedia)', '와이너리', '산지'],
      exploreTitle: '와인 탐색 &amp; 교차 필터',
      exploreDesc: '종류 · 품종 · 산지 · 바디 · 당도 · 가격대 · 키워드를 조합해 54종을 즉시 걸러냅니다. 카드의 <strong>비교 담기</strong>로 최대 3병을 나란히 비교할 수 있어요.',
      searchPlaceholder: '와인 · 품종 · 생산자 검색 (예: 카베르네, 샴페인, Château)',
      emptyText: '조건에 맞는 와인이 없습니다. 필터를 조금 넓혀 보세요. 🍷',
      finderTitle: '내게 맞는 와인 파인더',
      finderDesc: '다섯 축의 맛 선호(바디·타닌·산미·당도·과실/오크)와 음용 목적 · 예산 · 도수를 고르면, 전체 54종 DB와의 코사인 유사도 + 가중 거리로 매칭률(%)을 실시간 계산해 상위 추천을 보여줍니다.',
      radarTitle: '내 취향 vs 추천 와인',
      guideTitle: '양조 방식 · 산지 도감',
      guideDesc: '포도가 와인이 되기까지의 6단계를 눌러 따라가 보고, 산지별 와인 지형과 내 와인이 어디서 왔는지 확인해 보세요.',
      processHeading: '와인 양조 6단계 — 직접 눌러 보세요',
      regionGuideTitle: '산지별 와인 가이드',
      regionSub: '카드의 맛 경향은 수록된 와인 DB의 5축 값을 평균낸 값입니다. 카드를 누르면 그 산지(국가)로 도감이 필터링됩니다.',
      glossaryTitle: '와인 용어 사전',
      glossaryDesc: '테루아·품종부터 타닌, 브뤼, 샴페인 방식까지 검색하거나 탭으로 골라 빠르게 확인하세요.',
      glossaryPlaceholder: '용어 검색 (예: 타닌, 브뤼, 테루아, 카베르네)',
      craftHeading: '양조 · 와이너리 이야기',
      filters: [
        { key: 'type', label: '종류', allLabel: '전체 종류', options: items => optList(orderedUnique(items, 'type', WINE_TYPE_ORDER)), match: (i, v) => i.type === v, chip: v => v },
        { key: 'variety', label: '품종', allLabel: '전체 품종', options: items => optList(orderedUnique(items, 'variety')), match: (i, v) => i.variety === v, chip: v => '품종: ' + v },
        { key: 'country', label: '산지', allLabel: '전체 산지', options: items => optList(orderedUnique(items, 'country', WINE_COUNTRY_ORDER)), match: (i, v) => i.country === v, chip: v => v },
        { key: 'body', label: '바디', allLabel: '바디 무관', options: items => optList(orderedUnique(items, 'body_level', WINE_BODY_ORDER)), match: (i, v) => i.body_level === v, chip: v => v + ' 바디' },
        { key: 'sweetness', label: '당도', allLabel: '당도 무관', options: items => optList(orderedUnique(items, 'sweetness_level', WINE_SWEET_ORDER)), match: (i, v) => i.sweetness_level === v, chip: v => v },
        { key: 'price', label: '가격대', allLabel: '전체 가격대', options: items => optList(sortedBands(items)), match: (i, v) => i.price_krw_band === v, chip: v => '가격: ' + v }
      ],
      sorts: [
        { value: 'default', label: '추천순' },
        { value: 'name', label: '이름 가나다순', cmp: (a, b) => a.name_ko.localeCompare(b.name_ko, 'ko') },
        { value: 'price_asc', label: '가격 낮은순', cmp: (a, b) => priceWon(a.price_krw_band) - priceWon(b.price_krw_band) },
        { value: 'price_desc', label: '가격 높은순', cmp: (a, b) => priceWon(b.price_krw_band) - priceWon(a.price_krw_band) },
        { value: 'abv_desc', label: '도수 높은순', cmp: (a, b) => b.abv - a.abv },
        { value: 'body_desc', label: '바디감 높은순', cmp: (a, b) => b.flavor.body - a.flavor.body },
        { value: 'acidity_desc', label: '산미 높은순', cmp: (a, b) => b.flavor.acidity - a.flavor.acidity },
        { value: 'tannin_desc', label: '타닌 강한순', cmp: (a, b) => b.flavor.tannin - a.flavor.tannin }
      ],
      cardMeta: it => shortProd(it.winery) + ' · ' + it.region + ' · ' + it.vintage + ' · ' + it.variety,
      cardBadgeHtml: it => '<span class="badge info">' + esc(it.body_level) + ' · ' + esc(it.sweetness_level) + '</span>',
      detailBadgesHtml: it => '<span class="badge type">' + esc(it.type) + '</span>' + CATS.wine.cardBadgeHtml(it) + '<span class="badge">' + esc(it.region) + '</span><span class="badge">' + esc(it.price_tier) + '</span>',
      detailSub: it => shortProd(it.winery),
      recMeta: it => it.type + ' · ' + it.region + ' · ' + it.vintage + ' · ' + it.price_krw_band,
      finderMeta: it => it.region + ' · ' + it.vintage + ' · ' + it.variety + ' · ' + abvText(it) + ' · ' + it.price_krw_band,
      itemSvg: (it, opts) => wineBottleSvg(it, opts),
      detailSpecs: it => [
        ['와이너리', esc(shortProd(it.winery))], ['종류', esc(it.type)], ['산지 · 국가', esc(it.region) + ' · ' + esc(it.country)],
        ['빈티지', esc(it.vintage)], ['도수', esc(abvText(it))], ['바디 · 당도', esc(it.body_level) + ' · ' + esc(it.sweetness_level)],
        ['대표 품종', esc(it.variety)], ['가격대', esc(it.price_krw_band) + ' (' + esc(it.price_tier) + ')'],
        ['품종 구성', esc(it.variety_detail), true]
      ],
      compareRows: it => [
        ['종류 · 품종', esc(it.type) + ' · ' + esc(it.variety)],
        ['와이너리', esc(shortProd(it.winery))],
        ['산지 · 국가 · 빈티지', esc(it.region) + ' · ' + esc(it.country) + ' · ' + esc(it.vintage)],
        ['도수 · 바디 · 당도', '<strong>' + esc(abvText(it)) + '</strong> · ' + esc(it.body_level) + ' · ' + esc(it.sweetness_level)],
        ['가격대', '<strong>' + esc(it.price_krw_band) + '</strong>'],
        ['테이스팅', 'Nose · ' + esc(it.tasting.nose) + '<br>Palate · ' + esc(it.tasting.palate) + '<br>Finish · ' + esc(it.tasting.finish)],
        ['음용', esc(it.serve)]
      ],
      detailSubmedia: it => detailSubGeneric('wine', it),
      finder: {
        defaultValues: { body: 55, tannin: 45, acidity: 55, sweetness: 20, fruit_oak: 60 },
        presets: {
          easy: { label: '부드러운 입문', values: { body: 45, tannin: 30, acidity: 50, sweetness: 25, fruit_oak: 55 }, purpose: '입문', budget: '50000', abv: 'any' },
          steak: { label: '스테이크 레드', values: { body: 80, tannin: 75, acidity: 55, sweetness: 10, fruit_oak: 80 }, purpose: '스테이크/육류', budget: 'any', abv: 'any' },
          seafood: { label: '해산물 화이트', values: { body: 40, tannin: 15, acidity: 80, sweetness: 12, fruit_oak: 55 }, purpose: '해산물/가벼운 음식', budget: 'any', abv: 'low' },
          celebration: { label: '선물·샴페인', values: { body: 55, tannin: 35, acidity: 75, sweetness: 18, fruit_oak: 70 }, purpose: '선물/기념일', budget: 'any', abv: 'any' }
        },
        purposes: [
          { value: 'any', label: '무관' }, { value: '입문', label: '입문' }, { value: '스테이크/육류', label: '스테이크/육류' },
          { value: '해산물/가벼운 음식', label: '해산물/가벼운 음식' }, { value: '선물/기념일', label: '선물/기념일' }
        ],
        budgets: [
          { value: 'any', label: '전체 예산' }, { value: '20000', label: '2만원 이하' }, { value: '50000', label: '5만원 이하' },
          { value: '100000', label: '10만원 이하' }, { value: '200000', label: '20만원 이하' }
        ],
        abvs: [
          { value: 'any', label: '무관' }, { value: 'low', label: '낮게 (12% 이하)' }, { value: 'mid', label: '중간 (12~14%)' },
          { value: 'high', label: '높게 (14% 이상)' }
        ],
        abvMatch: (it, pref) => {
          if (pref === 'any') return true;
          if (pref === 'low') return it.abv <= 12;
          if (pref === 'mid') return it.abv > 12 && it.abv < 14;
          if (pref === 'high') return it.abv >= 14;
          return true;
        },
        boost: (it, purpose) => {
          let d = 0;
          const tags = it.tags.join(' ');
          if (purpose === '입문') {
            if (tags.includes('입문자 추천') || it.price_tier === '입문') d += 8;
            if (it.flavor.tannin >= 70) d -= 8;
            if (it.price_tier === '하이엔드') d -= 6;
          } else if (purpose === '스테이크/육류') {
            if (it.type === '레드') d += 10;
            if (it.flavor.tannin >= 55) d += 6;
            if (it.flavor.body >= 70) d += 5;
            if (['화이트', '스파클링', '로제'].includes(it.type)) d -= 10;
          } else if (purpose === '해산물/가벼운 음식') {
            if (['화이트', '스파클링', '로제'].includes(it.type)) d += 10;
            if (it.flavor.acidity >= 65) d += 6;
            if (it.type === '레드') d -= 8;
            if (it.flavor.tannin >= 60) d -= 5;
          } else if (purpose === '선물/기념일') {
            if (tags.includes('선물/기념일')) d += 10;
            if (it.price_tier === '프리미엄' || it.price_tier === '하이엔드') d += 5;
            if (it.type === '스파클링') d += 6;
            if (it.price_tier === '입문') d -= 4;
          }
          return d;
        }
      },
      process: [
        {
          ko: '수확', en: 'HARVEST', emoji: '🍇',
          title: '수확 — 익은 포도를 고르다',
          desc: '포도의 당도와 산미가 균형을 이룰 때 손이나 기계로 수확합니다. 수확 시점이 와인의 스타일과 숙성 잠재력을 크게 좌우하며, 고급 와인은 포도밭에서부터 선별합니다.',
          facts: [
            ['시기', '북반구 8~10월 · 남반구 2~4월'],
            ['방식', '손 수확(선별·품질) vs 기계 수확(속도·비용)'],
            ['포인트', '늦게 수확하면 당도·바디가 오르고 산미가 내려간다']
          ]
        },
        {
          ko: '파쇄·침용', en: 'CRUSHING', emoji: '🍷',
          title: '파쇄·침용 — 색과 탄닌을 뽑다',
          desc: '레드는 포도를 으깬 뒤 껍질·씨와 함께 1~3주 침용해 색·탄닌·향을 추출합니다. 화이트는 산화를 막기 위해 빠르게 압착하고, 로제는 아주 짧게 침용해 옅은 분홍빛만 얻습니다.',
          facts: [
            ['레드', '껍질·씨와 함께 침용(마세라시옹)'],
            ['화이트', '산화 방지 · 저온 압착'],
            ['로제', '짧은 침용으로 얻는 옅은 분홍빛']
          ]
        },
        {
          ko: '발효', en: 'FERMENTATION', emoji: '🫧',
          title: '발효 — 효모가 당을 알코올로 바꾸다',
          desc: '효모가 포도즙의 당을 알코올과 이산화탄소로 바꿉니다. 레드는 20~30℃, 화이트는 12~18℃의 저온에서 발효해 과실 향을 보존합니다. 자연 효모를 쓰면 테루아의 개성이 살고, 선발 효모를 쓰면 안정적인 결과를 얻습니다.',
          facts: [
            ['효모', '자연 효모 vs 선발 효모'],
            ['온도', '저온 발효=화사한 과실향 · 고온=풍만한 바디'],
            ['기간', '보통 1~3주']
          ]
        },
        {
          ko: '압착', en: 'PRESSING', emoji: '🧺',
          title: '압착 — 즙과 피고를 나누다',
          desc: '발효가 끝난 뒤(레드) 또는 발효 전(화이트)에 포도를 눌러 주즙과 껍질·씨(피고)를 분리합니다. 부드럽게 압착할수록 떫은맛이 적고, 자유주(첫 즙)는 가장 섬세한 와인이 됩니다.',
          facts: [
            ['도구', '바스켓 프레스(전통) · 공압 프레스'],
            ['자유주', '압착 전 저절로 흘러나온 첫 즙'],
            ['피고', '압착 후 남는 껍질·씨 — 증류주(그라파·마르) 원료']
          ]
        },
        {
          ko: '숙성', en: 'AGING', emoji: '🛢',
          title: '숙성 — 오크와 산소가 맛을 만든다',
          desc: '스테인리스 통은 깨끗한 과실 향을 보존하고, 오크통은 바닐라·스파이스·스모크 향과 부드러운 탄닌을 더합니다. 말로락틱 발효로 사과산을 젖산으로 바꾸면 산미가 둥글고 버터 같은 질감이 살아납니다.',
          facts: [
            ['오크', '프렌치(섬세) vs 아메리칸(바닐라·코코넛)'],
            ['말로락틱 발효', '사과산 → 젖산, 산미를 부드럽게'],
            ['병 숙성', '고급 레드·샴페인은 병에서 오래 숙성한다']
          ]
        },
        {
          ko: '블렌딩·병입', en: 'BOTTLING', emoji: '🍾',
          title: '블렌딩·병입 — 균형을 맞춰 가두다',
          desc: '여러 포도밭·품종·빈티지를 블렌딩해 균형과 일관성을 만지고, 여과와 아황산 첨가로 안정화한 뒤 병입합니다. 샴페인·카바 같은 스파클링은 병 안에서 2차 발효를 일으켜 기포를 만듭니다.',
          facts: [
            ['아황산', '산화·미생물 억제 보존제'],
            ['샴페인 방식', '병내 2차 발효(메토드 트라디시오날)'],
            ['마개', '코르크(숙성) vs 스크류캡(신선한 화이트)']
          ]
        }
      ],
      regionGuide: [
        { key: '프랑스', en: 'FRANCE', desc: '보르도·부르고뉴·샴파뉴·론·루아르. 테루아와 등급 체계, 오랜 양조 전통으로 세계 와인의 기준을 세웠다.', tags: ['보르도·부르고뉴', '샴페인', '테루아'] },
        { key: '이탈리아', en: 'ITALY', desc: '토스카나·피에몬테·베네토. 산지오베제·네비올로 같은 토착 품종과 식사와 어울리는 산미가 특징이다.', tags: ['산지오베제', '네비올로', '산미'] },
        { key: '스페인', en: 'SPAIN', desc: '리오하·리베라 델 두에로의 템프라니요, 카바 스파클링, 헤레스의 셰리까지 다양한 스타일을 자랑한다.', tags: ['템프라니요', '카바', '셰리'] },
        { key: '미국', en: 'UNITED STATES', desc: '나파밸리 카베르네의 힘과 오리건 피노의 섬세함, 캘리포니아 샤르도네의 풍만함이 공존한다.', tags: ['나파밸리', '카베르네', '샤르도네'] },
        { key: '칠레', en: 'CHILE', desc: '안데스 산맥의 해발 고도와 건조한 기후 덕에 깨끗한 과실의 카베르네를 합리적인 가격에 만든다.', tags: ['카베르네', '마이포', '가성비'] },
        { key: '아르헨티나', en: 'ARGENTINA', desc: '멘도사 고원의 일조량과 일교차가 말벡의 짙은 색과 풍성한 과실을 만든다.', tags: ['말벡', '멘도사', '풍성함'] },
        { key: '호주', en: 'AUSTRALIA', desc: '바로사 시라의 힘과 농축된 과실, 합리적인 데일리 와인까지 폭넓은 스타일을 지녔다.', tags: ['시라', '바로사', '과실'] },
        { key: '뉴질랜드', en: 'NEW ZEALAND', desc: '말보로 소비뇽 블랑의 열대과일 향과 높은 산미로 세계 시장을 사로잡았다.', tags: ['소비뇽 블랑', '말보로', '산미'] },
        { key: '독일', en: 'GERMANY', desc: '모젤·라인가우의 리슬링. 낮은 도수와 높은 산미, 섬세한 단맛의 균형이 특징이다.', tags: ['리슬링', '모젤', '오프드라이'] },
        { key: '포르투갈', en: 'PORTUGAL', desc: '도우루의 포트 와인과 전통 토착 품종. 주정강화로 만드는 달콤하고 농축된 디저트 스타일이 유명하다.', tags: ['포트', '도우루', '스위트'] }
      ],
      regionFilterKey: 'country',
      regionMatch: (it, key) => it.country === key,
      glossary: [
        { term: '테루아', en: 'Terroir', cat: '기초', def: '토양·기후·지형·양조 전통이 어우러져 와인의 개성을 만드는 환경 전체.' },
        { term: '빈티지', en: 'Vintage', cat: '기초', def: '포도를 수확한 해. 기상 조건에 따라 같은 와인도 해마다 맛이 다르며, NV는 논빈티지를 뜻한다.' },
        { term: '바디', en: 'Body', cat: '기초', def: '와인의 무게감·질감. 알코올·과실 농도·산미·타닌의 균형으로 결정된다.' },
        { term: '타닌', en: 'Tannin', cat: '기초', def: '포도 껍질·씨·오크에서 나오는 떫은 성분. 레드 와인의 구조감과 숙성 잠재력을 좌우한다.' },
        { term: '산미', en: 'Acidity', cat: '기초', def: '와인의 상쾌함과 균형을 만드는 성분. 낮으면 밋밋하고 높으면 날카롭게 느껴진다.' },
        { term: '당도', en: 'Residual Sugar', cat: '기초', def: '발효 후 남은 당. 드라이(4g/L 이하)·오프드라이·세미스위트·스위트로 나뉜다.' },
        { term: '피니시', en: 'Finish', cat: '기초', def: '삼킨 뒤 입에 남는 향과 여운의 길이. 긴 피니시는 좋은 와인의 표지 중 하나다.' },
        { term: '카베르네 소비뇽', en: 'Cabernet Sauvignon', cat: '품종', def: '작고 두꺼운 껍질의 대표 레드 품종. 블랙커런트·시더 향과 강한 타닌이 특징이다.' },
        { term: '메를로', en: 'Merlot', cat: '품종', def: '부드러운 타닌과 자두·초콜릿 향. 보르도 우안의 주품종이며 입문자에게 친숙하다.' },
        { term: '피노 누아', en: 'Pinot Noir', cat: '품종', def: '얇은 껍질과 섬세한 체리·장미 향. 부르고뉴의 대표 품종으로 기후 변화에 민감하다.' },
        { term: '샤르도네', en: 'Chardonnay', cat: '품종', def: '중성적인 품종으로 기후·오크에 따라 사과부터 열대과일, 버터·바닐라까지 폭넓은 스타일을 낸다.' },
        { term: '소비뇽 블랑', en: 'Sauvignon Blanc', cat: '품종', def: '풀·구스베리·패션프루트 향과 높은 산미. 말보로와 루아르가 대표 산지다.' },
        { term: '리슬링', en: 'Riesling', cat: '품종', def: '높은 산미와 시트러스·옥·석유 향. 독일·알자스가 대표 산지이며 단맛과 산미의 균형이 뛰어나다.' },
        { term: '주정강화', en: 'Fortified Wine', cat: '스타일', def: '발효 중 또는 후에 브랜디 등을 첨가해 도수를 15~20%로 높인 와인. 포트·셰리·마데이라가 있다.' },
        { term: '디저트 와인', en: 'Dessert Wine', cat: '스타일', def: '잔당이 풍부하거나 귀부·아이스와인처럼 농축된 단맛을 지닌 와인.' },
        { term: '로제', en: 'Rosé', cat: '스타일', def: '짧은 침용으로 얻은 분홍빛 와인. 가볍고 상쾌해 여름·해산물과 잘 어울린다.' },
        { term: '카바', en: 'Cava', cat: '스타일', def: '스페인 카탈루냐의 전통 방식 스파클링 와인. 샴페인보다 과실 향이 밝고 가성비가 좋다.' },
        { term: '프로세코', en: 'Prosecco', cat: '스타일', def: '이탈리아 베네토의 글레라 포도로 만든 스파클링. 사과·배·꽃 향이 산뜻하다.' },
        { term: '드라이', en: 'Dry', cat: '등급·표기', def: '당도가 낮아 단맛이 거의 없는 스타일. 잔당 4g/L 이하를 보통 드라이로 본다.' },
        { term: '브뤼', en: 'Brut', cat: '등급·표기', def: '샴페인·스파클링의 당도 등급. 잔당 12g/L 이하로 드라이하며, 그보다 단 스타일은 드미섹·두·두세크라 부른다.' },
        { term: '아황산', en: 'Sulfites', cat: '제조', def: '산화와 미생물 번식을 막는 보존제. 발효 중 자연 생성되기도 하며 소량 첨가해 와인을 안정화한다.' },
        { term: '말로락틱 발효', en: 'Malolactic Fermentation', cat: '제조', def: '사과산을 젖산으로 바꿔 산미를 부드럽고 버터 같은 질감으로 만드는 2차 발효.' },
        { term: '침용', en: 'Maceration', cat: '제조', def: '레드 와인에서 껍질·씨와 즙을 함께 담가 색·탄닌·향을 추출하는 과정.' },
        { term: '오크 숙성', en: 'Oak Aging', cat: '제조', def: '오크통에서 숙성해 바닐라·스파이스·스모크 향과 부드러운 탄닌을 더한다.' },
        { term: '블렌딩', en: 'Blending', cat: '제조', def: '여러 포도밭·품종·빈티지를 섞어 균형과 일관성을 만드는 작업.' },
        { term: '샴페인 방식', en: 'Méthode Traditionnelle', cat: '제조', def: '병내 2차 발효로 기포를 만드는 전통 스파클링 양조. 샴페인·카바·크레망이 쓴다.' },
        { term: '귀부', en: 'Botrytis', cat: '제조', def: '가을 안개의 습기와 햇볕으로 포도에 번지는 균. 수분을 빼앗아 당도와 꿀·사프란 같은 향을 농축시킨다.' }
      ],
      glossaryCats: ['전체', '기초', '품종', '스타일', '제조', '등급·표기'],
      guidesTitle: '산지별 와인 지형'
    },

    sake: {
      id: 'sake', emoji: '🍶', ko: '사케', en: 'SAKE',
      doc: window.SAKE_DATA || { sakes: [] }, listKey: 'sakes',
      axes: [
        { key: 'ginjo_aroma', label: '긴조향(과일·꽃)', short: '긴조향', radarLabel: '긴조향' },
        { key: 'umami_rice', label: '감칠맛·쌀풍미', short: '감칠', radarLabel: '감칠맛·쌀' },
        { key: 'acidity', label: '산미', short: '산미', radarLabel: '산미' },
        { key: 'sweetness', label: '단맛', short: '단맛', radarLabel: '단맛' },
        { key: 'finish_dry', label: '여운·드라이', short: '드라이', radarLabel: '여운·드라이' }
      ],
      producer: it => shortProd(it.brewery), producerLabel: '양조장', regionOf: it => it.region,
      hero: {
        eyebrow: 'JUNMAI · GINJO · DAIGINJO · HONJOZO · NIGORI · SPARKLING',
        title: '사케 도감 <span class="h1-dot">·</span> <span class="h1-accent">내게 맞는 사케 파인더</span>',
        lead: '45종의 준마이·긴조·다이긴조·혼조조·나마·스파클링 사케를 <strong>사진</strong>, <strong>5축 맛 프로파일</strong>, <strong>양조·산지 이야기</strong>로 살펴보고 내 취향에 맞는 한 잔을 찾아보세요.'
      },
      heroHtml: heroSake,
      statLabels: ['수록 사케', '실사 사진 (Wikimedia)', '양조장', '산지'],
      exploreTitle: '사케 탐색 &amp; 교차 필터',
      exploreDesc: '등급 · 산지 · 정미보합률 · 일본주도 · 가격대 · 키워드를 조합해 45종을 즉시 걸러냅니다. 카드의 <strong>비교 담기</strong>로 최대 3병을 나란히 비교할 수 있어요.',
      searchPlaceholder: '사케 · 양조장 · 키워드 검색 (예: 준마이, 다이긴조, 니가타)',
      emptyText: '조건에 맞는 사케가 없습니다. 필터를 조금 넓혀 보세요. 🍶',
      finderTitle: '내게 맞는 사케 파인더',
      finderDesc: '다섯 축의 맛 선호(긴조향·감칠맛·산미·단맛·여운)와 음용 목적 · 예산 · 도수를 고르면, 전체 45종 DB와의 코사인 유사도 + 가중 거리로 매칭률(%)을 실시간 계산해 상위 추천을 보여줍니다.',
      radarTitle: '내 취향 vs 추천 사케',
      guideTitle: '양조 방식 · 산지 도감',
      guideDesc: '쌀이 사케가 되기까지의 6단계를 눌러 따라가 보고, 산지별 사케 지형과 내 사케가 어디서 왔는지 확인해 보세요.',
      processHeading: '사케 양조 6단계 — 직접 눌러 보세요',
      regionGuideTitle: '산지별 사케 가이드',
      regionSub: '카드의 맛 경향은 수록된 사케 DB의 5축 값을 평균낸 값입니다. 카드를 누르면 그 산지로 도감이 필터링됩니다.',
      glossaryTitle: '사케 용어 사전',
      glossaryDesc: '정미보합률·일본주도 같은 표기부터 긴조향·아츠칸까지 검색하거나 탭으로 골라 빠르게 확인하세요.',
      glossaryPlaceholder: '용어 검색 (예: 정미보합률, 아츠칸, 긴조향, 준마이)',
      craftHeading: '양조 · 양조장 이야기',
      filters: [
        { key: 'type', label: '등급', allLabel: '전체 등급', options: items => optList(orderedUnique(items, 'type', SAKE_TYPE_ORDER)), match: (i, v) => i.type === v, chip: v => v },
        { key: 'region', label: '산지', allLabel: '전체 산지', options: items => optList(orderedUnique(items, 'region', SAKE_REGION_ORDER)), match: (i, v) => i.region === v, chip: v => v },
        { key: 'seimaibuai', label: '정미보합률', allLabel: '정미보합률 무관', options: () => [
            { value: '', label: '정미보합률 무관' }, { value: '50', label: '50% 이하 (다이긴조급)' }, { value: '60', label: '51~60%' },
            { value: '70', label: '61~70%' }, { value: '71', label: '71% 이상' }
          ], match: (i, v) => v === '50' ? i.seimaibuai <= 50 : v === '60' ? (i.seimaibuai > 50 && i.seimaibuai <= 60) : v === '70' ? (i.seimaibuai > 60 && i.seimaibuai <= 70) : i.seimaibuai >= 71,
          chip: v => '정미보합률 ' + ({ 50: '50% 이하', 60: '51~60%', 70: '61~70%', 71: '71% 이상' }[v] || v) },
        { key: 'nihonshu', label: '일본주도', allLabel: '일본주도 무관', options: () => [
            { value: '', label: '일본주도 무관' }, { value: 'dry', label: '드라이 (-)' }, { value: 'medium', label: '보통 (0~+4)' }, { value: 'sweet', label: '단맛 (+5~)' }
          ], match: (i, v) => v === 'dry' ? i.nihonshu_do <= -1 : v === 'medium' ? (i.nihonshu_do >= 0 && i.nihonshu_do <= 4) : i.nihonshu_do >= 5,
          chip: v => '일본주도 ' + ({ dry: '드라이', medium: '보통', sweet: '단맛' }[v] || v) },
        { key: 'price', label: '가격대', allLabel: '전체 가격대', options: items => optList(sortedBands(items)), match: (i, v) => i.price_krw_band === v, chip: v => '가격: ' + v }
      ],
      sorts: [
        { value: 'default', label: '추천순' },
        { value: 'name', label: '이름 가나다순', cmp: (a, b) => a.name_ko.localeCompare(b.name_ko, 'ko') },
        { value: 'price_asc', label: '가격 낮은순', cmp: (a, b) => priceWon(a.price_krw_band) - priceWon(b.price_krw_band) },
        { value: 'price_desc', label: '가격 높은순', cmp: (a, b) => priceWon(b.price_krw_band) - priceWon(a.price_krw_band) },
        { value: 'seimaibuai_asc', label: '정미보합률 낮은순', cmp: (a, b) => a.seimaibuai - b.seimaibuai },
        { value: 'nihonshu_dry', label: '드라이한순', cmp: (a, b) => b.nihonshu_do - a.nihonshu_do },
        { value: 'abv_desc', label: '도수 높은순', cmp: (a, b) => b.abv - a.abv }
      ],
      cardMeta: it => shortProd(it.brewery) + ' · ' + it.region + ' · 精米 ' + it.seimaibuai + '% · ' + nihonshuText(it.nihonshu_do),
      cardBadgeHtml: it => '<span class="badge info">精米 ' + it.seimaibuai + '%</span>',
      detailBadgesHtml: it => '<span class="badge type">' + esc(it.type) + '</span>' + CATS.sake.cardBadgeHtml(it) + '<span class="badge">' + esc(it.region) + '</span><span class="badge">' + esc(it.price_tier) + '</span>',
      detailSub: it => shortProd(it.brewery),
      recMeta: it => it.type + ' · ' + it.region + ' · 精米 ' + it.seimaibuai + '% · ' + it.price_krw_band,
      finderMeta: it => it.region + ' · ' + it.type + ' · 精米 ' + it.seimaibuai + '% · ' + abvText(it) + ' · ' + it.price_krw_band,
      itemSvg: (it, opts) => sakeBottleSvg(it, opts),
      detailSpecs: it => [
        ['양조장', esc(shortProd(it.brewery))], ['등급', esc(it.type)], ['산지 · 국가', esc(it.region) + ' · ' + esc(it.country)],
        ['정미보합률', esc(it.seimaibuai) + '%'], ['일본주도', esc(nihonshuText(it.nihonshu_do))], ['도수', esc(abvText(it))],
        ['가격대', esc(it.price_krw_band) + ' (' + esc(it.price_tier) + ')']
      ],
      compareRows: it => [
        ['등급 · 산지', esc(it.type) + ' · ' + esc(it.region) + ' (' + esc(it.country) + ')'],
        ['양조장', esc(shortProd(it.brewery))],
        ['정미보합률 · 일본주도', '<strong>' + esc(it.seimaibuai) + '%</strong> · ' + esc(nihonshuText(it.nihonshu_do))],
        ['도수', '<strong>' + esc(abvText(it)) + '</strong>'],
        ['가격대', '<strong>' + esc(it.price_krw_band) + '</strong>'],
        ['테이스팅', 'Nose · ' + esc(it.tasting.nose) + '<br>Palate · ' + esc(it.tasting.palate) + '<br>Finish · ' + esc(it.tasting.finish)],
        ['음용', esc(it.serve)]
      ],
      detailSubmedia: it => detailSubGeneric('sake', it),
      finder: {
        defaultValues: { ginjo_aroma: 50, umami_rice: 60, acidity: 35, sweetness: 30, finish_dry: 55 },
        presets: {
          easy: { label: '입문 준마이', values: { ginjo_aroma: 45, umami_rice: 65, acidity: 30, sweetness: 30, finish_dry: 55 }, purpose: '입문', budget: '30000', abv: 'any' },
          ginjo: { label: '긴조향 러버', values: { ginjo_aroma: 88, umami_rice: 60, acidity: 35, sweetness: 30, finish_dry: 62 }, purpose: '사시미/스시', budget: 'any', abv: 'any' },
          warm: { label: '아츠칸 데움', values: { ginjo_aroma: 30, umami_rice: 75, acidity: 30, sweetness: 35, finish_dry: 55 }, purpose: '따뜻한 데움(아츠칸)', budget: 'any', abv: 'any' },
          gift: { label: '선물·프리미엄', values: { ginjo_aroma: 75, umami_rice: 65, acidity: 35, sweetness: 25, finish_dry: 65 }, purpose: '선물', budget: 'any', abv: 'any' }
        },
        purposes: [
          { value: 'any', label: '무관' }, { value: '입문', label: '입문' }, { value: '사시미/스시', label: '사시미/스시' },
          { value: '따뜻한 데움(아츠칸)', label: '따뜻한 데움(아츠칸)' }, { value: '선물', label: '선물' }
        ],
        budgets: [
          { value: 'any', label: '전체 예산' }, { value: '20000', label: '2만원 이하' }, { value: '50000', label: '5만원 이하' },
          { value: '100000', label: '10만원 이하' }, { value: '200000', label: '20만원 이하' }
        ],
        abvs: [
          { value: 'any', label: '무관' }, { value: 'low', label: '낮게 (14% 이하)' }, { value: 'mid', label: '중간 (14~15.5%)' },
          { value: 'high', label: '높게 (16% 이상)' }
        ],
        abvMatch: (it, pref) => {
          if (pref === 'any') return true;
          if (pref === 'low') return it.abv <= 14;
          if (pref === 'mid') return it.abv > 14 && it.abv < 16;
          if (pref === 'high') return it.abv >= 16;
          return true;
        },
        boost: (it, purpose) => {
          let d = 0;
          const tags = it.tags.join(' ');
          if (purpose === '입문') {
            if (tags.includes('입문자 추천') || it.price_tier === '입문') d += 8;
            if (['준마이', '혼조조', '긴조'].includes(it.type)) d += 4;
            if (it.abv >= 16) d -= 3;
          } else if (purpose === '사시미/스시') {
            if (it.flavor.acidity >= 35) d += 4;
            if (it.flavor.finish_dry >= 55) d += 5;
            if (['준마이 긴조', '준마이 다이긴조', '다이긴조', '긴조'].includes(it.type)) d += 5;
            if (it.flavor.ginjo_aroma >= 65) d += 5;
          } else if (purpose === '따뜻한 데움(아츠칸)') {
            if (/아츠칸|따뜻/.test(it.serve) || tags.includes('아츠칸')) d += 12;
            if (it.flavor.umami_rice >= 65) d += 5;
            if (['나마·니고리', '스파클링'].includes(it.type)) d -= 10;
            if (it.flavor.ginjo_aroma >= 80) d -= 4;
          } else if (purpose === '선물') {
            if (tags.includes('선물')) d += 10;
            if (it.price_tier === '프리미엄' || it.price_tier === '하이엔드') d += 6;
            if (it.type === '준마이 다이긴조') d += 4;
            if (it.price_tier === '입문') d -= 4;
          }
          return d;
        }
      },
      process: [
        {
          ko: '정미', en: 'RICE POLISHING', emoji: '🌾',
          title: '정미 — 쌀을 깎아 심백만 남기다',
          desc: '현미의 겉겨와 단백질·지방이 많은 부분을 깎아내고 전분이 풍부한 심백만 남깁니다. 남은 비율이 정미보합률(%)이며, 60% 이하면 긴조급, 50% 이하면 다이긴조급입니다. 숫자가 낮을수록 잡미가 줄고 섬세한 향이 나옵니다.',
          facts: [
            ['정미보합률', '50% 이하=다이긴조급 · 60% 이하=긴조급 · 70% 이하=혼조조·준마이'],
            ['도정', '시간을 들여 천천히 깎아 쌀이 부서지지 않게 한다'],
            ['효과', '단백질·지방을 줄여 잡미와 숙취 원인을 덜어낸다']
          ]
        },
        {
          ko: '세미·침지', en: 'WASHING & SOAKING', emoji: '💧',
          title: '세미·침지 — 물을 정밀하게 먹이다',
          desc: '쌀을 씻어 겨를 완전히 제거한 뒤 물에 불려 수분을 흡수시킵니다. 정미보합률이 낮은 쌀은 더 빨리 물을 먹기 때문에 침지 시간을 초 단위로 관리하며, 이 수분 함량이 발효의 품질을 좌우합니다.',
          facts: [
            ['흡수율', '약 30% 내외 — 쌀 종류·정미도에 따라 조절'],
            ['시간', '초 단위로 관리하는 양조장이 많다'],
            ['포인트', '물을 많이 먹으면 누룩이 잘 펴지고 잡미도 늘어난다']
          ]
        },
        {
          ko: '증자', en: 'STEAMING', emoji: '♨️',
          title: '증자 — 쌀을 찌다',
          desc: '물에 불린 쌀을 커다란 목 증기통(세이로)에 넣고 증기로 찝니다. 사케는 밥이 아니라 "찐 쌀"로 빚기 때문에, 겉은 단단하고 속은 푸석하게 찌는 것이 좋은 고두밥의 조건입니다.',
          facts: [
            ['도구', '세이로(목 증기통) · 현대식 증자기'],
            ['목표', '겉은 단단하고 속은 부드럽게 — 전분 호화'],
            ['분배', '누룩용·주모용·발효용으로 나눠 냉각한다']
          ]
        },
        {
          ko: '누룩·주모', en: 'KOJI & STARTER', emoji: '🍄',
          title: '누룩·주모 — 효소와 효모를 키우다',
          desc: '찐 쌀에 누룩균(아스페르길루스 오리제)을 번식시켜 아밀라아제로 전분을 당으로 바꿀 준비를 합니다. 별도로 효모와 쌀누룩을 섞어 주모(모토)를 만들어 발효의 씨앗을 키웁니다.',
          facts: [
            ['누룩', 'Aspergillus oryzae — 사케 맛의 80%를 좌우한다고 한다'],
            ['주모', '2~4주 키워 효모를 대량으로 번식'],
            ['포인트', '누룩의 효소가 있어야 쌀의 전분을 발효할 수 있다']
          ]
        },
        {
          ko: '주발효', en: 'MOROMI', emoji: '🫧',
          title: '주발효 — 병행복발효로 빚다',
          desc: '주모에 고두밥·쌀누룩·물을 3~4회 나눠 넣으며 약 3~4주 발효합니다. 당화(전분→당)와 알코올 발효가 같은 통 안에서 동시에 진행되는 사케 고유의 "병행복발효"로, 발효액 도수는 18~20%까지 오릅니다.',
          facts: [
            ['병행복발효', '당화와 발효가 동시에 진행되는 사케만의 방식'],
            ['기간', '보통 3~4주 · 긴조급은 더 저온에서 천천히'],
            ['도수', '발효액 18~20% → 압착·희석 후 제품 도수']
          ]
        },
        {
          ko: '압착·병입', en: 'PRESSING & BOTTLING', emoji: '🍶',
          title: '압착·살균·병입 — 맛을 가두다',
          desc: '발효가 끝난 술을 압착해 주박과 액을 나누고 여과합니다. 60~65℃ 저온 살균(히야로이)으로 효소와 균을 멈춘 뒤 저장·병입하며, 살균을 생략한 나마자케는 냉장 유통합니다.',
          facts: [
            ['압착', '후미주(자연 여과) · 후나시보리 · 압착기'],
            ['살균', '60~65℃ 저온 열처리 — 병내 안정성 확보'],
            ['나마', '살균을 생략한 생주·나마자마 — 냉장 보관 필수']
          ]
        }
      ],
      regionGuide: [
        { key: '니가타', en: 'NIIGATA', desc: '담백하고 깔끔한 "단레이(淡麗) 스타일"의 중심. 청정한 물과 추운 겨울이 정갈한 사케를 만든다.', tags: ['담백', '드라이', '청정수'] },
        { key: '효고', en: 'HYOGO', desc: '야마다니시키의 고향. 니시노미야·이타미의 양조장들이 단단한 감칠맛과 깊은 골격의 사케를 빚는다.', tags: ['야마다니시키', '감칠맛', '골격'] },
        { key: '야마구치', en: 'YAMAGUCHI', desc: '다사이로 세계에 알려진 산지. 야마다니시키를 극한까지 정미해 화려한 긴조향을 낸다.', tags: ['다사이', '긴조향', '야마다니시키'] },
        { key: '교토', en: 'KYOTO', desc: '후시미의 전통 양조. 부드러운 물과 오랜 역사가 어우러져 우아하고 마시기 쉬운 사케를 만든다.', tags: ['후시미', '우아', '부드러움'] },
        { key: '야마가타', en: 'YAMAGATA', desc: '긴조주 문화를 이끈 산지. 과일 향이 화려하고 드라이한 피니시의 사케가 많다.', tags: ['긴조향', '드라이', '사과'] },
        { key: '후쿠이', en: 'FUKUI', desc: '고쿠류 등 정교한 양조장이 모인 산지. 깔끔한 산미와 감칠맛의 균형이 뛰어나다.', tags: ['고쿠류', '산미', '극한'] },
        { key: '후쿠시마', en: 'FUKUSHIMA', desc: '아이즈의 전통 양조. 부드러운 물과 오랜 기술로 감칠맛과 깔끔함을 겸비한 사케를 빚는다.', tags: ['아이즈', '감칠맛', '밸런스'] },
        { key: '야마나시', en: 'YAMANASHI', desc: '남알프스의 청정수와 과일 재배지의 기후로 섬세하고 우아한 사케를 만든다.', tags: ['남알프스', '청정수', '우아'] },
        { key: '에히메', en: 'EHIME', desc: '시코쿠의 청정수와 쌀로 상쾌한 산미와 깔끔한 감칠맛의 사케를 빚는다.', tags: ['시코쿠', '상쾌', '산미'] }
      ],
      regionFilterKey: 'region',
      regionMatch: (it, key) => it.region === key,
      glossary: [
        { term: '준마이', en: 'Junmai', cat: '기초', def: '물·쌀·쌀누룩만으로 빚은 사케. 양조 알코올을 첨가하지 않아 쌀의 감칠맛이 두텁다.' },
        { term: '긴조', en: 'Ginjo', cat: '기초', def: '정미보합률 60% 이하의 쌀을 저온에서 천천히 발효해 과일·꽃 같은 긴조향을 낸 사케.' },
        { term: '다이긴조', en: 'Daiginjo', cat: '등급·표기', def: '정미보합률 50% 이하의 쌀로 빚은 최고 등급. 긴조향이 가장 화려하고 섬세하다.' },
        { term: '준마이 다이긴조', en: 'Junmai Daiginjo', cat: '등급·표기', def: '준마이이면서 정미보합률 50% 이하인 사케. 양조 알코올 없이 최고 등급의 향과 감칠맛을 낸다.' },
        { term: '준마이 긴조', en: 'Junmai Ginjo', cat: '등급·표기', def: '준마이이면서 정미보합률 60% 이하인 사케. 과일 향과 쌀 감칠맛의 균형이 좋다.' },
        { term: '혼조조', en: 'Honjozo', cat: '등급·표기', def: '정미보합률 70% 이하의 쌀에 소량의 양조 알코올을 첨가한 사케. 향과 맛을 정돈하고 가볍게 만든다.' },
        { term: '정미보합률', en: 'Seimaibuai', cat: '등급·표기', def: '현미를 깎아 남긴 비율(%). 낮을수록 고급이며 잡미가 줄고 향이 섬세해진다. 50% 이하=다이긴조급, 60% 이하=긴조급.' },
        { term: '일본주도', en: 'Nihonshu-do', cat: '등급·표기', def: '당분 대비 비중을 수치로 나타낸 것. +가 클수록 드라이, -가 클수록 단맛이다.' },
        { term: '산도', en: 'Acidity', cat: '등급·표기', def: '사케의 산미 수치. 1.0 내외가 표준이고 높으면 신선하고 날카롭게 느껴진다.' },
        { term: '아미노산도', en: 'Amino Acidity', cat: '등급·표기', def: '감칠맛·쌉싸름함의 지표. 높으면 풍부하고 두터운 맛이 난다.' },
        { term: '긴조향', en: 'Ginjo-ka', cat: '맛·향', def: '저온 발효에서 만들어지는 사과·배·바나나·흰 꽃 같은 과일 향. 카프로산 에틸 등이 주성분이다.' },
        { term: '감칠맛', en: 'Umami', cat: '맛·향', def: '아미노산·펩타이드에서 오는 구수하고 둥근 맛. 쌀의 풍미를 느끼게 한다.' },
        { term: '쌀누룩', en: 'Koji', cat: '제조', def: '찐 쌀에 누룩균을 번식시킨 것. 아밀라아제로 전분을 당으로 바꾼다.' },
        { term: '병행복발효', en: 'Multiple Parallel Fermentation', cat: '제조', def: '당화와 알코올 발효가 한 통 안에서 동시에 진행되는 사케 고유의 발효 방식.' },
        { term: '주모', en: 'Shubo / Moto', cat: '제조', def: '효모를 대량으로 번식시킨 발효의 씨앗. 모토·속주모 등이 있다.' },
        { term: '증자', en: 'Steaming', cat: '제조', def: '불린 쌀을 증기로 찐 고두밥. 사케는 밥이 아니라 찐 쌀로 빚는다.' },
        { term: '양조 알코올', en: 'Brewing Alcohol', cat: '제조', def: '혼조조 등에 소량 첨가하는 알코올. 향과 맛을 정돈하고 안정성을 높인다.' },
        { term: '아츠칸', en: 'Atsukan', cat: '음용', def: '45℃ 전후로 데운 사케. 감칠맛이 둥글게 살아나고 쌀의 단맛이 또렷해진다.' },
        { term: '냉사케', en: 'Reishu', cat: '음용', def: '차게 마시는 사케. 긴조향이 또렷하게 드러나며 와인 글라스로 즐기기도 한다.' },
        { term: '나마자케', en: 'Nama-zake', cat: '스타일', def: '살균(열처리)을 하지 않은 생주. 신선한 과일 향과 부드러운 탄산감이 있으며 냉장 보관이 필요하다.' },
        { term: '니고리', en: 'Nigori', cat: '스타일', def: '거르지 않고 병입한 탁한 사케. 쌀의 단맛과 크리미한 질감이 특징이다.' },
        { term: '스파클링 사케', en: 'Sparkling Sake', cat: '스타일', def: '병내 2차 발효 등으로 기포를 담은 사케. 낮은 도수와 섬세한 탄산이 특징이다.' },
        { term: '야마다니시키', en: 'Yamada Nishiki', cat: '품종', def: '사케 쌀의 왕. 심백이 크고 단백질이 적어 다이긴조에 적합하다.' },
        { term: '고햐쿠만고쿠', en: 'Gohyakumangoku', cat: '품종', def: '니가타·호쿠리쿠의 대표 품종. 깔끔하고 가벼운 맛에 잘 어울린다.' }
      ],
      glossaryCats: ['전체', '기초', '등급·표기', '제조', '맛·향', '음용', '스타일', '품종'],
      guidesTitle: '산지별 사케 지형'
    }
  };

  function detailSubGeneric(kind, it) {
    const cat = CATS[kind];
    const img = it.image || {};
    return '<div class="detail-submedia">' +
      '<div class="mini-bottle">' + cat.itemSvg(it) + '</div>' +
      '<p class="photo-credit">' + (img.url
        ? '도감 일러스트(왼쪽)와 함께 수록한 Wikimedia Commons 실사 사진입니다. 사진 출처는 위 크레딧을 참고하세요.'
        : '실사 사진은 Wikimedia Commons에 없어, 주종별 도감 일러스트로 대체했습니다.') + '</p>' +
    '</div>';
  }

  const CAT_LIST = ['whisky', 'beer', 'wine', 'sake'];

  // 정규화 및 초기 상태
  CAT_LIST.forEach(id => {
    const c = CATS[id];
    c.items = (c.doc[c.listKey] || []).slice();
    c.byId = new Map(c.items.map(i => [i.id, i]));
    c.compare = [];
    c.filterState = { q: '', sort: 'default' };
    c.filters.forEach(f => { c.filterState[f.key] = ''; });
    c.finderState = { values: Object.assign({}, c.finder.defaultValues), purpose: 'any', budget: 'any', abv: 'any', selectedId: null };
    c.activeStep = 0;
    c.glossaryCat = '전체';
    // 검색용 문자열 인덱스
    c.hay = new Map(c.items.map(it => {
      const parts = [];
      const walk = v => {
        if (v == null) return;
        if (Array.isArray(v)) v.forEach(walk);
        else if (typeof v === 'object') Object.values(v).forEach(walk);
        else parts.push(String(v));
      };
      Object.keys(it).forEach(k => { if (k !== 'image' && k !== 'distillery_image') walk(it[k]); });
      return [it.id, parts.join(' ').toLowerCase()];
    }));
  });

  const state = { active: 'whisky' };
  function activeCat() { return CATS[state.active]; }

  /* ── 레이더 차트 SVG ─────────────────────────────── */
  function radarSvg(series, opts, axes) {
    opts = opts || {};
    axes = axes || activeCat().axes;
    const size = opts.size || 320;
    const cx = size / 2, cy = size / 2 + 2;
    const R = size * 0.30;
    const n = axes.length;
    const angle = i => -Math.PI / 2 + i * 2 * Math.PI / n;
    const pt = (i, v) => {
      const a = angle(i), r = R * (clamp(v, 0, 100) / 100);
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    };
    let s = '<svg viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + esc(opts.aria || '5축 플레이버 레이더 차트') + '">';
    [20, 40, 60, 80, 100].forEach(v => {
      const pts = axes.map((_, i) => pt(i, v).map(x => x.toFixed(1)).join(',')).join(' ');
      s += '<polygon class="radar-grid" points="' + pts + '"/>';
    });
    axes.forEach((a, i) => {
      const p = pt(i, 100);
      s += '<line class="radar-axis" x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '"/>';
      const lx = cx + Math.cos(angle(i)) * R * 1.2;
      const ly = cy + Math.sin(angle(i)) * R * 1.2;
      let anchor = 'middle';
      if (Math.cos(angle(i)) > 0.25) anchor = 'start';
      else if (Math.cos(angle(i)) < -0.25) anchor = 'end';
      const dy = Math.sin(angle(i)) < -0.5 ? -4 : (Math.sin(angle(i)) > 0.5 ? 10 : 4);
      s += '<text class="radar-label" x="' + lx.toFixed(1) + '" y="' + (ly + dy).toFixed(1) + '" text-anchor="' + anchor + '">' + esc(a.radarLabel || a.label) + '</text>';
    });
    s += '<text class="radar-tick" x="' + (cx + 4) + '" y="' + (cy - R * 0.5 + 3).toFixed(1) + '">50</text>';
    s += '<text class="radar-tick" x="' + (cx + 4) + '" y="' + (cy - R + 3).toFixed(1) + '">100</text>';
    series.forEach(se => {
      const pts = se.values.map((v, i) => pt(i, v).map(x => x.toFixed(1)).join(',')).join(' ');
      s += '<polygon class="radar-poly" points="' + pts + '" fill="' + se.color + '" fill-opacity="' + (se.fill == null ? 0.18 : se.fill) + '" stroke="' + se.color + '"' + (se.dashed ? ' stroke-dasharray="6 5"' : '') + '/>';
      se.values.forEach((v, i) => {
        const p = pt(i, v);
        s += '<circle class="radar-dot" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.2" fill="' + se.color + '"/>';
      });
    });
    s += '<circle class="radar-center" cx="' + cx + '" cy="' + cy + '" r="3"/>';
    s += '</svg>';
    return s;
  }

  /* ── 이미지 지연 로딩 (IntersectionObserver) ────────── */
  const slotObserver = ('IntersectionObserver' in window)
    ? new IntersectionObserver(function (entries) {
        entries.forEach(en => {
          if (en.isIntersecting) {
            slotObserver.unobserve(en.target);
            hydrateSlot(en.target);
          }
        });
      }, { rootMargin: '700px 0px' })
    : null;

  function setFallback(slot) {
    if (slot._fb) {
      const wrap = document.createElement('span');
      wrap.className = 'img-err';
      wrap.innerHTML = slot._fb;
      slot.innerHTML = '';
      slot.appendChild(wrap);
    }
  }
  function hydrateSlot(slot) {
    if (slot._done) return;
    slot._done = true;
    const url = slot.dataset.src;
    if (!url) { setFallback(slot); return; }
    const img = document.createElement('img');
    img.alt = slot.dataset.alt || '';
    img.decoding = 'async';
    const kind = slot.dataset.kind || 'bottle';
    if (kind !== 'bottle' && kind !== 'glass') img.className = 'kind-distillery';
    img.addEventListener('error', function () { setFallback(slot); }, { once: true });
    img.src = url;
    slot.innerHTML = '';
    slot.appendChild(img);
  }
  function setupSlots(root, cat) {
    cat = cat || activeCat();
    $$('.img-slot[data-src]', root).forEach(slot => {
      if (slot._bound) return;
      slot._bound = true;
      const wid = slot.dataset.wid;
      if (wid && cat.byId.has(wid)) slot._fb = cat.itemSvg(cat.byId.get(wid));
      if (slotObserver) slotObserver.observe(slot); else hydrateSlot(slot);
    });
  }

  /* ── 테마 ─────────────────────────────────────────── */
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function storedTheme() { try { return localStorage.getItem('whisky-theme'); } catch (e) { return null; } }
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#120e0a' : '#f4eee3');
  }
  applyTheme(storedTheme() || (mq && mq.matches ? 'dark' : 'light'));
  const themeToggle = $('#themeToggle');
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme');
      const next = cur === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { localStorage.setItem('whisky-theme', next); } catch (e) {}
    });
  }
  if (mq && mq.addEventListener) {
    mq.addEventListener('change', e => {
      if (storedTheme()) return;
      applyTheme(e.matches ? 'dark' : 'light');
    });
  }

  /* ── 토스트 ───────────────────────────────────────── */
  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ══════════════════════════════════════════════════
     1. 도감 탐색 & 필터
     ══════════════════════════════════════════════════ */
  const grid = $('#whiskyGrid');

  function renderFilterOptions(cat) {
    const wrap = $('#filterGrid');
    let html = '';
    cat.filters.forEach(f => {
      const opts = typeof f.options === 'function' ? f.options(cat.items) : f.options;
      html += '<label class="field"><span>' + esc(f.label) + '</span><select data-filter="' + f.key + '" aria-label="' + esc(f.label) + '">';
      if (f.allLabel) html += '<option value="">' + esc(f.allLabel) + '</option>';
      let lastGroup = null;
      opts.forEach(o => {
        const grp = o.group || null;
        if (grp !== lastGroup) {
          if (lastGroup !== null) html += '</optgroup>';
          if (grp !== null) html += '<optgroup label="' + esc(grp) + '">';
          lastGroup = grp;
        }
        html += '<option value="' + esc(o.value) + '">' + esc(o.label || o.value) + '</option>';
      });
      if (lastGroup !== null) html += '</optgroup>';
      html += '</select></label>';
    });
    html += '<label class="field"><span>정렬</span><select data-filter="sort" aria-label="정렬">' +
      cat.sorts.map(s => '<option value="' + esc(s.value) + '">' + esc(s.label) + '</option>').join('') + '</select></label>';
    wrap.innerHTML = html;
    const st = cat.filterState;
    $$('select[data-filter]', wrap).forEach(sel => {
      const k = sel.dataset.filter;
      const v = st[k] || (k === 'sort' ? 'default' : '');
      sel.value = v;
      if (sel.value !== v) sel.value = k === 'sort' ? 'default' : '';
    });
  }

  function filteredList(cat) {
    const st = cat.filterState;
    const tokens = st.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let list = cat.items.filter(it => {
      for (const f of cat.filters) {
        const v = st[f.key];
        if (v && !f.match(it, v)) return false;
      }
      if (tokens.length) {
        const hay = cat.hay.get(it.id) || '';
        for (const t of tokens) { if (!hay.includes(t)) return false; }
      }
      return true;
    });
    const sortDef = cat.sorts.find(s => s.value === st.sort);
    if (sortDef && sortDef.cmp) list = list.slice().sort(sortDef.cmp);
    return list;
  }

  function cardHtml(cat, it) {
    const img = it.image || {};
    const kind = img.kind || '';
    const hasPhoto = !!img.url;
    const cover = hasPhoto && kind !== 'bottle' && kind !== 'glass';
    const over = cover ? cat.itemSvg(it, { cls: 'bottle-overlay' }) : '';
    const inCompare = cat.compare.includes(it.id);
    return '<article class="wcard" data-id="' + it.id + '">' +
      '<div class="wcard-media" data-open="' + it.id + '" role="button" tabindex="0" aria-label="' + esc(it.name_ko) + ' 상세 보기">' +
        '<span class="img-slot" data-wid="' + it.id + '" data-src="' + esc(img.url || '') + '" data-kind="' + esc(kind) + '" data-alt="' + esc(it.name_ko + ' — ' + it.name_en) + '"></span>' + over +
        '<div class="badge-row"><span class="badge type">' + esc(it.type) + '</span>' + cat.cardBadgeHtml(it) + '</div>' +
      '</div>' +
      '<div class="wcard-body">' +
        '<h3 class="wcard-name" data-open="' + it.id + '">' + esc(it.name_ko) + '</h3>' +
        '<p class="wcard-en">' + esc(it.name_en) + '</p>' +
        '<p class="wcard-meta">' + esc(cat.cardMeta(it)) + '</p>' +
        '<div class="wcard-tags">' + it.tags.slice(0, 2).map(t => '<span class="tag hl">' + esc(t) + '</span>').join('') + '</div>' +
        '<div class="flavor-mini">' + cat.axes.map(a => '<div class="fm-row"><span>' + esc(a.short) + '</span><span class="fm-bar"><i style="width:' + it.flavor[a.key] + '%"></i></span></div>').join('') + '</div>' +
        '<div class="wcard-foot">' +
          '<span class="price-block"><span class="price">' + esc(it.price_krw_band) + '</span><span class="tier">' + esc(it.price_tier) + '</span></span>' +
          '<button type="button" class="btn-compare' + (inCompare ? ' in' : '') + '" data-compare="' + it.id + '" aria-pressed="' + (inCompare ? 'true' : 'false') + '">' + (inCompare ? '✓ 담김' : '＋ 비교 담기') + '</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function renderGrid(cat) {
    cat = cat || activeCat();
    const list = filteredList(cat);
    grid.innerHTML = list.map(it => cardHtml(cat, it)).join('');
    setupSlots(grid, cat);
    $('#resultCount').textContent = '전체 ' + cat.items.length + '종 중 ' + list.length + '종 표시';
    $('#emptyState').hidden = list.length !== 0;
    recreateCardsObserver();
    renderActiveChips(cat);
  }

  function renderActiveChips(cat) {
    const st = cat.filterState;
    const chips = [];
    const add = (label, key) => chips.push('<span class="filter-chip">' + esc(label) + '<button type="button" data-clear="' + key + '" aria-label="필터 해제">✕</button></span>');
    if (st.q) add('검색: ' + st.q, 'q');
    cat.filters.forEach(f => {
      const v = st[f.key];
      if (!v) return;
      let label = f.chip ? f.chip(v) : v;
      if (f.key === 'type' && f.chip == null) label = v;
      add(label, f.key);
    });
    $('#activeChips').innerHTML = chips.join('');
  }

  function clearFilter(cat, key) {
    if (key === 'q') {
      cat.filterState.q = '';
      $('#searchInput').value = '';
    } else {
      cat.filterState[key] = '';
      const sel = $('select[data-filter="' + key + '"]', $('#filterGrid'));
      if (sel) sel.value = '';
    }
    renderGrid(cat);
  }

  function bindExplore() {
    let t = null;
    $('#searchInput').addEventListener('input', e => {
      clearTimeout(t);
      const v = e.target.value;
      t = setTimeout(() => { activeCat().filterState.q = v; renderGrid(); }, 130);
    });
    $('#filterGrid').addEventListener('change', e => {
      const sel = e.target.closest('select[data-filter]');
      if (!sel) return;
      const cat = activeCat();
      cat.filterState[sel.dataset.filter] = sel.value;
      renderGrid(cat);
    });
    $('#resetFilters').addEventListener('click', () => {
      const cat = activeCat();
      cat.filterState.q = '';
      cat.filters.forEach(f => { cat.filterState[f.key] = ''; });
      cat.filterState.sort = 'default';
      $('#searchInput').value = '';
      renderFilterOptions(cat);
      renderGrid(cat);
    });
    $('#activeChips').addEventListener('click', e => {
      const b = e.target.closest('[data-clear]');
      if (b) clearFilter(activeCat(), b.dataset.clear);
    });
    grid.addEventListener('click', e => {
      const cmp = e.target.closest('[data-compare]');
      if (cmp) { e.stopPropagation(); toggleCompare(cmp.dataset.compare); return; }
      const op = e.target.closest('[data-open]');
      if (op) openDetail(op.dataset.open);
    });
    grid.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const op = e.target.closest('[data-open]');
      if (op && e.target === op) { e.preventDefault(); openDetail(op.dataset.open); }
    });
  }

  // 외부(산지 카드 등)에서 필터 적용
  function setRegionFilter(cat, val) {
    const key = cat.regionFilterKey;
    cat.filterState[key] = val || '';
    const sel = $('select[data-filter="' + key + '"]', $('#filterGrid'));
    if (sel) {
      sel.value = cat.filterState[key];
      if (sel.value !== cat.filterState[key]) { sel.value = ''; cat.filterState[key] = ''; }
    }
    renderGrid(cat);
    const target = $('#explore');
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (val) toast(val + ' 산지로 필터링했습니다.');
  }

  // 카드 입장 애니메이션(가벼운 페이드) — 기존 관찰자와 별개로 안전하게 동작
  function recreateCardsObserver() {
    // no-op (IntersectionObserver 는 이미지 슬롯 단위로 동작)
  }

  /* ══════════════════════════════════════════════════
     2. 비교함 (탭별 최대 3개)
     ══════════════════════════════════════════════════ */
  const MAX_COMPARE = 3;
  function compareIdsOf(cat) { return cat.compare; }

  function updateCompareUI() {
    const cat = activeCat();
    const ids = cat.compare;
    const nav = $('#compareCountNav');
    if (nav) nav.textContent = String(ids.length);
    document.body.classList.toggle('has-compare', ids.length > 0);
    const bar = $('#compareBar');
    bar.hidden = ids.length === 0;
    $('#compareItems').innerHTML = ids.map(id => {
      const w = cat.byId.get(id);
      return '<span class="compare-chip"><span>' + esc(w.name_ko) + '</span><button type="button" data-remove="' + id + '" aria-label="' + esc(w.name_ko) + ' 비교함에서 빼기">✕</button></span>';
    }).join('') + (ids.length < 2 ? '<span class="compare-hint">2' + (cat.id === 'whisky' ? '병' : '종') + ' 이상 담으면 나란히 비교할 수 있어요.</span>' : '');
    $('#openCompareBtn').textContent = '나란히 비교하기 (' + ids.length + '/' + MAX_COMPARE + ')';
    $$('[data-compare]').forEach(b => {
      const on = ids.includes(b.dataset.compare);
      b.classList.toggle('in', on);
      if (b.classList.contains('btn-compare')) b.textContent = on ? '✓ 담김' : '＋ 비교 담기';
      else if (b.classList.contains('btn')) b.textContent = on ? '✓ 비교함에 담김' : '＋ 비교 담기';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function toggleCompare(id) {
    const cat = activeCat();
    if (!cat.byId.has(id)) return;
    const w = cat.byId.get(id);
    const ids = cat.compare;
    const i = ids.indexOf(id);
    const unit = cat.id === 'whisky' ? '병' : (cat.id === 'beer' ? '캔' : '병');
    if (i >= 0) { ids.splice(i, 1); toast(w.name_ko + '을(를) 비교함에서 뺐습니다.'); }
    else {
      if (ids.length >= MAX_COMPARE) { toast('비교함은 최대 ' + MAX_COMPARE + unit + '까지 담을 수 있어요.'); return; }
      ids.push(id);
      toast(w.name_ko + '을(를) 비교함에 담았습니다. (' + ids.length + '/' + MAX_COMPARE + ')');
    }
    updateCompareUI();
  }

  function compareHtml(cat) {
    const list = cat.compare.map(id => cat.byId.get(id)).filter(Boolean);
    if (!list.length) return '<p class="compare-empty">비교함이 비어 있습니다.</p>';
    const cols = list.map((w, idx) => {
      const color = SERIES_COLORS[idx % SERIES_COLORS.length];
      const img = w.image || {};
      const axes = cat.axes;
      const rows = cat.compareRows(w).map(r => '<div class="compare-spec"><span class="compare-row-label">' + esc(r[0]) + '</span><br>' + r[1] + '</div>').join('');
      return '<div class="compare-col">' +
        '<div class="compare-thumb"><span class="img-slot" data-wid="' + w.id + '" data-src="' + esc(img.url || '') + '" data-kind="' + esc(img.kind || '') + '" data-alt="' + esc(w.name_ko) + '"></span></div>' +
        '<h4>' + esc(w.name_ko) + '</h4><p class="c-en">' + esc(w.name_en) + '</p>' +
        '<div class="compare-radar">' + radarSvg([{ name: w.name_ko, values: axes.map(a => w.flavor[a.key]), color: color, fill: 0.16 }], { size: 250, aria: w.name_ko + ' 5축 레이더' }, axes) + '</div>' +
        '<div class="compare-spec"><span class="compare-row-label">5축 수치 (0~100)</span><br>' + axes.map(a => esc(a.short) + ' <strong>' + w.flavor[a.key] + '</strong>').join(' · ') + '</div>' +
        rows +
        '<button type="button" class="btn btn-ghost btn-small compare-remove" data-compare-remove="' + w.id + '">비교함에서 빼기</button>' +
      '</div>';
    }).join('');
    return '<div class="compare-wrap"><div class="compare-cols" style="grid-template-columns:repeat(' + list.length + ',minmax(200px,1fr))">' + cols + '</div></div>' +
      '<div class="compare-legend">' + list.map((w, i) => '<span class="lg"><i class="dot" style="background:' + SERIES_COLORS[i % 3] + '"></i>' + esc(w.name_ko) + '</span>').join('') + '</div>';
  }

  function compareModalTitleHtml(cat) {
    return '<div class="detail-head"><div class="detail-badges"><span class="badge type">비교함</span><span class="badge">' + cat.compare.length + '/' + MAX_COMPARE + '</span></div>' +
      '<h3 id="modalTitle">나란히 비교</h3><p class="detail-en">스펙 · 가격대 · 5축 레이더와 수치를 나란히 비교합니다.</p></div>';
  }

  function openCompareModal() {
    const cat = activeCat();
    if (cat.compare.length === 0) { toast('먼저 비교할 ' + cat.ko + '를 담아 주세요.'); return; }
    openModalShell(compareModalTitleHtml(cat) + compareHtml(cat));
  }

  /* ══════════════════════════════════════════════════
     3. 상세 모달 & 공통 모달
     ══════════════════════════════════════════════════ */
  const modalOverlay = $('#modalOverlay');
  const modal = $('#modal');
  const modalBody = $('#modalBody');

  function openModalShell(html) {
    modalBody.innerHTML = html;
    modalOverlay.hidden = false;
    document.body.classList.add('modal-open');
    modal.scrollTop = 0;
    setupSlots(modalBody, activeCat());
    modal.focus({ preventScroll: true });
  }
  function closeModal() {
    modalOverlay.hidden = true;
    document.body.classList.remove('modal-open');
  }

  function photoCredit(img) {
    if (!img) return '';
    const note = img.note ? ' · ' + esc(img.note) : '';
    return '<p class="photo-credit">사진: <a href="' + esc(img.page || 'https://commons.wikimedia.org/') + '" target="_blank" rel="noopener noreferrer">' + esc(img.title || 'Wikimedia Commons') + '</a>' +
      ' · ' + esc(img.artist || 'Wikimedia Commons') + ' · ' + esc(img.license || '') + ' · Wikimedia Commons' + note + '</p>';
  }

  function detailHtml(cat, w) {
    const img = w.image || {};
    const kind = img.kind || '';
    const cover = !!img.url && kind !== 'bottle' && kind !== 'glass';
    const over = cover ? cat.itemSvg(w, { cls: 'bottle-overlay' }) : '';
    const specs = cat.detailSpecs(w).map(s => '<div class="spec' + (s[2] ? ' wide' : '') + '"><dt>' + s[0] + '</dt><dd>' + s[1] + '</dd></div>').join('');
    const flavorList = cat.axes.map(a => '<div class="fl-item"><span>' + esc(a.label) + '</span><span class="fl-bar"><i style="width:' + w.flavor[a.key] + '%"></i></span><span class="fl-val">' + w.flavor[a.key] + '</span></div>').join('');
    useEffectNoop();
    return '<div class="detail-head">' +
        '<div class="detail-badges">' + cat.detailBadgesHtml(w) + '</div>' +
        '<h3 id="modalTitle">' + esc(w.name_ko) + '</h3>' +
        '<p class="detail-en">' + esc(w.name_en) + ' · ' + esc(cat.detailSub(w)) + '</p>' +
      '</div>' +
      '<div class="detail-layout">' +
        '<div class="detail-media">' +
          '<div class="detail-photo"><span class="img-slot" data-wid="' + w.id + '" data-src="' + esc(img.url || '') + '" data-kind="' + esc(kind) + '" data-alt="' + esc(w.name_ko + ' — ' + w.name_en) + '"></span>' + over + '</div>' +
          photoCredit(img) +
          cat.detailSubmedia(w) +
        '</div>' +
        '<div class="detail-main">' +
          '<div class="spec-grid">' + specs + '</div>' +
          '<div class="detail-block"><h4>5축 플레이버 프로파일</h4>' +
            '<div class="radar-block"><div class="radar-wrap">' + radarSvg([{ name: w.name_ko, values: cat.axes.map(a => w.flavor[a.key]), color: SERIES_COLORS[0], fill: 0.2 }], { size: 300, aria: w.name_ko + ' 5축 레이더 차트' }, cat.axes) + '</div>' +
            '<div class="flavor-list">' + flavorList + '</div></div>' +
          '</div>' +
          '<div class="detail-block"><h4>테이스팅 노트</h4>' +
            '<div class="tasting-grid">' +
              '<div class="tasting-card"><h5>NOSE</h5><p>' + esc(w.tasting.nose) + '</p></div>' +
              '<div class="tasting-card"><h5>PALATE</h5><p>' + esc(w.tasting.palate) + '</p></div>' +
              '<div class="tasting-card"><h5>FINISH</h5><p>' + esc(w.tasting.finish) + '</p></div>' +
            '</div>' +
          '</div>' +
          '<div class="detail-block"><h4>' + esc(cat.craftHeading) + '</h4><p>' + esc(w.craft_note) + '</p></div>' +
          '<div class="detail-block"><h4>추천 음용법 · 페어링</h4><p><strong>음용법</strong> · ' + esc(w.serve) + '<br><strong>페어링</strong> · ' + esc(w.pairing) + '</p></div>' +
          '<div class="detail-block"><h4>키워드</h4><div class="detail-tags">' + w.tags.map(t => '<span class="tag hl">' + esc(t) + '</span>').join('') + '</div></div>' +
          '<div class="detail-actions">' +
            '<button type="button" class="btn btn-primary btn-small" data-compare="' + w.id + '">' + (cat.compare.includes(w.id) ? '✓ 비교함에 담김' : '＋ 비교 담기') + '</button>' +
            '<button type="button" class="btn btn-ghost btn-small" data-close-modal="1">닫기</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }
  function useEffectNoop() {}

  function openDetail(id) {
    const cat = activeCat();
    const w = cat.byId.get(id);
    if (!w) return;
    openModalShell(detailHtml(cat, w));
  }

  function bindModal() {
    $('#modalClose').addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', e => {
      if (e.target === modalOverlay) closeModal();
      const rm = e.target.closest('[data-compare-remove]');
      if (rm) {
        const cat = activeCat();
        const id = rm.dataset.compareRemove;
        cat.compare = cat.compare.filter(x => x !== id);
        updateCompareUI();
        if (cat.compare.length) modalBody.innerHTML = compareModalTitleHtml(cat) + compareHtml(cat);
        else closeModal();
        setupSlots(modalBody, cat);
        return;
      }
      const cm = e.target.closest('[data-compare]');
      if (cm) { toggleCompare(cm.dataset.compare); return; }
      if (e.target.closest('[data-close-modal]')) closeModal();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !modalOverlay.hidden) closeModal();
    });
  }

  /* ══════════════════════════════════════════════════
     4. 취향 파인더
     ══════════════════════════════════════════════════ */
  function buildFinderControls(cat) {
    const fs = cat.finderState;
    const axes = cat.axes;
    // 프리셋
    $('#finderPresets').innerHTML = Object.keys(cat.finder.presets).map(k =>
      '<button type="button" class="chip-btn" data-preset="' + esc(k) + '">' + esc(cat.finder.presets[k].label) + '</button>'
    ).join('');
    // 슬라이더
    $('#flavorSliders').innerHTML = axes.map(a => {
      const v = fs.values[a.key];
      return '<div class="slider-row">' +
        '<div class="sl-top"><label for="sl-' + a.key + '">' + esc(a.label) + '</label><span class="sl-val" id="slv-' + a.key + '">' + v + '</span></div>' +
        '<input type="range" id="sl-' + a.key + '" min="0" max="100" step="5" value="' + v + '" data-axis="' + a.key + '" style="--pct:' + v + '%" aria-label="' + esc(a.label) + ' 선호도">' +
      '</div>';
    }).join('');
    // 목적
    $('#purposeGroup').innerHTML = cat.finder.purposes.map(p =>
      '<button type="button" class="seg-btn' + (p.value === fs.purpose ? ' active' : '') + '" data-purpose="' + esc(p.value) + '" role="radio" aria-checked="' + (p.value === fs.purpose ? 'true' : 'false') + '">' + esc(p.label) + '</button>'
    ).join('');
    // 예산·도수
    $('#pBudget').innerHTML = cat.finder.budgets.map(o => '<option value="' + esc(o.value) + '">' + esc(o.label) + '</option>').join('');
    $('#pAbv').innerHTML = cat.finder.abvs.map(o => '<option value="' + esc(o.value) + '">' + esc(o.label) + '</option>').join('');
    $('#pBudget').value = fs.budget;
    $('#pAbv').value = fs.abv;
  }

  function syncFinderControls(cat) {
    const fs = cat.finderState;
    const axes = cat.axes;
    axes.forEach(a => {
      const inp = $('#sl-' + a.key);
      if (inp) { inp.value = fs.values[a.key]; inp.style.setProperty('--pct', fs.values[a.key] + '%'); }
      const lab = $('#slv-' + a.key);
      if (lab) lab.textContent = String(fs.values[a.key]);
    });
    $$('#purposeGroup .seg-btn').forEach(b => { const on = b.dataset.purpose === fs.purpose; b.classList.toggle('active', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
    $('#pBudget').value = fs.budget;
    $('#pAbv').value = fs.abv;
  }

  function applyFinderPreset(name) {
    const cat = activeCat();
    const p = cat.finder.presets[name];
    if (!p) return;
    const fs = cat.finderState;
    fs.values = Object.assign({}, p.values);
    fs.purpose = p.purpose; fs.budget = p.budget; fs.abv = p.abv;
    fs.selectedId = null;
    syncFinderControls(cat);
    renderFinder(cat);
    toast('프리셋을 적용했습니다: ' + p.label);
  }

  function passesBudget(cat, it, budgetVal) {
    if (budgetVal === 'any') return true;
    return priceWon(it.price_krw_band) <= Number(budgetVal);
  }

  function matchScore(cat, w, u, purpose) {
    const vals = cat.axes.map(a => w.flavor[a.key]);
    const uv = cat.axes.map(a => u[a.key]);
    let dot = 0, nu = 0, nw = 0, dsum = 0;
    vals.forEach((v, i) => { dot += v * uv[i]; nu += uv[i] * uv[i]; nw += v * v; dsum += (v - uv[i]) * (v - uv[i]); });
    const cos = (nu > 0 && nw > 0) ? dot / Math.sqrt(nu * nw) : 0.4;
    const dist = Math.sqrt(dsum / vals.length) / 100;
    let score = 100 * (0.62 * cos + 0.38 * (1 - dist));
    score += cat.finder.boost(w, purpose);
    return clamp(Math.round(score), 1, 99);
  }

  function finderPool(cat) {
    const fs = cat.finderState;
    return cat.items.filter(w => passesBudget(cat, w, fs.budget) && cat.finder.abvMatch(w, fs.abv))
      .map(w => ({ w: w, score: matchScore(cat, w, fs.values, fs.purpose) }))
      .sort((a, b) => b.score - a.score || a.w.name_ko.localeCompare(b.w.name_ko, 'ko'));
  }

  function renderFinder(cat) {
    cat = cat || activeCat();
    const fs = cat.finderState;
    const axes = cat.axes;
    const pool = finderPool(cat);
    const top = pool.slice(0, 8);
    if (!top.length) {
      $('#finderResults').innerHTML = '<p class="compare-empty">선택한 예산·도수 조건에 맞는 ' + esc(cat.ko) + '가 없습니다. 예산대나 도수 선호를 넓혀 보세요.</p>';
      $('#finderCount').textContent = '0종';
      $('#finderRadar').innerHTML = radarSvg([{ name: '내 취향', values: axes.map(a => fs.values[a.key]), color: USER_COLOR, dashed: true, fill: 0.12 }], { size: 380, aria: '내 취향 레이더' }, axes);
      $('#radarPickName').textContent = '추천 없음';
      $('#radarPickMeta').textContent = '';
      return;
    }
    if (!fs.selectedId || !top.some(t => t.w.id === fs.selectedId)) fs.selectedId = top[0].w.id;
    const selected = top.find(t => t.w.id === fs.selectedId) || top[0];
    const selW = selected.w;
    $('#finderCount').textContent = '조건 충족 ' + pool.length + '종 중 상위 ' + top.length + '종';

    const radarSeries = [
      { name: '내 취향', values: axes.map(a => fs.values[a.key]), color: USER_COLOR, dashed: true, fill: 0.10 },
      { name: selW.name_ko, values: axes.map(a => selW.flavor[a.key]), color: SERIES_COLORS[0], fill: 0.24 }
    ];
    $('#finderRadar').innerHTML = radarSvg(radarSeries, { size: 380, aria: '내 취향과 ' + selW.name_ko + ' 비교 레이더' }, axes);
    $('#radarPickName').textContent = selW.name_ko;
    $('#radarPickMeta').textContent = '매칭률 ' + selected.score + '% · ' + cat.finderMeta(selW);

    $('#finderResults').innerHTML = top.map((t, i) => {
      const w = t.w;
      const img = w.image || {};
      return '<div class="rec-card' + (w.id === fs.selectedId ? ' selected' : '') + '" data-rec="' + w.id + '" role="button" tabindex="0" aria-pressed="' + (w.id === fs.selectedId ? 'true' : 'false') + '">' +
        '<span class="rec-match">' + t.score + '<small>%</small></span>' +
        '<span class="rec-thumb"><span class="img-slot" data-wid="' + w.id + '" data-src="' + esc(img.url || '') + '" data-kind="' + esc(img.kind || '') + '" data-alt="' + esc(w.name_ko) + '"></span></span>' +
        '<span class="rec-info">' +
          '<span class="rec-rank">NO.' + (i + 1) + '</span>' +
          '<div class="rec-name">' + esc(w.name_ko) + '</div>' +
          '<div class="rec-en">' + esc(w.name_en) + '</div>' +
          '<div class="rec-meta">' + esc(cat.recMeta(w)) + '</div>' +
          '<div class="rec-bar"><i style="width:' + t.score + '%"></i></div>' +
          '<button type="button" class="btn btn-ghost btn-small" style="margin-top:8px" data-open="' + w.id + '">상세 보기 →</button>' +
        '</span>' +
      '</div>';
    }).join('');
    setupSlots($('#finderResults'), cat);
  }

  function bindFinder() {
    $('#flavorSliders').addEventListener('input', e => {
      const cat = activeCat();
      const inp = e.target.closest('input[type="range"]');
      if (!inp) return;
      const k = inp.dataset.axis;
      const val = Number(inp.value);
      cat.finderState.values[k] = val;
      inp.style.setProperty('--pct', val + '%');
      const lab = $('#slv-' + k);
      if (lab) lab.textContent = String(val);
      renderFinder(cat);
    });
    $('#purposeGroup').addEventListener('click', e => {
      const b = e.target.closest('.seg-btn');
      if (!b) return;
      const cat = activeCat();
      cat.finderState.purpose = b.dataset.purpose;
      $$('#purposeGroup .seg-btn').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-checked', x === b ? 'true' : 'false'); });
      renderFinder(cat);
    });
    $('#pBudget').addEventListener('change', e => { const cat = activeCat(); cat.finderState.budget = e.target.value; renderFinder(cat); });
    $('#pAbv').addEventListener('change', e => { const cat = activeCat(); cat.finderState.abv = e.target.value; renderFinder(cat); });
    $('#finderPresets').addEventListener('click', e => {
      const b = e.target.closest('[data-preset]');
      if (b) applyFinderPreset(b.dataset.preset);
    });
    $('#finderReset').addEventListener('click', () => {
      const cat = activeCat();
      cat.finderState.values = Object.assign({}, cat.finder.defaultValues);
      cat.finderState.purpose = 'any'; cat.finderState.budget = 'any'; cat.finderState.abv = 'any'; cat.finderState.selectedId = null;
      syncFinderControls(cat);
      renderFinder(cat);
    });
    $('#finderResults').addEventListener('click', e => {
      const op = e.target.closest('[data-open]');
      if (op) { e.stopPropagation(); openDetail(op.dataset.open); return; }
      const rc = e.target.closest('[data-rec]');
      if (rc) { activeCat().finderState.selectedId = rc.dataset.rec; renderFinder(); }
    });
    $('#finderResults').addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const rc = e.target.closest('[data-rec]');
      if (rc && e.target === rc) { e.preventDefault(); activeCat().finderState.selectedId = rc.dataset.rec; renderFinder(); }
    });
  }

  /* ══════════════════════════════════════════════════
     5. 제조 6단계 도감
     ══════════════════════════════════════════════════ */
  function buildProcess(cat) {
    cat = cat || activeCat();
    const PROCESS = cat.process;
    const activeStep = cat.activeStep;
    const W = 800, H = 108, bw = 114, gap = (W - 24 - bw * 6) / 5;
    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(cat.ko) + ' 6단계 제조 공정 다이어그램">' +
      '<defs><marker id="pdArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="currentColor" opacity=".55"/></marker></defs>';
    PROCESS.forEach((p, i) => {
      const x = 12 + i * (bw + gap);
      svg += '<g class="pd-node" data-step="' + i + '" style="cursor:pointer">' +
        '<rect class="pd-box' + (i === activeStep ? ' active' : '') + '" x="' + x.toFixed(1) + '" y="10" width="' + bw + '" height="84" rx="13"/>' +
        '<text class="pd-num" x="' + (x + 12).toFixed(1) + '" y="29">0' + (i + 1) + '</text>' +
        '<text x="' + (x + bw - 12).toFixed(1) + '" y="31" text-anchor="end" font-size="17">' + p.emoji + '</text>' +
        '<text class="pd-title" x="' + (x + bw / 2).toFixed(1) + '" y="58" text-anchor="middle">' + esc(p.ko) + '</text>' +
        '<text class="pd-en" x="' + (x + bw / 2).toFixed(1) + '" y="75" text-anchor="middle">' + esc(p.en) + '</text>' +
      '</g>';
      if (i < PROCESS.length - 1) {
        const ax = x + bw + 4, ay = 52, bx = x + bw + gap - 4;
        svg += '<path class="pd-arrow" d="M' + ax.toFixed(1) + ',' + ay + ' L' + bx.toFixed(1) + ',' + ay + '" style="color:var(--line-strong)"/>';
      }
    });
    svg += '</svg>';
    $('#processDiagram').innerHTML = svg;
    $('#processSteps').innerHTML = PROCESS.map((p, i) =>
      '<button type="button" class="step-btn' + (i === activeStep ? ' active' : '') + '" data-step="' + i + '" role="tab" aria-selected="' + (i === activeStep ? 'true' : 'false') + '">' +
      '<span class="n">0' + (i + 1) + '</span><span class="ko">' + esc(p.ko) + '</span><span class="en">' + esc(p.en) + '</span></button>'
    ).join('');
    renderStepDetail(cat);
  }

  function renderStepDetail(cat) {
    cat = cat || activeCat();
    const PROCESS = cat.process;
    const activeStep = cat.activeStep;
    const p = PROCESS[activeStep];
    $('#processDetail').innerHTML =
      '<div class="pd-copy">' +
        '<h4>' + p.emoji + ' ' + esc(p.title) + '<small>STEP 0' + (activeStep + 1) + ' / 06</small></h4>' +
        '<p>' + esc(p.desc) + '</p>' +
        '<div class="pd-nav">' +
          '<button type="button" class="btn btn-ghost btn-small" data-step-nav="prev"' + (activeStep === 0 ? ' disabled' : '') + '>← 이전 단계</button>' +
          '<button type="button" class="btn btn-primary btn-small" data-step-nav="next"' + (activeStep === PROCESS.length - 1 ? ' disabled' : '') + '>다음 단계 →</button>' +
        '</div>' +
      '</div>' +
      '<div class="pd-facts">' + p.facts.map(f => '<div class="pd-fact"><strong>' + esc(f[0]) + '</strong>' + esc(f[1]) + '</div>').join('') + '</div>';
    $$('#processSteps .step-btn').forEach((b, i) => { b.classList.toggle('active', i === activeStep); b.setAttribute('aria-selected', i === activeStep ? 'true' : 'false'); });
    $$('#processDiagram .pd-box').forEach((b, i) => b.classList.toggle('active', i === activeStep));
  }

  function setStep(i) {
    const cat = activeCat();
    if (i < 0 || i >= cat.process.length) return;
    cat.activeStep = i;
    renderStepDetail(cat);
  }

  function bindProcess() {
    $('#processSteps').addEventListener('click', e => {
      const b = e.target.closest('[data-step]');
      if (b) setStep(Number(b.dataset.step));
    });
    $('#processDiagram').addEventListener('click', e => {
      const g = e.target.closest('[data-step]');
      if (g) setStep(Number(g.dataset.step));
    });
    $('#processDetail').addEventListener('click', e => {
      const b = e.target.closest('[data-step-nav]');
      if (!b || b.disabled) return;
      setStep(activeCat().activeStep + (b.dataset.stepNav === 'next' ? 1 : -1));
    });
  }

  /* ══════════════════════════════════════════════════
     6. 산지 가이드
     ══════════════════════════════════════════════════ */
  function buildRegionGuide(cat) {
    cat = cat || activeCat();
    const wrap = $('#regionGrid');
    wrap.innerHTML = cat.regionGuide.map(g => {
      const list = cat.items.filter(it => cat.regionMatch(it, g.key));
      if (!list.length) return '';
      const avg = cat.axes.map(a => Math.round(list.reduce((s, w) => s + w.flavor[a.key], 0) / list.length));
      const bars = cat.axes.map((a, i) => '<div class="fm-row"><span>' + esc(a.short) + '</span><span class="fm-bar"><i style="width:' + avg[i] + '%"></i></span></div>').join('');
      return '<button type="button" class="region-card" data-region="' + esc(g.key) + '">' +
        '<span class="region-top"><span><span class="region-name">' + esc(g.key) + '</span><br><span class="region-en">' + esc(g.en) + '</span></span><span class="region-count">' + list.length + '종</span></span>' +
        '<span class="region-desc">' + esc(g.desc) + '</span>' +
        '<span class="region-tags">' + g.tags.map(t => '<span class="tag hl">' + esc(t) + '</span>').join('') + '</span>' +
        '<span class="region-bars">' + bars + '</span>' +
      '</button>';
    }).join('');
  }

  function bindRegionGuide() {
    $('#regionGrid').addEventListener('click', e => {
      const b = e.target.closest('[data-region]');
      if (!b) return;
      setRegionFilter(activeCat(), b.dataset.region);
    });
  }

  /* ══════════════════════════════════════════════════
     7. 용어 사전
     ══════════════════════════════════════════════════ */
  function buildGlossaryTabs(cat) {
    cat = cat || activeCat();
    $('#glossaryTabs').innerHTML = cat.glossaryCats.map(c =>
      '<button type="button" class="seg-btn' + (c === cat.glossaryCat ? ' active' : '') + '" data-gcat="' + esc(c) + '" role="tab" aria-selected="' + (c === cat.glossaryCat ? 'true' : 'false') + '">' + esc(c) + '</button>'
    ).join('');
  }

  function renderGlossary(cat) {
    cat = cat || activeCat();
    const q = ($('#glossarySearch').value || '').trim().toLowerCase();
    const list = cat.glossary.filter(g => {
      if (cat.glossaryCat !== '전체' && g.cat !== cat.glossaryCat) return false;
      if (!q) return true;
      return (g.term + ' ' + g.en + ' ' + g.def + ' ' + g.cat).toLowerCase().includes(q);
    });
    const hi = (text) => {
      if (!q) return esc(text);
      const idx = String(text).toLowerCase().indexOf(q);
      if (idx < 0) return esc(text);
      return esc(text.slice(0, idx)) + '<mark>' + esc(text.slice(idx, idx + q.length)) + '</mark>' + esc(text.slice(idx + q.length));
    };
    $('#glossaryGrid').innerHTML = list.map(g =>
      '<article class="term-card" id="term-' + encodeURIComponent(g.term) + '">' +
        '<span class="term-cat">' + esc(g.cat) + '</span>' +
        '<h4>' + hi(g.term) + ' <span>' + hi(g.en) + '</span></h4>' +
        '<p>' + hi(g.def) + '</p>' +
      '</article>'
    ).join('');
    $('#glossaryEmpty').hidden = list.length !== 0;
  }

  function bindGlossary() {
    $('#glossaryTabs').addEventListener('click', e => {
      const b = e.target.closest('[data-gcat]');
      if (!b) return;
      const cat = activeCat();
      cat.glossaryCat = b.dataset.gcat;
      buildGlossaryTabs(cat);
      renderGlossary(cat);
    });
    let gt = null;
    $('#glossarySearch').addEventListener('input', () => { clearTimeout(gt); gt = setTimeout(() => renderGlossary(), 90); });
  }

  /* ══════════════════════════════════════════════════
     8. 히어로 · 카테고리 전환 · 초기화
     ══════════════════════════════════════════════════ */
  function renderHero(cat) {
    $('#heroEyebrow').textContent = cat.hero.eyebrow;
    $('#heroTitle').innerHTML = cat.hero.title;
    $('#heroLead').innerHTML = cat.hero.lead;
    $('#heroBottles').innerHTML = cat.heroHtml();
    $('#statCountLabel').textContent = cat.statLabels[0];
    $('#statPhotosLabel').textContent = cat.statLabels[1];
    $('#statProducerLabel').textContent = cat.statLabels[2];
    $('#statRegionsLabel').textContent = cat.statLabels[3];
    $('#statCount').textContent = String(cat.items.length);
    $('#statPhotos').textContent = String(cat.items.filter(i => i.image && i.image.url).length);
    $('#statDistilleries').textContent = String(new Set(cat.items.map(cat.producer)).size);
    $('#statRegions').textContent = String(new Set(cat.items.map(cat.regionOf)).size);
  }

  function applyCategoryTexts(cat) {
    document.body.setAttribute('data-cat', cat.id);
    $('#exploreTitle').innerHTML = cat.exploreTitle;
    $('#exploreDesc').innerHTML = cat.exploreDesc;
    $('#searchInput').placeholder = cat.searchPlaceholder;
    $('#searchInput').setAttribute('aria-label', cat.ko + ' 검색');
    $('#emptyState').textContent = cat.emptyText;
    $('#finderTitle').textContent = cat.finderTitle;
    $('#finderDesc').textContent = cat.finderDesc;
    $('#radarTitle').textContent = cat.radarTitle;
    $('#guideTitle').textContent = cat.guideTitle;
    $('#guideDesc').textContent = cat.guideDesc;
    $('#processHeading').textContent = cat.processHeading;
    $('#regionGuideTitle').textContent = cat.regionGuideTitle;
    $('#regionSub').textContent = cat.regionSub;
    $('#glossaryTitle').textContent = cat.glossaryTitle;
    $('#glossaryDesc').textContent = cat.glossaryDesc;
    $('#glossarySearch').placeholder = cat.glossaryPlaceholder;
    $('#glossarySearch').value = '';
  }

  function switchCat(catId) {
    const cat = CATS[catId];
    if (!cat) return;
    state.active = catId;
    $$('#catTabs .cat-tab').forEach(b => {
      const on = b.dataset.cat === catId;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    applyCategoryTexts(cat);
    renderHero(cat);
    renderFilterOptions(cat);
    $('#searchInput').value = cat.filterState.q || '';
    renderGrid(cat);
    buildFinderControls(cat);
    renderFinder(cat);
    buildProcess(cat);
    buildRegionGuide(cat);
    buildGlossaryTabs(cat);
    renderGlossary(cat);
    updateCompareUI();
    // 탭 바 높이 갱신용 커스텀 이벤트
    try { window.dispatchEvent(new Event('resize')); } catch (e) {}
  }

  function setupHeaderOffset() {
    const header = $('#siteHeader');
    const catBar = $('#catBar');
    function update() {
      const mobile = window.matchMedia && window.matchMedia('(max-width: 820px)').matches;
      const h = mobile ? 0 : (header ? header.offsetHeight : 66);
      document.documentElement.style.setProperty('--header-h', h + 'px');
      if (catBar) catBar.style.top = h + 'px';
    }
    update();
    window.addEventListener('resize', update);
  }

  function init() {
    if (!$('#catTabs')) return;
    // 카테고리 탭
    $('#catTabs').addEventListener('click', e => {
      const b = e.target.closest('.cat-tab');
      if (!b || b.dataset.cat === state.active) return;
      switchCat(b.dataset.cat);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    $('#catTabs').addEventListener('keydown', e => {
      const b = e.target.closest('.cat-tab');
      if (!b) return;
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const tabs = $$('#catTabs .cat-tab');
      const idx = tabs.indexOf(b);
      const next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      if (next) { next.focus(); switchCat(next.dataset.cat); }
    });

    bindExplore();
    bindFinder();
    bindProcess();
    bindRegionGuide();
    bindGlossary();
    bindModal();
    setupHeaderOffset();

    $('#navCompareBtn').addEventListener('click', () => { if (activeCat().compare.length) openCompareModal(); else toast('비교함이 비어 있어요. 카드의 "비교 담기"를 눌러 보세요.'); });
    $('#compareBar').addEventListener('click', e => {
      const rm = e.target.closest('[data-remove]');
      if (!rm) return;
      const cat = activeCat();
      cat.compare = cat.compare.filter(x => x !== rm.dataset.remove);
      updateCompareUI();
    });
    $('#openCompareBtn').addEventListener('click', () => {
      const cat = activeCat();
      if (cat.compare.length < 2) { toast('비교하려면 2' + (cat.id === 'whisky' ? '병' : '종') + ' 이상 담아 주세요. (' + cat.compare.length + '/' + MAX_COMPARE + ')'); return; }
      openCompareModal();
    });
    $('#clearCompareBtn').addEventListener('click', () => { activeCat().compare = []; updateCompareUI(); toast('비교함을 비웠습니다.'); });

    switchCat('whisky');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
