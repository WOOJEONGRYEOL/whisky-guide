# -*- coding: utf-8 -*-
"""Wikimedia Commons 후보 사진 수집기.

사용:  python3 tools/fetch_candidates.py [start] [end]
결과:  tools/cache/candidates.json  (항목별 후보 파일 목록 + 메타데이터)
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog import catalog  # noqa: E402

UA = ("WhiskyGuideBuilder/1.0 (https://github.com/WOOJEONGRYEOL; "
      "contact: woojeonglyeol1@users.noreply.github.com)")
API = "https://commons.wikimedia.org/w/api.php"
CACHE_DIR = os.path.join(ROOT, "tools", "cache")
OUT = os.path.join(CACHE_DIR, "candidates.json")


def api(params):
    params = dict(params, format="json")
    url = API + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    last = None
    for i in range(5):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.5 + i * 2)
    raise RuntimeError("commons api failed: %s" % last)


def strip_utm(u):
    return u.split("?")[0] if u else u


def clean(v):
    import re
    return re.sub(r"<[^>]+>", "", v or "").replace("\n", " ").strip()


def search(q, limit=8):
    d = api({"action": "query", "generator": "search", "gsrnamespace": 6, "gsrsearch": q,
             "gsrlimit": limit, "prop": "imageinfo",
             "iiprop": "url|mime|size|extmetadata", "iiurlwidth": 480})
    pages = d.get("query", {}).get("pages", {})
    out = []
    for p in sorted(pages.values(), key=lambda x: x.get("index", 99)):
        ii = (p.get("imageinfo") or [{}])[0]
        mime = ii.get("mime", "")
        if not mime.startswith("image/"):
            continue
        if mime not in ("image/jpeg", "image/png", "image/webp"):
            continue
        em = ii.get("extmetadata", {})
        out.append({
            "title": p["title"],
            "mime": mime,
            "width": ii.get("width"),
            "height": ii.get("height"),
            "thumb": strip_utm(ii.get("thumburl")),
            "url": strip_utm(ii.get("url")),
            "page": ii.get("descriptionurl"),
            "artist": clean(em.get("Artist", {}).get("value", ""))[:80],
            "license": clean(em.get("LicenseShortName", {}).get("value", ""))[:40],
        })
    return out


def load():
    if os.path.exists(OUT):
        with open(OUT, encoding="utf-8") as f:
            return json.load(f)
    return {"items": {}, "distilleries": {}}


def save(data):
    os.makedirs(CACHE_DIR, exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)


def main():
    items = catalog()
    start = int(sys.argv[1]) if len(sys.argv) > 1 else 0
    end = int(sys.argv[2]) if len(sys.argv) > 2 else len(items)
    data = load()
    for idx, w in enumerate(items[start:end], start=start):
        if w["id"] in data["items"]:
            continue
        queries = []
        for q in [w["img"], w["img"] + " whisky", w["img"].split(" ")[0] + " whisky"]:
            if q not in queries:
                queries.append(q)
        found = {}
        for q in queries:
            try:
                for c in search(q):
                    found.setdefault(c["title"], c)
            except Exception as e:  # noqa: BLE001
                print("  !", w["id"], q, e)
            time.sleep(0.12)
        data["items"][w["id"]] = {"queries": queries, "candidates": list(found.values())}
        print(f"[{idx+1}/{len(items)}] {w['id']}: {len(found)} candidates")
        if idx % 10 == 0:
            save(data)
    # 증류소 사진 (고유 dq)
    seen = set()
    for w in items:
        dq = w.get("dq")
        if not dq or dq in seen:
            continue
        if dq in data.get("distilleries", {}):
            seen.add(dq)
            continue
        seen.add(dq)
        found = {}
        for q in [dq, dq + " distillery", dq.split("(")[0].strip()]:
            try:
                for c in search(q, limit=8):
                    found.setdefault(c["title"], c)
            except Exception as e:  # noqa: BLE001
                print("  ! dq", dq, e)
            time.sleep(0.12)
        data.setdefault("distilleries", {})[dq] = {"queries": [dq], "candidates": list(found.values())}
        print("  [D]", dq, len(found))
    save(data)
    print("saved", OUT, "items", len(data["items"]), "distilleries", len(data.get("distilleries", {})))


if __name__ == "__main__":
    main()
