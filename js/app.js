/* ══════════════════════════════════════════════════════════
   위스키 도감 · 내게 맞는 위스키 파인더 — app.js
   ══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  // 진단용: 발생한 JS 오류를 window.__errors 에 기록한다 (검증·디버깅 공용).
  window.__errors = window.__errors || [];
  window.addEventListener('error', function (e) { window.__errors.push(String((e && e.message) || e)); });
  window.addEventListener('unhandledrejection', function (e) { window.__errors.push('unhandledrejection: ' + String(e && e.reason)); });

  const DOC = window.WHISKY_DATA || { whiskies: [] };
  const WHISKIES = DOC.whiskies.slice();
  const BY_ID = new Map(WHISKIES.map(w => [w.id, w]));

  const AXES = [
    { key: 'peat_smoke', label: '피트·스모키', short: '피트' },
    { key: 'sherry_dried', label: '셰리·건과일', short: '셰리' },
    { key: 'fruit_floral', label: '과일·플로럴', short: '과일' },
    { key: 'vanilla_honey', label: '바닐라·꿀', short: '바닐라' },
    { key: 'spicy_oak', label: '스파이시·오크', short: '스파이스' }
  ];
  const SERIES_COLORS = ['#e0913f', '#4a9fd8', '#5bbf85'];
  const USER_COLOR = '#4a9fd8';

  const REGION_COLORS = {
    '스페이사이드': '#b4561b', '하이랜드': '#6a8f3f', '아일라': '#2f6f9f', '아일랜즈': '#7a5aa6',
    '캠벨타운': '#9a5b2c', '로우랜드': '#3f8a83', '켄터키': '#b23a2e', '테네시': '#8a3b2e',
    '아일랜드': '#3c8c4a', '일본': '#b23a5a', '대만': '#c08a1e', '인도': '#c26a1a',
    '호주': '#7a3b6a', '웨일스': '#2e7a4e'
  };

  const REGION_ORDER = ['스페이사이드', '하이랜드', '아일라', '아일랜즈', '캠벨타운', '로우랜드', '켄터키', '테네시', '아일랜드', '일본', '대만', '인도', '호주', '웨일스'];
  const PEAT_LABEL = ['피트 없음', '피트 약', '피트 중', '피트 강'];

  /* ── 유틸 ─────────────────────────────────────────── */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function shortDist(w) { return String(w.distillery || '').replace(/\s*\(.*\)\s*$/, ''); }
  function abvText(w) { return (Math.round(w.abv * 10) / 10) + '%'; }
  function ageText(w) { return w.age === 'NAS' || w.age == null ? 'NAS' : w.age + '년'; }
  function priceMin(band) {
    const m = String(band).match(/[\d.]+/g);
    return m ? parseFloat(m[0]) : 0;
  }
  function axisValues(w) { return AXES.map(a => w.flavor[a.key]); }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

  let uidCounter = 0;

  /* ── SVG 병 일러스트 ──────────────────────────────── */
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

  /* ── 레이더 차트 SVG ─────────────────────────────── */
  function radarSvg(series, opts) {
    opts = opts || {};
    const size = opts.size || 320;
    const cx = size / 2, cy = size / 2 + 2;
    const R = size * 0.30;
    const n = 5;
    const angle = i => -Math.PI / 2 + i * 2 * Math.PI / n;
    const pt = (i, v) => {
      const a = angle(i), r = R * (clamp(v, 0, 100) / 100);
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    };
    let s = '<svg viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + esc(opts.aria || '5축 플레이버 레이더 차트') + '">';
    // rings
    [20, 40, 60, 80, 100].forEach(v => {
      const pts = AXES.map((_, i) => pt(i, v).map(x => x.toFixed(1)).join(',')).join(' ');
      s += '<polygon class="radar-grid" points="' + pts + '"/>';
    });
    // axes + labels
    AXES.forEach((a, i) => {
      const p = pt(i, 100);
      s += '<line class="radar-axis" x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '"/>';
      const lx = cx + Math.cos(angle(i)) * R * 1.2;
      const ly = cy + Math.sin(angle(i)) * R * 1.2;
      let anchor = 'middle';
      if (Math.cos(angle(i)) > 0.25) anchor = 'start';
      else if (Math.cos(angle(i)) < -0.25) anchor = 'end';
      const dy = Math.sin(angle(i)) < -0.5 ? -4 : (Math.sin(angle(i)) > 0.5 ? 10 : 4);
      s += '<text class="radar-label" x="' + lx.toFixed(1) + '" y="' + (ly + dy).toFixed(1) + '" text-anchor="' + anchor + '">' + esc(a.label) + '</text>';
    });
    // tick label
    s += '<text class="radar-tick" x="' + (cx + 4) + '" y="' + (cy - R * 0.5 + 3).toFixed(1) + '">50</text>';
    s += '<text class="radar-tick" x="' + (cx + 4) + '" y="' + (cy - R + 3).toFixed(1) + '">100</text>';
    // series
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
    if (slot.dataset.kind === 'distillery') img.className = 'kind-distillery';
    img.addEventListener('error', function () { setFallback(slot); }, { once: true });
    img.src = url;
    slot.innerHTML = '';
    slot.appendChild(img);
  }
  function setupSlots(root) {
    $$('.img-slot[data-src]', root).forEach(slot => {
      if (slot._bound) return;
      slot._bound = true;
      const wid = slot.dataset.wid;
      if (wid && BY_ID.has(wid)) slot._fb = bottleSvg(BY_ID.get(wid));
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
  const filterState = { q: '', type: '', region: '', cask: '', price: '', peat: '', sort: 'default' };
  const grid = $('#whiskyGrid');

  function buildFilterOptions() {
    const types = Array.from(new Set(WHISKIES.map(w => w.type)));
    $('#fType').innerHTML = '<option value="">전체 종류</option>' + types.map(t => '<option value="' + esc(t) + '">' + esc(t) + '</option>').join('');

    const presentRegions = Array.from(new Set(WHISKIES.map(w => w.region)));
    const ordered = REGION_ORDER.filter(r => presentRegions.includes(r));
    presentRegions.forEach(r => { if (!ordered.includes(r)) ordered.push(r); });
    let regionHtml = '<option value="">전체 산지</option>';
    regionHtml += '<optgroup label="스코틀랜드">' + ['스페이사이드', '하이랜드', '아일라', '아일랜즈', '캠벨타운', '로우랜드'].filter(r => presentRegions.includes(r)).map(r => '<option value="' + r + '">' + r + '</option>').join('') + '</optgroup>';
    regionHtml += '<optgroup label="아메리카">' + ['켄터키', '테네시'].filter(r => presentRegions.includes(r)).map(r => '<option value="' + r + '">' + r + '</option>').join('') + '<option value="미국">미국 (켄터키·테네시 전체)</option></optgroup>';
    regionHtml += '<optgroup label="아시아 · 월드">' + ['아일랜드', '일본', '대만', '인도', '호주', '웨일스'].filter(r => presentRegions.includes(r)).map(r => '<option value="' + r + '">' + r + '</option>').join('') + '<option value="기타 월드">기타 월드 (인도·호주·웨일스)</option></optgroup>';
    $('#fRegion').innerHTML = regionHtml;

    const casks = [];
    WHISKIES.forEach(w => w.cask_family.forEach(c => { if (!casks.includes(c)) casks.push(c); }));
    const caskOrder = ['버번 배럴', '셰리', '포트', '와인', '아메리칸 오크', '새 오크', '미즈나라', '럼'];
    casks.sort((a, b) => (caskOrder.indexOf(a) + 99) % 99 - (caskOrder.indexOf(b) + 99) % 99);
    $('#fCask').innerHTML = '<option value="">전체 캐스크</option>' + caskOrder.filter(c => casks.includes(c)).concat(casks.filter(c => !caskOrder.includes(c))).map(c => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join('');

    const bands = [];
    WHISKIES.forEach(w => { if (!bands.includes(w.price_krw_band)) bands.push(w.price_krw_band); });
    bands.sort((a, b) => priceMin(a) - priceMin(b));
    $('#fPrice').innerHTML = '<option value="">전체 가격대</option>' + bands.map(b => '<option value="' + esc(b) + '">' + esc(b) + '</option>').join('');
  }

  function matchRegion(w, val) {
    if (!val) return true;
    if (val === '미국') return w.country === '미국';
    if (val === '기타 월드') return ['인도', '호주', '웨일스'].includes(w.region);
    return w.region === val;
  }

  const HAYSTACK = new Map(WHISKIES.map(w => [w.id, [
    w.name_ko, w.name_en, w.distillery, w.type, w.region, w.country, w.cask, w.peat, w.ncf_cs,
    w.price_krw_band, w.price_tier, w.tasting.nose, w.tasting.palate, w.tasting.finish,
    w.craft_note, w.serve, w.pairing, w.tags.join(' '), w.cask_family.join(' ')
  ].join(' ').toLowerCase()]));

  function filteredList() {
    const tokens = filterState.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let list = WHISKIES.filter(w => {
      if (filterState.type && w.type !== filterState.type) return false;
      if (!matchRegion(w, filterState.region)) return false;
      if (filterState.cask && !w.cask_family.includes(filterState.cask)) return false;
      if (filterState.price && w.price_krw_band !== filterState.price) return false;
      if (filterState.peat === 'none' && w.peat_level !== 0) return false;
      if (filterState.peat === 'any' && w.peat_level === 0) return false;
      if (filterState.peat === 'strong' && w.peat_level !== 3) return false;
      if (tokens.length) {
        const hay = HAYSTACK.get(w.id);
        for (const t of tokens) { if (!hay.includes(t)) return false; }
      }
      return true;
    });
    const s = filterState.sort;
    if (s === 'name') list = list.slice().sort((a, b) => a.name_ko.localeCompare(b.name_ko, 'ko'));
    else if (s === 'abv_desc') list = list.slice().sort((a, b) => b.abv - a.abv);
    else if (s === 'abv_asc') list = list.slice().sort((a, b) => a.abv - b.abv);
    else if (s === 'price_asc') list = list.slice().sort((a, b) => priceMin(a.price_krw_band) - priceMin(b.price_krw_band));
    else if (s === 'price_desc') list = list.slice().sort((a, b) => priceMin(b.price_krw_band) - priceMin(a.price_krw_band));
    else if (s === 'peat_desc') list = list.slice().sort((a, b) => b.peat_level - a.peat_level || b.flavor.peat_smoke - a.flavor.peat_smoke);
    return list;
  }

  function cardHtml(w) {
    const img = w.image || {};
    const kind = img.kind || 'bottle';
    const over = kind === 'distillery' ? bottleSvg(w, { cls: 'bottle-overlay' }) : '';
    return '<article class="wcard" data-id="' + w.id + '">' +
      '<div class="wcard-media" data-open="' + w.id + '" role="button" tabindex="0" aria-label="' + esc(w.name_ko) + ' 상세 보기">' +
        '<span class="img-slot" data-wid="' + w.id + '" data-src="' + esc(img.url || '') + '" data-kind="' + kind + '" data-alt="' + esc(w.name_ko + ' — ' + w.name_en) + '"></span>' +
        over +
        '<div class="badge-row"><span class="badge type">' + esc(w.type) + '</span><span class="badge peat-' + w.peat_level + '">' + PEAT_LABEL[w.peat_level] + '</span></div>' +
      '</div>' +
      '<div class="wcard-body">' +
        '<h3 class="wcard-name" data-open="' + w.id + '">' + esc(w.name_ko) + '</h3>' +
        '<p class="wcard-en">' + esc(w.name_en) + '</p>' +
        '<p class="wcard-meta">' + esc(shortDist(w)) + ' · ' + esc(w.region) + ' · ' + esc(abvText(w)) + ' · ' + esc(ageText(w)) + '</p>' +
        '<div class="wcard-tags">' + w.tags.slice(0, 2).map(t => '<span class="tag hl">' + esc(t) + '</span>').join('') + '</div>' +
        '<div class="flavor-mini">' + AXES.map(a => '<div class="fm-row"><span>' + esc(a.short) + '</span><span class="fm-bar"><i style="width:' + w.flavor[a.key] + '%"></i></span></div>').join('') + '</div>' +
        '<div class="wcard-foot">' +
          '<span class="price-block"><span class="price">' + esc(w.price_krw_band) + '</span><span class="tier">' + esc(w.price_tier) + '</span></span>' +
          '<button type="button" class="btn-compare' + (compareIds.includes(w.id) ? ' in' : '') + '" data-compare="' + w.id + '" aria-pressed="' + (compareIds.includes(w.id) ? 'true' : 'false') + '">' + (compareIds.includes(w.id) ? '✓ 담김' : '＋ 비교 담기') + '</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function renderGrid() {
    const list = filteredList();
    grid.innerHTML = list.map(cardHtml).join('');
    setupSlots(grid);
    $('#resultCount').textContent = '전체 ' + WHISKIES.length + '종 중 ' + list.length + '종 표시';
    $('#emptyState').hidden = list.length !== 0;
    renderActiveChips();
  }

  function renderActiveChips() {
    const chips = [];
    const add = (label, key, val) => chips.push('<span class="filter-chip">' + esc(label) + '<button type="button" data-clear="' + key + '" aria-label="필터 해제">✕</button></span>');
    if (filterState.q) add('검색: ' + filterState.q, 'q', '');
    if (filterState.type) add(filterState.type, 'type', '');
    if (filterState.region) add(filterState.region, 'region', '');
    if (filterState.cask) add('캐스크: ' + filterState.cask, 'cask', '');
    if (filterState.price) add('가격: ' + filterState.price, 'price', '');
    if (filterState.peat) add({ none: '피트 없음', any: '피트 있음', strong: '강한 피트' }[filterState.peat], 'peat', '');
    $('#activeChips').innerHTML = chips.join('');
  }

  function clearFilter(key) {
    const map = { q: '#searchInput', type: '#fType', region: '#fRegion', cask: '#fCask', price: '#fPrice', peat: '#fPeat' };
    filterState[key] = '';
    const elm = $(map[key]);
    if (elm) elm.value = '';
    renderGrid();
  }

  function bindExplore() {
    let t = null;
    $('#searchInput').addEventListener('input', e => {
      clearTimeout(t);
      const v = e.target.value;
      t = setTimeout(() => { filterState.q = v; renderGrid(); }, 130);
    });
    [['#fType', 'type'], ['#fRegion', 'region'], ['#fCask', 'cask'], ['#fPrice', 'price'], ['#fPeat', 'peat'], ['#fSort', 'sort']].forEach(([sel, key]) => {
      $(sel).addEventListener('change', e => { filterState[key] = e.target.value; renderGrid(); });
    });
    $('#resetFilters').addEventListener('click', () => {
      Object.assign(filterState, { q: '', type: '', region: '', cask: '', price: '', peat: '', sort: 'default' });
      ['#searchInput', '#fType', '#fRegion', '#fCask', '#fPrice', '#fPeat'].forEach(s => { const e = $(s); if (e) e.value = ''; });
      $('#fSort').value = 'default';
      renderGrid();
    });
    $('#activeChips').addEventListener('click', e => {
      const b = e.target.closest('[data-clear]');
      if (b) clearFilter(b.dataset.clear);
    });
    // 카드 클릭/키보드 → 상세 모달, 비교 버튼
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
  function setRegionFilter(val) {
    filterState.region = val || '';
    const sel = $('#fRegion');
    if (sel) {
      if (sel.value !== filterState.region) {
        sel.value = filterState.region;
        if (sel.value !== filterState.region) { sel.value = ''; }
      }
    }
    renderGrid();
    const target = $('#explore');
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (val) toast(val + ' 산지로 필터링했습니다.');
  }

  /* ══════════════════════════════════════════════════
     2. 비교함
     ══════════════════════════════════════════════════ */
  let compareIds = [];
  const MAX_COMPARE = 3;

  function updateCompareUI() {
    const nav = $('#compareCountNav');
    if (nav) nav.textContent = String(compareIds.length);
    document.body.classList.toggle('has-compare', compareIds.length > 0);
    const bar = $('#compareBar');
    bar.hidden = compareIds.length === 0;
    $('#compareItems').innerHTML = compareIds.map(id => {
      const w = BY_ID.get(id);
      return '<span class="compare-chip"><span>' + esc(w.name_ko) + '</span><button type="button" data-remove="' + id + '" aria-label="' + esc(w.name_ko) + ' 비교함에서 빼기">✕</button></span>';
    }).join('') + (compareIds.length < 2 ? '<span class="compare-hint">2병 이상 담으면 나란히 비교할 수 있어요.</span>' : '');
    $('#openCompareBtn').textContent = '나란히 비교하기 (' + compareIds.length + '/' + MAX_COMPARE + ')';
    $$('[data-compare]').forEach(b => {
      const on = compareIds.includes(b.dataset.compare);
      b.classList.toggle('in', on);
      if (b.classList.contains('btn-compare')) b.textContent = on ? '✓ 담김' : '＋ 비교 담기';
      else if (b.classList.contains('btn')) b.textContent = on ? '✓ 비교함에 담김' : '＋ 비교 담기';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function toggleCompare(id) {
    if (!BY_ID.has(id)) return;
    const w = BY_ID.get(id);
    const i = compareIds.indexOf(id);
    if (i >= 0) { compareIds.splice(i, 1); toast(w.name_ko + '을(를) 비교함에서 뺐습니다.'); }
    else {
      if (compareIds.length >= MAX_COMPARE) { toast('비교함은 최대 ' + MAX_COMPARE + '병까지 담을 수 있어요.'); return; }
      compareIds.push(id);
      toast(w.name_ko + '을(를) 비교함에 담았습니다. (' + compareIds.length + '/' + MAX_COMPARE + ')');
    }
    updateCompareUI();
  }

  function compareHtml() {
    const list = compareIds.map(id => BY_ID.get(id));
    if (!list.length) return '<p class="compare-empty">비교함이 비어 있습니다.</p>';
    const cols = list.map((w, idx) => {
      const color = SERIES_COLORS[idx % SERIES_COLORS.length];
      const img = w.image || {};
      return '<div class="compare-col">' +
        '<div class="compare-thumb"><span class="img-slot" data-wid="' + w.id + '" data-src="' + esc(img.url || '') + '" data-kind="' + (img.kind || 'bottle') + '" data-alt="' + esc(w.name_ko) + '"></span></div>' +
        '<h4>' + esc(w.name_ko) + '</h4><p class="c-en">' + esc(w.name_en) + '</p>' +
        '<div class="compare-radar">' + radarSvg([{ name: w.name_ko, values: axisValues(w), color: color, fill: 0.16 }], { size: 250, aria: w.name_ko + ' 5축 레이더' }) + '</div>' +
        '<div class="compare-spec"><span class="compare-row-label">5축 수치 (0~100)</span><br>' + AXES.map(a => esc(a.short) + ' <strong>' + w.flavor[a.key] + '</strong>').join(' · ') + '</div>' +
        '<div class="compare-spec"><span class="compare-row-label">도수 · 숙성 · 등급</span><br><strong>' + esc(abvText(w)) + '</strong> · ' + esc(ageText(w)) + ' · ' + esc(w.price_tier) + '</div>' +
        '<div class="compare-spec"><span class="compare-row-label">종류 · 산지</span><br>' + esc(w.type) + ' · ' + esc(w.region) + ' (' + esc(w.country) + ')</div>' +
        '<div class="compare-spec"><span class="compare-row-label">증류소</span><br>' + esc(shortDist(w)) + '</div>' +
        '<div class="compare-spec"><span class="compare-row-label">캐스크</span><br>' + esc(w.cask) + '</div>' +
        '<div class="compare-spec"><span class="compare-row-label">피트</span><br>' + esc(w.peat) + '</div>' +
        '<div class="compare-spec"><span class="compare-row-label">논칠필터 · CS</span><br>' + esc(w.ncf_cs) + '</div>' +
        '<div class="compare-spec"><span class="compare-row-label">가격대</span><br><strong>' + esc(w.price_krw_band) + '</strong></div>' +
        '<div class="compare-spec"><span class="compare-row-label">테이스팅</span><br>Nose · ' + esc(w.tasting.nose) + '<br>Palate · ' + esc(w.tasting.palate) + '<br>Finish · ' + esc(w.tasting.finish) + '</div>' +
        '<button type="button" class="btn btn-ghost btn-small compare-remove" data-compare-remove="' + w.id + '">비교함에서 빼기</button>' +
      '</div>';
    }).join('');
    return '<div class="compare-wrap"><div class="compare-cols" style="grid-template-columns:repeat(' + list.length + ',minmax(200px,1fr))">' + cols + '</div></div>' +
      '<div class="compare-legend">' + list.map((w, i) => '<span class="lg"><i class="dot" style="background:' + SERIES_COLORS[i % 3] + '"></i>' + esc(w.name_ko) + '</span>').join('') + '</div>';
  }

  function openCompareModal() {
    if (compareIds.length === 0) { toast('먼저 비교할 위스키를 담아 주세요.'); return; }
    openModalShell(
      '<div class="detail-head"><div class="detail-badges"><span class="badge type">비교함</span><span class="badge">' + compareIds.length + '/' + MAX_COMPARE + '</span></div>' +
      '<h3 id="modalTitle">나란히 비교</h3><p class="detail-en">스펙 · 가격대 · 5축 레이더와 수치를 나란히 비교합니다.</p></div>' +
      compareHtml()
    );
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
    setupSlots(modalBody);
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

  function detailHtml(w) {
    const img = w.image || {};
    const dimg = w.distillery_image;
    const kind = img.kind || 'bottle';
    const over = kind === 'distillery' ? bottleSvg(w, { cls: 'bottle-overlay' }) : '';
    const specs = [
      ['증류소', esc(shortDist(w))],
      ['종류', esc(w.type)],
      ['산지 · 국가', esc(w.region) + ' · ' + esc(w.country)],
      ['도수', esc(abvText(w))],
      ['숙성', esc(ageText(w))],
      ['가격대', esc(w.price_krw_band) + ' (' + esc(w.price_tier) + ')'],
      ['캐스크', esc(w.cask), true],
      ['피트', esc(w.peat), true],
      ['논칠필터 · 캐스크 스트렝스', esc(w.ncf_cs), true]
    ].map(s => '<div class="spec' + (s[2] ? ' wide' : '') + '"><dt>' + s[0] + '</dt><dd>' + s[1] + '</dd></div>').join('');

    const flavorList = AXES.map(a => '<div class="fl-item"><span>' + esc(a.label) + '</span><span class="fl-bar"><i style="width:' + w.flavor[a.key] + '%"></i></span><span class="fl-val">' + w.flavor[a.key] + '</span></div>').join('');

    let submedia;
    if (dimg) {
      submedia = '<div class="detail-submedia">' +
        '<div class="mini-bottle">' + bottleSvg(w) + '</div>' +
        '<figure><span class="img-slot" data-wid="' + w.id + '" data-src="' + esc(dimg.url) + '" data-kind="distillery" data-alt="' + esc(shortDist(w)) + ' 증류소"></span>' +
        '<figcaption>도감 일러스트(왼쪽)와 증류소 실사 사진 — ' + esc(dimg.title) + ' (' + esc(dimg.license || '') + ')</figcaption></figure>' +
      '</div>';
    } else {
      submedia = '<div class="detail-submedia">' +
        '<div class="mini-bottle">' + bottleSvg(w) + '</div>' +
        '<p class="photo-credit">' + (kind === 'distillery' ? '병 실사 사진은 Wikimedia Commons에 없어, 도감 일러스트와 검증된 증류소 사진으로 대체했습니다.' : '도감 일러스트 — 액체 색과 병 실루엣을 위스키 스타일에 맞춰 그렸습니다.') + '</p>' +
      '</div>';
    }

    return '<div class="detail-head">' +
        '<div class="detail-badges"><span class="badge type">' + esc(w.type) + '</span><span class="badge peat-' + w.peat_level + '">' + PEAT_LABEL[w.peat_level] + '</span><span class="badge">' + esc(w.region) + '</span><span class="badge">' + esc(w.price_tier) + '</span></div>' +
        '<h3 id="modalTitle">' + esc(w.name_ko) + '</h3>' +
        '<p class="detail-en">' + esc(w.name_en) + ' · ' + esc(shortDist(w)) + '</p>' +
      '</div>' +
      '<div class="detail-layout">' +
        '<div class="detail-media">' +
          '<div class="detail-photo"><span class="img-slot" data-wid="' + w.id + '" data-src="' + esc(img.url || '') + '" data-kind="' + kind + '" data-alt="' + esc(w.name_ko + ' — ' + w.name_en) + '"></span>' + over + '</div>' +
          photoCredit(img) +
          submedia +
        '</div>' +
        '<div class="detail-main">' +
          '<div class="spec-grid">' + specs + '</div>' +
          '<div class="detail-block"><h4>5축 플레이버 프로파일</h4>' +
            '<div class="radar-block"><div class="radar-wrap">' + radarSvg([{ name: w.name_ko, values: axisValues(w), color: SERIES_COLORS[0], fill: 0.2 }], { size: 300, aria: w.name_ko + ' 5축 레이더 차트' }) + '</div>' +
            '<div class="flavor-list">' + flavorList + '</div></div>' +
          '</div>' +
          '<div class="detail-block"><h4>테이스팅 노트</h4>' +
            '<div class="tasting-grid">' +
              '<div class="tasting-card"><h5>NOSE</h5><p>' + esc(w.tasting.nose) + '</p></div>' +
              '<div class="tasting-card"><h5>PALATE</h5><p>' + esc(w.tasting.palate) + '</p></div>' +
              '<div class="tasting-card"><h5>FINISH</h5><p>' + esc(w.tasting.finish) + '</p></div>' +
            '</div>' +
          '</div>' +
          '<div class="detail-block"><h4>제조 · 증류소 이야기</h4><p>' + esc(w.craft_note) + '</p></div>' +
          '<div class="detail-block"><h4>추천 음용법 · 페어링</h4><p><strong>음용법</strong> · ' + esc(w.serve) + '<br><strong>페어링</strong> · ' + esc(w.pairing) + '</p></div>' +
          '<div class="detail-block"><h4>키워드</h4><div class="detail-tags">' + w.tags.map(t => '<span class="tag hl">' + esc(t) + '</span>').join('') + '</div></div>' +
          '<div class="detail-actions">' +
            '<button type="button" class="btn btn-primary btn-small" data-compare="' + w.id + '">' + (compareIds.includes(w.id) ? '✓ 비교함에 담김' : '＋ 비교 담기') + '</button>' +
            '<button type="button" class="btn btn-ghost btn-small" data-close-modal="1">닫기</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function openDetail(id) {
    const w = BY_ID.get(id);
    if (!w) return;
    openModalShell(detailHtml(w));
  }

  function bindModal() {
    $('#modalClose').addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', e => {
      if (e.target === modalOverlay) closeModal();
      const rm = e.target.closest('[data-compare-remove]');
      if (rm) {
        const id = rm.dataset.compareRemove;
        compareIds = compareIds.filter(x => x !== id);
        updateCompareUI();
        if (compareIds.length) modalBody.innerHTML = '<div class="detail-head"><div class="detail-badges"><span class="badge type">비교함</span><span class="badge">' + compareIds.length + '/' + MAX_COMPARE + '</span></div><h3 id="modalTitle">나란히 비교</h3></div>' + compareHtml();
        else closeModal();
        setupSlots(modalBody);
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
  const finderState = {
    values: { peat_smoke: 35, sherry_dried: 40, fruit_floral: 50, vanilla_honey: 50, spicy_oak: 35 },
    purpose: 'any', budget: 'any', abv: 'any', selectedId: null
  };
  const PRESETS = {
    easy: { values: { peat_smoke: 5, sherry_dried: 25, fruit_floral: 55, vanilla_honey: 62, spicy_oak: 28 }, purpose: '입문', budget: '10', abv: 'any' },
    sherry: { values: { peat_smoke: 5, sherry_dried: 90, fruit_floral: 45, vanilla_honey: 45, spicy_oak: 50 }, purpose: '니트', budget: 'any', abv: 'any' },
    peat: { values: { peat_smoke: 95, sherry_dried: 30, fruit_floral: 30, vanilla_honey: 35, spicy_oak: 45 }, purpose: '니트', budget: 'any', abv: 'any' },
    highball: { values: { peat_smoke: 10, sherry_dried: 25, fruit_floral: 55, vanilla_honey: 55, spicy_oak: 30 }, purpose: '하이볼', budget: '10', abv: 'low' }
  };

  function buildSliders() {
    const wrap = $('#flavorSliders');
    wrap.innerHTML = AXES.map(a => {
      const v = finderState.values[a.key];
      return '<div class="slider-row">' +
        '<div class="sl-top"><label for="sl-' + a.key + '">' + esc(a.label) + '</label><span class="sl-val" id="slv-' + a.key + '">' + v + '</span></div>' +
        '<input type="range" id="sl-' + a.key + '" min="0" max="100" step="5" value="' + v + '" data-axis="' + a.key + '" style="--pct:' + v + '%" aria-label="' + esc(a.label) + ' 선호도">' +
      '</div>';
    }).join('');
    wrap.addEventListener('input', e => {
      const inp = e.target.closest('input[type="range"]');
      if (!inp) return;
      const k = inp.dataset.axis;
      const val = Number(inp.value);
      finderState.values[k] = val;
      inp.style.setProperty('--pct', val + '%');
      const lab = $('#slv-' + k);
      if (lab) lab.textContent = String(val);
      renderFinder();
    });
    $$('#purposeGroup .seg-btn').forEach(b => {
      b.addEventListener('click', () => {
        finderState.purpose = b.dataset.purpose;
        $$('#purposeGroup .seg-btn').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-checked', x === b ? 'true' : 'false'); });
        renderFinder();
      });
    });
    $('#pBudget').addEventListener('change', e => { finderState.budget = e.target.value; renderFinder(); });
    $('#pAbv').addEventListener('change', e => { finderState.abv = e.target.value; renderFinder(); });
    $('#finderPresets').addEventListener('click', e => {
      const b = e.target.closest('[data-preset]');
      if (!b) return;
      applyFinderPreset(b.dataset.preset);
    });
    $('#finderReset').addEventListener('click', () => {
      finderState.values = { peat_smoke: 35, sherry_dried: 40, fruit_floral: 50, vanilla_honey: 50, spicy_oak: 35 };
      finderState.purpose = 'any'; finderState.budget = 'any'; finderState.abv = 'any'; finderState.selectedId = null;
      syncFinderControls();
      renderFinder();
    });
  }

  function syncFinderControls() {
    AXES.forEach(a => {
      const inp = $('#sl-' + a.key);
      if (inp) { inp.value = finderState.values[a.key]; inp.style.setProperty('--pct', finderState.values[a.key] + '%'); }
      const lab = $('#slv-' + a.key);
      if (lab) lab.textContent = String(finderState.values[a.key]);
    });
    $$('#purposeGroup .seg-btn').forEach(b => { const on = b.dataset.purpose === finderState.purpose; b.classList.toggle('active', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
    $('#pBudget').value = finderState.budget;
    $('#pAbv').value = finderState.abv;
  }

  function applyFinderPreset(name) {
    const p = PRESETS[name];
    if (!p) return;
    finderState.values = Object.assign({}, p.values);
    finderState.purpose = p.purpose; finderState.budget = p.budget; finderState.abv = p.abv;
    finderState.selectedId = null;
    syncFinderControls();
    renderFinder();
    toast('프리셋을 적용했습니다: ' + ({ easy: '부드러운 입문', sherry: '셰리 러버', peat: '피트 러버', highball: '하이볼·가성비' }[name] || name));
  }

  function budgetMax(b) { return b === 'any' ? Infinity : Number(b); }
  function passesBudget(w, b) { return priceMin(w.price_krw_band) <= budgetMax(b); }
  function passesAbv(w, pref) {
    if (pref === 'any') return true;
    if (pref === 'low') return w.abv <= 40;
    if (pref === 'mid') return w.abv > 40 && w.abv < 46;
    if (pref === 'high') return w.abv >= 46;
    if (pref === 'cs') return /캐스크 스트렝스|\(CS/.test(w.ncf_cs);
    return true;
  }

  function matchScore(w, u, purpose) {
    const vals = axisValues(w);
    const uv = AXES.map(a => u[a.key]);
    let dot = 0, nu = 0, nw = 0, dsum = 0;
    vals.forEach((v, i) => { dot += v * uv[i]; nu += uv[i] * uv[i]; nw += v * v; dsum += (v - uv[i]) * (v - uv[i]); });
    const cos = (nu > 0 && nw > 0) ? dot / Math.sqrt(nu * nw) : 0.4;
    const dist = Math.sqrt(dsum / vals.length) / 100;
    let score = 100 * (0.62 * cos + 0.38 * (1 - dist));
    const tags = w.tags.join(' ');
    if (purpose === '입문') {
      if (tags.includes('입문자 추천') || w.price_tier === '입문') score += 8;
      if (w.peat_level === 3) score -= 12; else if (w.peat_level === 2) score -= 4;
    } else if (purpose === '니트') {
      if (/캐스크 스트렝스|논칠필터/.test(w.ncf_cs)) score += 4;
      if (w.peat_level >= 2) score += 2;
      if (tags.includes('하이볼 최강')) score -= 4;
    } else if (purpose === '하이볼') {
      if (tags.includes('하이볼 최강')) score += 12;
      if (w.abv <= 43 && w.peat_level <= 1) score += 5;
      if (w.abv > 50 || w.peat_level === 3) score -= 12;
      if (w.price_tier === '하이엔드') score -= 6;
    } else if (purpose === '선물') {
      if (tags.includes('선물용')) score += 10;
      if (w.price_tier === '프리미엄' || w.price_tier === '하이엔드') score += 5;
      if (w.price_tier === '입문') score -= 4;
    }
    return clamp(Math.round(score), 1, 99);
  }

  function finderPool() {
    return WHISKIES.filter(w => passesBudget(w, finderState.budget) && passesAbv(w, finderState.abv))
      .map(w => ({ w: w, score: matchScore(w, finderState.values, finderState.purpose) }))
      .sort((a, b) => b.score - a.score || a.w.name_ko.localeCompare(b.w.name_ko, 'ko'));
  }

  function renderFinder() {
    const pool = finderPool();
    const top = pool.slice(0, 8);
    if (!top.length) {
      $('#finderResults').innerHTML = '<p class="compare-empty">선택한 예산·도수 조건에 맞는 위스키가 없습니다. 예산대나 도수 선호를 넓혀 보세요.</p>';
      $('#finderCount').textContent = '0종';
      $('#finderRadar').innerHTML = radarSvg([{ name: '내 취향', values: AXES.map(a => finderState.values[a.key]), color: USER_COLOR, dashed: true, fill: 0.12 }], { size: 380, aria: '내 취향 레이더' });
      $('#radarPickName').textContent = '추천 없음';
      $('#radarPickMeta').textContent = '';
      return;
    }
    if (!finderState.selectedId || !top.some(t => t.w.id === finderState.selectedId)) {
      finderState.selectedId = top[0].w.id;
    }
    const selected = top.find(t => t.w.id === finderState.selectedId) || top[0];
    const selW = selected.w;
    $('#finderCount').textContent = '조건 충족 ' + pool.length + '종 중 상위 ' + top.length + '종';

    // 레이더: 내 취향 + 선택한 추천 위스키
    const radarSeries = [
      { name: '내 취향', values: AXES.map(a => finderState.values[a.key]), color: USER_COLOR, dashed: true, fill: 0.10 },
      { name: selW.name_ko, values: axisValues(selW), color: SERIES_COLORS[0], fill: 0.24 }
    ];
    $('#finderRadar').innerHTML = radarSvg(radarSeries, { size: 380, aria: '내 취향과 ' + selW.name_ko + ' 비교 레이더' });
    $('#radarPickName').textContent = selW.name_ko;
    $('#radarPickMeta').textContent = '매칭률 ' + selected.score + '% · ' + selW.region + ' · ' + abvText(selW) + ' · ' + ageText(selW) + ' · ' + selW.price_krw_band + ' · ' + selW.price_tier;

    $('#finderResults').innerHTML = top.map((t, i) => {
      const w = t.w;
      const img = w.image || {};
      return '<div class="rec-card' + (w.id === finderState.selectedId ? ' selected' : '') + '" data-rec="' + w.id + '" role="button" tabindex="0" aria-pressed="' + (w.id === finderState.selectedId ? 'true' : 'false') + '">' +
        '<span class="rec-match">' + t.score + '<small>%</small></span>' +
        '<span class="rec-thumb"><span class="img-slot" data-wid="' + w.id + '" data-src="' + esc(img.url || '') + '" data-kind="' + (img.kind || 'bottle') + '" data-alt="' + esc(w.name_ko) + '"></span></span>' +
        '<span class="rec-info">' +
          '<span class="rec-rank">NO.' + (i + 1) + '</span>' +
          '<div class="rec-name">' + esc(w.name_ko) + '</div>' +
          '<div class="rec-en">' + esc(w.name_en) + '</div>' +
          '<div class="rec-meta">' + esc(w.type) + ' · ' + esc(w.region) + ' · ' + esc(abvText(w)) + ' · ' + esc(w.price_krw_band) + '</div>' +
          '<div class="rec-bar"><i style="width:' + t.score + '%"></i></div>' +
          '<button type="button" class="btn btn-ghost btn-small" style="margin-top:8px" data-open="' + w.id + '">상세 보기 →</button>' +
        '</span>' +
      '</div>';
    }).join('');
    setupSlots($('#finderResults'));
  }

  function bindFinder() {
    $('#finderResults').addEventListener('click', e => {
      const op = e.target.closest('[data-open]');
      if (op) { e.stopPropagation(); openDetail(op.dataset.open); return; }
      const rc = e.target.closest('[data-rec]');
      if (rc) { finderState.selectedId = rc.dataset.rec; renderFinder(); }
    });
    $('#finderResults').addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const rc = e.target.closest('[data-rec]');
      if (rc && e.target === rc) { e.preventDefault(); finderState.selectedId = rc.dataset.rec; renderFinder(); }
    });
  }

  /* ══════════════════════════════════════════════════
     5. 제조 6단계 도감
     ══════════════════════════════════════════════════ */
  const PROCESS = [
    {
      ko: '몰팅', en: 'MALTING', emoji: '🌱',
      title: '몰팅 — 보리를 싹 틔우다',
      desc: '수확한 보리를 물에 2~3일 불려 싹을 틔웁니다. 싹이 나면서 보리 안의 전분을 당으로 바꾸는 효소(아밀라아제)가 활성화되죠. 이 단계를 거쳐야 증류할 수 있는 맥아(malt)가 됩니다.',
      facts: [
        ['원료', '보리(스카치 싱글 몰트)·옥수수·호밀·밀(아메리칸)'],
        ['핵심', '발아로 효소를 깨우는 과정. 피트를 태운 연기로 건조하면 피트 향이 스며든다.'],
        ['용어', '몰트 · 그린 몰트 · 플로어 몰팅']
      ]
    },
    {
      ko: '킬닝', en: 'KILNING', emoji: '🔥',
      title: '킬닝 — 말리고, 피트 향을 입히다',
      desc: '싹이 너무 자라지 않도록 열풍으로 맥아를 말려 발아를 멈추고 수분을 4~5%까지 줄입니다. 이때 장작 대신 이탄(피트)을 태우면 연기의 페놀 성분이 맥아에 배어 스모키한 피트 향이 생깁니다. "피트 PPM"은 바로 이 단계의 결과입니다.',
      facts: [
        ['피트 없음', '0~2 PPM — 부드러운 꽃·과일·꿀 중심'],
        ['중간 피트', '약 15~30 PPM — 은은한 캠프파이어·스파이스'],
        ['강한 피트', '약 35~55 PPM 이상 — 아일라 특유의 타르·해초·소독약 향']
      ]
    },
    {
      ko: '매싱', en: 'MASHING', emoji: '💧',
      title: '매싱·당화 — 당을 우려내다',
      desc: '맥아를 굵게 갈아 뜨거운 물(약 63~68℃)을 여러 차례 부어 젓습니다. 효소가 전분을 발효 가능한 당으로 바꾸고, 달콤한 맥아즙 "워트(wort)"를 얻습니다. 스카치에서는 워트를 3~4회 추출해 발효조로 보냅니다.',
      facts: [
        ['도구', '매시 툰(Mash Tun)'],
        ['산출물', '워트(wort) — 설탕이 녹아 있는 단 맥아즙'],
        ['포인트', '물의 광물질(연수·경수)과 온도가 향의 방향을 정한다.']
      ]
    },
    {
      ko: '발효', en: 'FERMENTATION', emoji: '🫧',
      title: '발효 — 효모가 향을 만들다',
      desc: '워트를 식혀 발효조(워시백)에 넣고 효모를 투입하면 48~72시간 동안 당을 알코올로 바꿉니다. 이때 에스테르·알데하이드 등 수백 가지 향 성분이 만들어지며, 약 8~10% 도수의 "워시(wash)"가 됩니다. 과일·꽃·꿀 같은 향의 상당 부분이 이 단계에서 결정됩니다.',
      facts: [
        ['기간', '보통 48~72시간 (합성 효모 또는 자체 효모)'],
        ['도수', '약 8~10% ABV'],
        ['도구', '우드 워시백(전통) · 스테인리스 워시백']
      ]
    },
    {
      ko: '증류', en: 'DISTILLATION', emoji: '⚗️',
      title: '증류 — 알코올과 향을 농축하다',
      desc: '워시를 구리 증류기로 증류해 도수를 높이고 불순물을 걸러냅니다. 스코틀랜드 싱글 몰트는 보통 포트 스틸로 2회(아일랜드는 3회, 스프링뱅크는 2.5회) 증류합니다. 증류액의 맨 앞("머리")과 맨 끝("꼬리")은 버리고, 중간의 "하트(heart)"만 오크통에 담습니다. 구리는 황 화합물을 흡착해 풍미를 깔끔하게 다듬습니다.',
      facts: [
        ['포트 스틸', '구리 단식 증류기 — 싱글 몰트의 풍미를 만든다'],
        ['컬럼 스틸', '연속식 증류탑 — 가볍고 깨끗한 그레인 위스키용'],
        ['하트 컷', '증류 중 가장 좋은 중간 구간만 취하는 것']
      ]
    },
    {
      ko: '숙성', en: 'MATURATION', emoji: '🛢',
      title: '숙성 — 오크가 풍미를 완성하다',
      desc: '새 술(뉴 메이크)을 오크 캐스크에 담아 최소 3년(스코틀랜드 법), 보통 10년 이상 숙성합니다. 오크의 바닐라·스파이스, 캐스크에 남아 있던 버번·셰리·포트의 향, 산소와의 미세한 반응이 위스키의 색과 맛을 만듭니다. 매년 약 2%씩 자연 증발하는 부피 손실을 "엔젤스 셰어"라 부릅니다.',
      facts: [
        ['최소 숙성', '스코틀랜드 3년 · 미국 스트레이트 위스키 2년(버번은 보통 4년+)'],
        ['캐스크', '엑스-버번 · 셰리 · 포트 · 뉴 오크 · 미즈나라 등'],
        ['색', '카라멜 색소를 쓰지 않는 제품은 캐스크가 색을 만든다(천연색)']
      ]
    }
  ];
  let activeStep = 0;

  function buildProcess() {
    const W = 800, H = 108, bw = 114, gap = (W - 24 - bw * 6) / 5;
    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="몰팅에서 숙성까지 6단계 제조 공정 다이어그램">' +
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
    renderStepDetail();
  }

  function renderStepDetail() {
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
    if (i < 0 || i >= PROCESS.length) return;
    activeStep = i;
    renderStepDetail();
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
      setStep(activeStep + (b.dataset.stepNav === 'next' ? 1 : -1));
    });
  }

  /* ══════════════════════════════════════════════════
     6. 산지 가이드
     ══════════════════════════════════════════════════ */
  const REGION_GUIDE = [
    { key: '스페이사이드', en: 'SPEYSIDE', desc: '스코틀랜드 싱글 몰트의 심장부. 부드러운 과일·꿀·바닐라 캐릭터가 기본이며, 셰리 숙성부터 라이트 스타일까지 폭이 가장 넓다.', tags: ['사과·배', '꿀·바닐라', '셰리 몰트'] },
    { key: '하이랜드', en: 'HIGHLAND', desc: '스코틀랜드에서 면적이 가장 넓은 산지. 부드러운 꿀·시트러스부터 해안의 소금기·스모크, 동부의 묵직한 셰리까지 다양하다.', tags: ['꿀', '시트러스', '해안 스타일'] },
    { key: '아일라', en: 'ISLAY', desc: '피트 스모크의 성지. 타르·해초·요오드·소금기와 달콤한 단맛의 대비가 강렬하며, 비피트 아일라 위스키도 함께 있다.', tags: ['피트 스모크', '해초', '소금기'] },
    { key: '아일랜즈', en: 'ISLANDS', desc: '스카이·오크니·아란·멀 등 스코틀랜드 주변 섬들. 바닷바람과 히더·스모크, 신선한 과일 등 섬마다 개성이 뚜렷하다.', tags: ['바닷바람', '히더', '후추'] },
    { key: '캠벨타운', en: 'CAMPBELTOWN', desc: '한때 세계 위스키의 수도였던 작은 항구. 묵직한 몰트와 오일리한 질감, 은은한 소금기·피트가 특징이며 논칠필터를 고집하는 증류소가 많다.', tags: ['묵직한 몰트', '소금기', '논칠필터'] },
    { key: '로우랜드', en: 'LOWLAND', desc: '가볍고 부드러운 스타일. 풀·꽃·시트러스 향이 산뜻하며 삼중 증류로 더욱 매끄러운 위스키도 있다.', tags: ['풀·꽃', '가벼움', '시트러스'] },
    { key: '미국', en: 'AMERICA', desc: '켄터키 버번과 테네시 위스키. 새 화이트 오크 캐스크에서 오는 바닐라·카라멜·오크 스파이스가 핵심이며, 라이 위스키의 후추·딜 향도 매력적이다.', tags: ['바닐라·카라멜', '오크', '스파이시'] },
    { key: '아일랜드', en: 'IRELAND', desc: '삼중 증류로 부드럽고 크리미한 스타일이 대표적. 싱글 포트 스틸은 맥아+비맥아 보리에서 오는 묵직한 스파이시·과일 풍미가 있다.', tags: ['부드러움', '크리미', '싱글 포트 스틸'] },
    { key: '일본', en: 'JAPAN', desc: '미즈나라 오크의 향긋한 우디함과 정교한 밸런스. 섬나라 특유의 은은한 스모크·해안 풍미와 블렌딩 기술이 뛰어나다.', tags: ['미즈나라', '밸런스', '은은한 스모크'] },
    { key: '대만', en: 'TAIWAN', desc: '아열대의 더운 기후로 숙성이 빨라 짧은 숙성에도 열대과일·꿀의 풍성함이 크다. 카발란이 세계 대회를 휩쓸며 주목받았다.', tags: ['열대과일', '꿀', '풍성함'] },
    { key: '인도', en: 'INDIA', desc: '고온다습한 기후로 3~5년 만에 진한 숙성 느낌이 나온다. 인도산 보리와 피트 보리를 결합한 실험적 스타일이 많다.', tags: ['열대과일', '진한 단맛', '개성파'] },
    { key: '호주', en: 'AUSTRALIA', desc: '호주 레드와인 캐스크 숙성이 독특하다. 딸기·체리 같은 붉은 과일과 부드러운 스파이스가 특징.', tags: ['붉은 과일', '와인 캐스크'] },
    { key: '웨일스', en: 'WALES', desc: '웨일스의 유일한 상업 증류소 펜데린. 싱글 포트 스틸 증류와 마데이라 캐스크 피니시로 독특한 향을 낸다.', tags: ['마데이라', '과일·견과'] }
  ];

  function regionWhiskies(key) {
    if (key === '미국') return WHISKIES.filter(w => w.country === '미국');
    return WHISKIES.filter(w => w.region === key);
  }

  function buildRegionGuide() {
    $('#regionGrid').innerHTML = REGION_GUIDE.map(g => {
      const list = regionWhiskies(g.key);
      if (!list.length) return '';
      const avg = AXES.map(a => Math.round(list.reduce((s, w) => s + w.flavor[a.key], 0) / list.length));
      const bars = AXES.map((a, i) => '<div class="fm-row"><span>' + esc(a.label) + '</span><span class="fm-bar"><i style="width:' + avg[i] + '%"></i></span></div>').join('');
      return '<button type="button" class="region-card" data-region="' + esc(g.key) + '">' +
        '<span class="region-top"><span><span class="region-name">' + esc(g.key) + '</span><br><span class="region-en">' + esc(g.en) + '</span></span><span class="region-count">' + list.length + '종</span></span>' +
        '<span class="region-desc">' + esc(g.desc) + '</span>' +
        '<span class="region-tags">' + g.tags.map(t => '<span class="tag hl">' + esc(t) + '</span>').join('') + '</span>' +
        '<span class="region-bars">' + bars + '</span>' +
      '</button>';
    }).join('');
    $('#regionGrid').addEventListener('click', e => {
      const b = e.target.closest('[data-region]');
      if (!b) return;
      setRegionFilter(b.dataset.region);
    });
  }

  /* ══════════════════════════════════════════════════
     7. 용어 사전
     ══════════════════════════════════════════════════ */
  const GLOSSARY = [
    { term: '싱글 몰트', en: 'Single Malt', cat: '기초', def: '한 증류소에서 물과 맥아만으로 만든 위스키. "싱글"은 한 증류소, "몰트"는 맥아 원료를 뜻하며, 병입 회사는 달라도 된다.' },
    { term: '블렌디드', en: 'Blended Whisky', cat: '기초', def: '몰트 위스키와 그레인 위스키를 블렌딩한 위스키. 부드럽고 균일한 맛을 목표로 하며 조니워커·시바스 리갈 등이 대표적이다.' },
    { term: '블렌디드 몰트', en: 'Blended Malt', cat: '기초', def: '서로 다른 증류소의 싱글 몰트만을 블렌딩한 위스키(그레인 없음). 몽키 숄더, 조니워커 그린 라벨이 대표적이다.' },
    { term: '싱글 포트 스틸', en: 'Single Pot Still', cat: '기초', def: '아일랜드에서 100% 보리 매시빌(맥아+비맥아 보리)을 구리 포트 스틸로 증류한 위스키. 레드브레스트·그린 스팟이 대표적이다.' },
    { term: '싱글 배럴', en: 'Single Barrel', cat: '기초', def: '한 개의 캐스크에서만 병입한 위스키. 배럴마다 맛이 다르며 블랜턴스·잭 다니엘스 싱글 배럴이 유명하다.' },
    { term: '스몰 배치', en: 'Small Batch', cat: '기초', def: '소수의 캐스크를 골라 소량으로 블렌딩·병입한 제품. 소량 생산으로 균형과 개성을 살린다.' },
    { term: '하이볼', en: 'Highball', cat: '기초', def: '위스키에 탄산수(보통 1:3~1:4)와 얼음을 넣어 마시는 방식. 청량하고 가벼워 입문·식사용으로 좋다.' },
    { term: '온더락', en: 'On the Rocks', cat: '기초', def: '큼직한 얼음을 넣어 차갑게 마시는 방식. 온도가 내려가며 단맛과 스파이스가 둥글게 변한다.' },
    { term: 'NAS', en: 'No Age Statement', cat: '등급·표기', def: '숙성연수를 표시하지 않은 위스키. 어리다는 뜻은 아니며, 어린 원액과 오래된 원액을 섞어 목표한 맛을 만드는 경우가 많다.' },
    { term: 'NCF', en: 'Non-Chill Filtered', cat: '등급·표기', def: '병입 전 냉각 여과를 하지 않은 위스키. 지방질과 향 성분이 남아 질감이 풍부하고, 차갑게 하면 뿌옇게 흐려질 수 있다. 보통 46% 이상으로 병입한다.' },
    { term: 'CS', en: 'Cask Strength', cat: '등급·표기', def: '캐스크에서 나온 도수 그대로(보통 50~65%) 물을 추가하지 않고 병입한 위스키. 물 한두 방울을 넣어 희석하면 향이 열린다.' },
    { term: '하이프루프', en: 'High Proof', cat: '등급·표기', def: '일반적인 40%보다 높은 도수(보통 50% 이상)로 병입한 위스키. 와일드 터키 101, 리튼하우스 라이 등이 대표적이다.' },
    { term: 'PPM', en: 'Phenol Parts Per Million', cat: '피트·맛', def: '맥아 100만 개당 페놀 함량으로 피트 강도를 나타내는 수치. 약 1~5 PPM은 은은한 피트, 15~25는 중간, 30~50은 강한 피트, 80 이상은 헤비 피트로 분류한다.' },
    { term: '피트', en: 'Peat', cat: '피트·맛', def: '오래 퇴적된 이탄을 태운 연기로 맥아를 말리는 방식. 스모키·타르·해초·소독약·흙 같은 향의 원천이다.' },
    { term: '퍼스트필', en: 'First-fill', cat: '캐스크', def: '위스키 숙성에 처음 쓰는 캐스크(이전에 버번·셰리 등을 담았던 통 포함). 오크와 전 내용물의 영향이 가장 진하다.' },
    { term: '리필 캐스크', en: 'Refill Cask', cat: '캐스크', def: '이미 위스키 숙성에 여러 번 쓰인 캐스크. 오크 풍미가 부드러워져 증류소 원액(뉴 메이크)의 캐릭터가 잘 드러난다.' },
    { term: '올로로소 셰리', en: 'Oloroso Sherry', cat: '캐스크', def: '스페인 헤레스의 드라이한 셰리. 건넛·말린 과일·오크·스파이스 뉘앙스를 더하며 "셰리 몬스터" 위스키의 주역이다.' },
    { term: 'PX 셰리', en: 'Pedro Ximénez', cat: '캐스크', def: '단맛이 강한 셰리 품종. 건포도·무화과·다크초콜릿 같은 진한 단맛과 묵직한 바디를 더한다.' },
    { term: '버번 배럴', en: 'Bourbon Barrel', cat: '캐스크', def: '미국 버번 숙성에 쓴 새 화이트 오크 통을 재사용한 캐스크. 바닐라·코코넛·토피 같은 달콤한 오크 향을 입힌다.' },
    { term: '셰리 시즌드', en: 'Sherry Seasoned', cat: '캐스크', def: '셰리를 담아 두어 나무에 풍미가 스며든 뒤 비운 캐스크. 스페인에서 셰리 숙성용으로 제작하며 위스키 셰리 캐스크로 널리 쓰인다.' },
    { term: '포트 · 마데이라 피니시', en: 'Port / Madeira Finish', cat: '캐스크', def: '포르투갈 포트 와인이나 마데이라 와인 캐스크에서 마지막 몇 달~몇 년 추가 숙성(피니시)하는 방식. 붉은 과일·견과·단맛을 입힌다.' },
    { term: '뉴 오크 · 버진 오크', en: 'New / Virgin Oak', cat: '캐스크', def: '다른 술을 담지 않은 새 오크 캐스크. 아메리칸 버번 등에서 필수이며 바닐라·오크·스파이스가 강하게 난다.' },
    { term: '미즈나라', en: 'Mizunara', cat: '캐스크', def: '일본 참나무로 만든 캐스크. 침향·비단결 같은 향과 오리엔털 스파이스가 특징이며 재료가 귀해 값이 비싸다.' },
    { term: '포트 스틸', en: 'Pot Still', cat: '제조', def: '구리로 만든 단식 증류기. 스코틀랜드 몰트는 보통 2회(아일랜드는 3회) 증류하며, 구리가 황 화합물을 흡착해 풍미를 다듬는다.' },
    { term: '컬럼 스틸', en: 'Column Still', cat: '제조', def: '연속식 증류탑(패턴트 스틸·코피 스틸 등). 높은 도수의 가볍고 깨끗한 그레인 위스키를 만든다. 싱글 몰트는 전통적으로 포트 스틸만 쓴다.' },
    { term: '몰팅 · 킬닝', en: 'Malting & Kilning', cat: '제조', def: '보리를 물에 불려 싹을 틔우는 몰팅, 열로 말려 발아를 멈추고 효소를 보존하는 킬닝. 피트 연기는 킬닝 때 보리에 스며든다.' },
    { term: '매싱 · 발효', en: 'Mashing & Fermentation', cat: '제조', def: '분쇄한 맥아에 뜨거운 물을 부어 당을 녹인 워트(wort)를 만들고(매싱·당화), 효모를 넣어 48~72시간 발효해 약 8~10%의 워시(wash)를 만든다.' },
    { term: '워시 · 워시 스틸', en: 'Wash & Wash Still', cat: '제조', def: '발효액(워시)과 첫 번째 증류기(워시 스틸). 첫 증류로 약 20~30% 도수의 "로우 와인(low wines)"을 얻는다.' },
    { term: '하트 컷', en: 'Heart Cut', cat: '제조', def: '증류액의 앞부분(머리, foreshots)과 뒷부분(꼬리, feints)을 버리고 중간의 가장 좋은 구간(하트)만 취해 숙성하는 것.' },
    { term: '엔젤스 셰어', en: "Angel's Share", cat: '제조', def: '숙성 중 매년 약 2%씩 자연 증발하는 부피 손실. 기후와 창고 위치, 기간에 따라 달라진다.' },
    { term: '칠필터', en: 'Chill Filtration', cat: '제조', def: '병입 전 0℃ 전후로 냉각해 지방산·에스테르를 걸러내 병이 흐려지지 않게 하는 공정. 향을 다소 깎는다는 평가가 있어 논칠필터 제품이 늘고 있다.' }
  ];
  let glossaryCat = '전체';

  function buildGlossaryTabs() {
    const cats = ['전체', '기초', '제조', '캐스크', '피트·맛', '등급·표기'];
    $('#glossaryTabs').innerHTML = cats.map(c => '<button type="button" class="seg-btn' + (c === glossaryCat ? ' active' : '') + '" data-gcat="' + esc(c) + '" role="tab" aria-selected="' + (c === glossaryCat ? 'true' : 'false') + '">' + esc(c) + '</button>').join('');
  }

  function renderGlossary() {
    const q = ($('#glossarySearch').value || '').trim().toLowerCase();
    const list = GLOSSARY.filter(g => {
      if (glossaryCat !== '전체' && g.cat !== glossaryCat) return false;
      if (!q) return true;
      return (g.term + ' ' + g.en + ' ' + g.def + ' ' + g.cat).toLowerCase().includes(q);
    });
    const hi = (text) => {
      if (!q) return esc(text);
      const idx = text.toLowerCase().indexOf(q);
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
    $('#glossaryTabs').innerHTML = '';
    buildGlossaryTabs();
    $('#glossaryTabs').addEventListener('click', e => {
      const b = e.target.closest('[data-gcat]');
      if (!b) return;
      glossaryCat = b.dataset.gcat;
      buildGlossaryTabs();
      renderGlossary();
    });
    let gt = null;
    $('#glossarySearch').addEventListener('input', () => { clearTimeout(gt); gt = setTimeout(renderGlossary, 90); });
    renderGlossary();
  }

  /* ══════════════════════════════════════════════════
     8. 히어로 · 초기화
     ══════════════════════════════════════════════════ */
  function buildHero() {
    const picks = ['lagavulin-16', 'macallan-12-sherry', 'glenfiddich-12', 'ardbeg-10', 'hibiki-harmony']
      .map(id => BY_ID.get(id)).filter(Boolean);
    $('#heroBottles').innerHTML = picks.map(w => bottleSvg(w, { cls: 'hero-bottle' })).join('');
    $('#statCount').textContent = String(WHISKIES.length);
    const photoCount = WHISKIES.filter(w => w.image).length;
    $('#statPhotos').textContent = String(photoCount);
    $('#statDistilleries').textContent = String(new Set(WHISKIES.map(shortDist)).size);
    $('#statRegions').textContent = String(new Set(WHISKIES.map(w => w.region)).size);
  }

  function init() {
    buildHero();
    buildFilterOptions();
    bindExplore();
    renderGrid();
    buildSliders();
    bindFinder();
    renderFinder();
    buildProcess();
    bindProcess();
    buildRegionGuide();
    bindGlossary();
    bindModal();

    $('#navCompareBtn').addEventListener('click', () => { if (compareIds.length) openCompareModal(); else toast('비교함이 비어 있어요. 카드의 "비교 담기"를 눌러 보세요.'); });
    $('#compareBar').addEventListener('click', e => {
      const rm = e.target.closest('[data-remove]');
      if (rm) { compareIds = compareIds.filter(x => x !== rm.dataset.remove); updateCompareUI(); }
    });
    $('#openCompareBtn').addEventListener('click', () => {
      if (compareIds.length < 2) { toast('비교하려면 2병 이상 담아 주세요. (' + compareIds.length + '/' + MAX_COMPARE + ')'); return; }
      openCompareModal();
    });
    $('#clearCompareBtn').addEventListener('click', () => { compareIds = []; updateCompareUI(); toast('비교함을 비웠습니다.'); });
    updateCompareUI();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
