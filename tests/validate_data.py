#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""위스키 도감 데이터·이미지 URL 검증 테스트.

    python3 tests/validate_data.py            # 데이터 검증 + 실제 이미지 URL HTTP 확인
    python3 tests/validate_data.py --no-net   # 네트워크 확인 생략
"""
import concurrent.futures as cf
import json
import os
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSON_PATH = os.path.join(ROOT, "data", "whiskies.json")
JS_PATH = os.path.join(ROOT, "js", "data.js")
UA = ("WhiskyGuideMozilla/5.0 (WhiskyGuide validator; "
      "https://github.com/WOOJEONGRYEOL/whisky-guide)")

AXES = ["peat_smoke", "sherry_dried", "fruit_floral", "vanilla_honey", "spicy_oak"]
TIERS = {"입문", "중급", "프리미엄", "하이엔드"}
TYPES = {"싱글몰트", "블렌디드", "블렌디드 몰트", "버번", "라이", "테네시 위스키", "싱글 포트 스틸"}
CASK_FAMILIES = {"버번 배럴", "셰리", "포트", "와인", "아메리칸 오크", "새 오크", "미즈나라", "럼"}


def check(cond, msg, errors):
    if not cond:
        errors.append(msg)


def validate_data(doc):
    errors = []
    ws = doc.get("whiskies", [])
    check(len(ws) >= 80, f"80종 이상이어야 함 (현재 {len(ws)}종)", errors)
    ids = [w.get("id") for w in ws]
    check(len(ids) == len(set(ids)), "id 중복", errors)

    required = ["id", "name_ko", "name_en", "distillery", "type", "region", "country", "abv", "age",
                "cask", "cask_family", "peat", "peat_level", "ncf_cs", "price_krw_band", "price_tier",
                "flavor", "tasting", "craft_note", "serve", "pairing", "tags", "image"]
    for w in ws:
        wid = w.get("id", "?")
        for k in required:
            check(k in w and w[k] not in (None, "", [], {}), f"{wid}: 필수 필드 누락 — {k}", errors)
        check(isinstance(w.get("abv"), (int, float)) and 20 <= w["abv"] <= 70, f"{wid}: abv 이상 ({w.get('abv')})", errors)
        check(w.get("age") == "NAS" or (isinstance(w.get("age"), int) and w["age"] > 0), f"{wid}: age 이상 ({w.get('age')})", errors)
        check(w.get("type") in TYPES, f"{wid}: type 값 이상 ({w.get('type')})", errors)
        check(w.get("price_tier") in TIERS, f"{wid}: price_tier 이상 ({w.get('price_tier')})", errors)
        check(w.get("peat_level") in (0, 1, 2, 3), f"{wid}: peat_level 이상", errors)
        families = w.get("cask_family") or []
        check(isinstance(families, list) and len(families) >= 1, f"{wid}: cask_family 비어 있음", errors)
        for f in families:
            check(f in CASK_FAMILIES, f"{wid}: cask_family 알 수 없는 값 ({f})", errors)
        fl = w.get("flavor") or {}
        for a in AXES:
            v = fl.get(a)
            check(isinstance(v, (int, float)) and 0 <= v <= 100, f"{wid}: flavor.{a} 범위 이상 ({v})", errors)
        t = w.get("tasting") or {}
        for k in ("nose", "palate", "finish"):
            check(isinstance(t.get(k), str) and len(t.get(k, "").strip()) >= 2, f"{wid}: tasting.{k} 누락", errors)
        check(isinstance(w.get("tags"), list) and len(w["tags"]) >= 1, f"{wid}: tags 누락", errors)
        check(len(str(w.get("craft_note", "")).strip()) >= 10, f"{wid}: craft_note 너무 짧음", errors)
        img = w.get("image") or {}
        check(str(img.get("url", "")).startswith("https://"), f"{wid}: image.url 없음", errors)
        check(img.get("kind") in ("bottle", "distillery"), f"{wid}: image.kind 이상", errors)
        dimg = w.get("distillery_image")
        if dimg:
            check(str(dimg.get("url", "")).startswith("https://"), f"{wid}: distillery_image.url 이상", errors)

    # 카테고리 균형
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

    # js/data.js 와 JSON 일치
    with open(JS_PATH, encoding="utf-8") as f:
        js = f.read()
    payload = js.split("window.WHISKY_DATA = ", 1)[1].rstrip().rstrip(";")
    check(json.loads(payload) == doc, "js/data.js 가 data/whiskies.json 과 일치하지 않음", errors)
    return errors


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


def verify_urls(doc):
    urls = set()
    for w in doc["whiskies"]:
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
    with open(JSON_PATH, encoding="utf-8") as f:
        doc = json.load(f)
    errors = validate_data(doc)
    ws = doc["whiskies"]
    print(f"데이터: {len(ws)}종 · 고유 id {len({w['id'] for w in ws})}개")
    kinds = {}
    for w in ws:
        k = w["image"]["kind"]
        kinds[k] = kinds.get(k, 0) + 1
    print(f"대표 사진: 병 실사 {kinds.get('bottle', 0)}종 · 증류소 사진 {kinds.get('distillery', 0)}종 + SVG 일러스트")
    print(f"증류소 사진 함께 수록: {sum(1 for w in ws if w.get('distillery_image'))}종")
    if "--no-net" not in sys.argv:
        urls, bad = verify_urls(doc)
        print(f"외부 이미지 URL HTTP 200 + image/* 검증: {len(urls) - len(bad)}/{len(urls)} 통과")
        for b in bad:
            errors.append(f"이미지 URL 실패: {b}")

    if errors:
        print(f"\n실패 {len(errors)}건:")
        for e in errors[:60]:
            print("  ✗", e)
        sys.exit(1)
    print("\n모든 검증 통과 ✅")
    sys.exit(0)


if __name__ == "__main__":
    main()
