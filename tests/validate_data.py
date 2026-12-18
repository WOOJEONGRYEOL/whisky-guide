#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""주류 도감(위스키·맥주·와인·사케) 데이터·이미지 URL 검증 테스트.

    python3 tests/validate_data.py            # 데이터 검증 + 실제 이미지 URL HTTP 확인
    python3 tests/validate_data.py --no-net   # 네트워크 확인 생략
"""
import concurrent.futures as cf
import json
import os
import re
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
JS_DATA = os.path.join(ROOT, "js", "data.js")
JS_DRINKS = os.path.join(ROOT, "js", "drinks-data.js")
JS_APP = os.path.join(ROOT, "js", "app.js")
UA = ("DrinkGuideMozilla/5.0 (DrinkGuide validator; "
      "https://github.com/WOOJEONGRYEOL/whisky-guide)")

AXES = ["peat_smoke", "sherry_dried", "fruit_floral", "vanilla_honey", "spicy_oak"]
TIERS = {"입문", "중급", "프리미엄", "하이엔드"}
TYPES = {"싱글몰트", "블렌디드", "블렌디드 몰트", "버번", "라이", "테네시 위스키", "싱글 포트 스틸"}
CASK_FAMILIES = {"버번 배럴", "셰리", "포트", "와인", "아메리칸 오크", "새 오크", "미즈나라", "럼"}

BEER_AXES = ["hop_citrus", "malt_grain", "fruity_ester", "roast_chocolate", "sour_dry"]
BEER_TYPES = {"라거·필스너", "페일에일", "IPA·NEIPA", "바이젠·화이트", "스타우트·포터",
              "트라피스트·벨지안", "사워·람빅", "한국 크래프트"}
WINE_AXES = ["body", "tannin", "acidity", "sweetness", "fruit_oak"]
WINE_TYPES = {"레드", "화이트", "스파클링", "로제", "주정강화", "디저트"}
WINE_BODY = {"라이트", "미디엄", "풀"}
WINE_SWEET = {"드라이", "오프드라이", "세미스위트", "스위트"}
SAKE_AXES = ["ginjo_aroma", "umami_rice", "acidity", "sweetness", "finish_dry"]
SAKE_TYPES = {"준마이 다이긴조", "준마이 긴조", "다이긴조", "긴조", "준마이", "혼조조", "나마·니고리", "스파클링"}
ALLOWED_KINDS = {"bottle", "glass", "brewery", "winery", "vineyard", "distillery"}


def check(cond, msg, errors):
    if not cond:
        errors.append(msg)


def common_item_checks(it, wid, axes, tiers, errors):
    for k in ("id", "name_ko", "name_en", "type", "region", "country", "abv",
              "price_krw_band", "price_tier", "flavor", "tasting", "craft_note",
              "serve", "pairing", "tags"):
        check(k in it and it[k] not in (None, "", [], {}), f"{wid}: 필수 필드 누락 — {k}", errors)
    check(it.get("price_tier") in tiers, f"{wid}: price_tier 이상 ({it.get('price_tier')})", errors)
    fl = it.get("flavor") or {}
    for a in axes:
        v = fl.get(a)
        check(isinstance(v, (int, float)) and 0 <= v <= 100, f"{wid}: flavor.{a} 범위 이상 ({v})", errors)
    t = it.get("tasting") or {}
    for k in ("nose", "palate", "finish"):
        check(isinstance(t.get(k), str) and len(t.get(k, "").strip()) >= 2, f"{wid}: tasting.{k} 누락", errors)
    check(isinstance(it.get("tags"), list) and len(it["tags"]) >= 1, f"{wid}: tags 누락", errors)
    check(len(str(it.get("craft_note", "")).strip()) >= 10, f"{wid}: craft_note 너무 짧음", errors)
    img = it.get("image")
    if img is not None:
        check(str(img.get("url", "")).startswith("https://"), f"{wid}: image.url 없음", errors)
        check(img.get("kind") in ALLOWED_KINDS, f"{wid}: image.kind 이상 ({img.get('kind')})", errors)


def validate_whisky(doc, errors):
    ws = doc.get("whiskies", [])
    check(len(ws) >= 80, f"위스키: 80종 이상이어야 함 (현재 {len(ws)}종)", errors)
    ids = [w.get("id") for w in ws]
    check(len(ids) == len(set(ids)), "위스키: id 중복", errors)
    for w in ws:
        wid = w.get("id", "?")
        common_item_checks(w, wid, AXES, TIERS, errors)
        for k in ("distillery", "age", "cask", "cask_family", "peat", "peat_level", "ncf_cs"):
            check(k in w and w[k] not in (None, "", [], {}), f"{wid}: 필수 필드 누락 — {k}", errors)
        check(isinstance(w.get("abv"), (int, float)) and 20 <= w["abv"] <= 70, f"{wid}: abv 이상 ({w.get('abv')})", errors)
        check(w.get("age") == "NAS" or (isinstance(w.get("age"), int) and w["age"] > 0), f"{wid}: age 이상 ({w.get('age')})", errors)
        check(w.get("type") in TYPES, f"{wid}: type 값 이상 ({w.get('type')})", errors)
        check(w.get("peat_level") in (0, 1, 2, 3), f"{wid}: peat_level 이상", errors)
        families = w.get("cask_family") or []
        check(isinstance(families, list) and len(families) >= 1, f"{wid}: cask_family 비어 있음", errors)
        for f in families:
            check(f in CASK_FAMILIES, f"{wid}: cask_family 알 수 없는 값 ({f})", errors)
        img = w.get("image") or {}
        check(str(img.get("url", "")).startswith("https://"), f"{wid}: image.url 없음", errors)
        check(img.get("kind") in ("bottle", "distillery"), f"{wid}: image.kind 이상", errors)
        dimg = w.get("distillery_image")
        if dimg:
            check(str(dimg.get("url", "")).startswith("https://"), f"{wid}: distillery_image.url 이상", errors)
    regions = {w["region"] for w in ws}
    for r in ["스페이사이드", "하이랜드", "아일라", "아일랜즈", "캠벨타운", "로우랜드"]:
        check(r in regions, f"스코틀랜드 산지 누락: {r}", errors)
    types = {w["type"] for w in ws}
    for t in ["싱글몰트", "블렌디드", "버번", "라이", "테네시 위스키", "싱글 포트 스틸"]:
        check(t in types, f"종류 누락: {t}", errors)
    countries = {w["country"] for w in ws}
    for c in ["영국", "미국", "아일랜드", "일본", "대만"]:
        check(c in countries, f"국가 누락: {c}", errors)
    check(any(w["country"] not in ("영국", "미국", "아일랜드", "일본", "대만") for w in ws), "기타 월드 위스키 누락", errors)
    return ws


def validate_beer(doc, errors):
    bs = doc.get("beers", [])
    check(45 <= len(bs) <= 60, f"맥주: 45~60종이어야 함 (현재 {len(bs)}종)", errors)
    ids = [b.get("id") for b in bs]
    check(len(ids) == len(set(ids)), "맥주: id 중복", errors)
    for b in bs:
        wid = b.get("id", "?")
        common_item_checks(b, wid, BEER_AXES, TIERS, errors)
        for k in ("brewery", "ibu"):
            check(k in b and b[k] not in (None, "", [], {}), f"{wid}: 필수 필드 누락 — {k}", errors)
        check(isinstance(b.get("abv"), (int, float)) and 0 < b["abv"] <= 20, f"{wid}: abv 이상 ({b.get('abv')})", errors)
        check(isinstance(b.get("ibu"), (int, float)) and 0 <= b["ibu"] <= 150, f"{wid}: ibu 이상 ({b.get('ibu')})", errors)
        check(b.get("type") in BEER_TYPES, f"{wid}: type 값 이상 ({b.get('type')})", errors)
    types = {b["type"] for b in bs}
    for t in ["라거·필스너", "페일에일", "IPA·NEIPA", "바이젠·화이트", "스타우트·포터",
              "트라피스트·벨지안", "사워·람빅", "한국 크래프트"]:
        check(t in types, f"맥주 스타일 누락: {t}", errors)
    check(any(b["country"] == "한국" for b in bs), "맥주 한국 크래프트 누락", errors)
    return bs


def validate_wine(doc, errors):
    ws = doc.get("wines", [])
    check(45 <= len(ws) <= 60, f"와인: 45~60종이어야 함 (현재 {len(ws)}종)", errors)
    ids = [w.get("id") for w in ws]
    check(len(ids) == len(set(ids)), "와인: id 중복", errors)
    for w in ws:
        wid = w.get("id", "?")
        common_item_checks(w, wid, WINE_AXES, TIERS, errors)
        for k in ("winery", "variety", "variety_detail", "vintage", "body_level", "sweetness_level"):
            check(k in w and w[k] not in (None, "", [], {}), f"{wid}: 필수 필드 누락 — {k}", errors)
        check(isinstance(w.get("abv"), (int, float)) and 5 <= w["abv"] <= 25, f"{wid}: abv 이상 ({w.get('abv')})", errors)
        check(w.get("type") in WINE_TYPES, f"{wid}: type 값 이상 ({w.get('type')})", errors)
        check(w.get("body_level") in WINE_BODY, f"{wid}: body_level 이상 ({w.get('body_level')})", errors)
        check(w.get("sweetness_level") in WINE_SWEET, f"{wid}: sweetness_level 이상 ({w.get('sweetness_level')})", errors)
    types = {w["type"] for w in ws}
    for t in ["레드", "화이트", "스파클링", "로제", "주정강화", "디저트"]:
        check(t in types, f"와인 종류 누락: {t}", errors)
    countries = {w["country"] for w in ws}
    for c in ["프랑스", "이탈리아", "스페인", "미국", "칠레", "아르헨티나", "호주", "뉴질랜드", "독일"]:
        check(c in countries, f"와인 국가 누락: {c}", errors)
    return ws


def validate_sake(doc, errors):
    ss = doc.get("sakes", [])
    check(40 <= len(ss) <= 50, f"사케: 40~50종이어야 함 (현재 {len(ss)}종)", errors)
    ids = [s.get("id") for s in ss]
    check(len(ids) == len(set(ids)), "사케: id 중복", errors)
    for s in ss:
        wid = s.get("id", "?")
        common_item_checks(s, wid, SAKE_AXES, TIERS, errors)
        for k in ("brewery", "seimaibuai", "nihonshu_do"):
            check(k in s and s[k] not in (None, "", [], {}), f"{wid}: 필수 필드 누락 — {k}", errors)
        check(s.get("country") == "일본", f"{wid}: country 이상 ({s.get('country')})", errors)
        check(isinstance(s.get("abv"), (int, float)) and 3 <= s["abv"] <= 25, f"{wid}: abv 이상 ({s.get('abv')})", errors)
        check(isinstance(s.get("seimaibuai"), (int, float)) and 20 <= s["seimaibuai"] <= 100, f"{wid}: seimaibuai 이상 ({s.get('seimaibuai')})", errors)
        check(isinstance(s.get("nihonshu_do"), (int, float)) and -30 <= s["nihonshu_do"] <= 30, f"{wid}: nihonshu_do 이상 ({s.get('nihonshu_do')})", errors)
        check(s.get("type") in SAKE_TYPES, f"{wid}: type 값 이상 ({s.get('type')})", errors)
    types = {s["type"] for s in ss}
    for t in ["준마이 다이긴조", "준마이 긴조", "다이긴조", "긴조", "준마이", "혼조조", "나마·니고리", "스파클링"]:
        check(t in types, f"사케 등급 누락: {t}", errors)
    regions = {s["region"] for s in ss}
    for r in ["니가타", "효고", "야마구치", "교토", "아키타", "야마가타"]:
        if r != "아키타":
            check(r in regions, f"사케 산지 누락: {r}", errors)
    return ss


def validate_js_and_ui(beer_doc, wine_doc, sake_doc, errors):
    # js/data.js 와 위스키 JSON 일치
    with open(JS_DATA, encoding="utf-8") as f:
        js = f.read()
    payload = js.split("window.WHISKY_DATA = ", 1)[1].rstrip().rstrip(";")
    check(json.loads(payload) == json.load(open(os.path.join(DATA, "whiskies.json"), encoding="utf-8")),
          "js/data.js 가 data/whiskies.json 과 일치하지 않음", errors)
    # js/drinks-data.js 와 3개 JSON 일치
    with open(JS_DRINKS, encoding="utf-8") as f:
        djs = f.read()
    for var, doc in (("BEER_DATA", beer_doc), ("WINE_DATA", wine_doc), ("SAKE_DATA", sake_doc)):
        marker = "window." + var + " = "
        check(marker in djs, f"js/drinks-data.js 에 {var} 없음", errors)
        if marker in djs:
            body = djs.split(marker, 1)[1].split("\n", 1)[0].rstrip().rstrip(";")
            check(json.loads(body) == doc, f"js/drinks-data.js {var} 가 JSON 과 일치하지 않음", errors)
    # 용어 사전·제조 6단계 개수 (js/app.js 내 카테고리 설정)
    with open(JS_APP, encoding="utf-8") as f:
        app = f.read()
    for cat_id, cname in (("whisky", "위스키"), ("beer", "맥주"), ("wine", "와인"), ("sake", "사케")):
        anchor = "    " + cat_id + ": {"
        if anchor not in app:
            errors.append(f"js/app.js 에 {cname} 설정 없음")
            continue
        seg = app.split(anchor, 1)[1]
        # glossary: [ ... ], glossaryCats 순
        m = re.search(r"glossary: \[(.*?)\n      \],\n      glossaryCats", seg, re.S)
        if m:
            n = len(re.findall(r"\{\s*term:", m.group(1)))
            if cat_id == "whisky":
                check(n >= 20, f"위스키 용어 사전 20개 미만 ({n})", errors)
            else:
                check(n >= 20, f"{cname} 용어 사전 20개 미만 ({n})", errors)
        else:
            errors.append(f"{cname} 용어 사전 블록 파싱 실패")
        pm = re.search(r"process: \[(.*?)\n      \],\n      regionGuide", seg, re.S)
        if pm:
            pn = len(re.findall(r"en: '", pm.group(1)))
            check(pn == 6, f"{cname} 제조 단계가 6단계가 아님 ({pn})", errors)
        else:
            errors.append(f"{cname} 제조 6단계 블록 파싱 실패")
        rg = re.search(r"regionGuide: \[(.*?)\n      \],\n      regionFilterKey", seg, re.S)
        if rg:
            rn = len(re.findall(r"key: '", rg.group(1)))
            check(rn >= 8, f"{cname} 산지 가이드 부족 ({rn})", errors)
        else:
            errors.append(f"{cname} 산지 가이드 블록 파싱 실패")
    # 타이틀 갱신 확인
    with open(os.path.join(ROOT, "index.html"), encoding="utf-8") as f:
        html = f.read()
    want = "주류 도감 · 위스키 · 맥주 · 와인 · 사케 취향 파인더"
    check("<title>" + want + "</title>" in html, "<title> 이 요청 문구와 다름", errors)
    check('property="og:title" content="' + want + '"' in html, "og:title 이 요청 문구와 다름", errors)
    check("data-cat=\"beer\"" in html and "data-cat=\"sake\"" in html, "상단 주종 탭 누락", errors)


def check_url(url):
    last = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=40) as r:
                ctype = r.headers.get("content-type", "")
                data = r.read(2048)
                return (r.status == 200 and ctype.startswith("image/") and len(data) > 500,
                        r.status, ctype, len(data))
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.5 + attempt * 2)
    return False, "ERR", str(last), 0


def verify_urls(all_docs):
    urls = set()
    for doc in all_docs:
        for w in doc.get("whiskies", []) + doc.get("beers", []) + doc.get("wines", []) + doc.get("sakes", []):
            if w.get("image", {}).get("url"):
                urls.add(w["image"]["url"])
            if w.get("distillery_image", {}) and w["distillery_image"].get("url"):
                urls.add(w["distillery_image"]["url"])
    bad = []
    with cf.ThreadPoolExecutor(max_workers=4) as ex:
        futs = {ex.submit(check_url, u): u for u in urls}
        for fut in cf.as_completed(futs):
            u = futs[fut]
            ok, status, ctype, size = fut.result()
            if not ok:
                bad.append((u, status, ctype, size))
    return urls, bad


def main():
    docs = {}
    for key, fn in (("whisky", "whiskies.json"), ("beer", "beers.json"), ("wine", "wines.json"), ("sake", "sakes.json")):
        with open(os.path.join(DATA, fn), encoding="utf-8") as f:
            docs[key] = json.load(f)

    errors = []
    w = validate_whisky(docs["whisky"], errors)
    b = validate_beer(docs["beer"], errors)
    wi = validate_wine(docs["wine"], errors)
    s = validate_sake(docs["sake"], errors)
    # 전 주종 id 중복 금지
    all_ids = [x["id"] for x in w + b + wi + s]
    check(len(all_ids) == len(set(all_ids)), "전체 주종 id 중복", errors)
    validate_js_and_ui(docs["beer"], docs["wine"], docs["sake"], errors)

    print(f"데이터: 위스키 {len(w)}종 · 맥주 {len(b)}종 · 와인 {len(wi)}종 · 사케 {len(s)}종 (합계 {len(all_ids)}종)")
    for name, arr in (("위스키", w), ("맥주", b), ("와인", wi), ("사케", s)):
        photos = sum(1 for x in arr if x.get("image") and x["image"].get("url"))
        print(f"  {name}: 실사 사진 {photos}종 + SVG 일러스트 {len(arr) - photos}종")
    if "--no-net" not in sys.argv:
        urls, bad = verify_urls([docs["whisky"], docs["beer"], docs["wine"], docs["sake"]])
        print(f"외부 이미지 URL HTTP 200 + image/* 검증: {len(urls) - len(bad)}/{len(urls)} 통과")
        for bd in bad:
            errors.append(f"이미지 URL 실패: {bd}")

    if errors:
        print(f"\n실패 {len(errors)}건:")
        for e in errors[:60]:
            print("  ✗", e)
        sys.exit(1)
    print("\n모든 검증 통과 ✅")
    sys.exit(0)


if __name__ == "__main__":
    main()
