# -*- coding: utf-8 -*-
"""맥주·와인·사케 항목별 Wikimedia Commons 이미지 후보 수집.

사용: python3 tools/fetch_drink_candidates.py [kind ...]
결과: tools/cache/drink_candidates.json, tools/cache/drink_review.txt
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_drinks import load  # noqa: E402

UA = ("DrinkGuideBuilder/1.0 (https://github.com/WOOJEONGRYEOL; "
      "contact: woojeongryeol1@users.noreply.github.com)")
API = "https://commons.wikimedia.org/w/api.php"
CACHE_DIR = os.path.join(ROOT, "tools", "cache")
OUT = os.path.join(CACHE_DIR, "drink_candidates.json")
REVIEW = os.path.join(CACHE_DIR, "drink_review.txt")


def api(params):
    params = dict(params, format="json", maxlag=5)
    url = API + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    last = None
    import random
    for i in range(14):
        try:
            with urllib.request.urlopen(req, timeout=35) as r:
                d = json.load(r)
            if d.get("error"):
                code = d["error"].get("code", "")
                last = RuntimeError("api error: %s" % code)
                if code == "cirrussearch-too-busy-error":
                    time.sleep(1.0 + random.random() * 1.5)
                    continue
                time.sleep(2 + i)
                continue
            return d
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.5 + random.random() * 1.5)
    raise RuntimeError("commons api failed: %s" % last)


def strip_utm(u):
    return u.split("?")[0] if u else u


def clean(v):
    import re
    return re.sub(r"<[^>]+>", "", v or "").replace("\n", " ").strip()


def search(q, limit=8):
    d = api({"action": "query", "generator": "search", "gsrnamespace": 6,
             "gsrsearch": q + " filetype:bitmap", "gsrlimit": limit,
             "prop": "imageinfo", "iiprop": "url|mime|size|extmetadata", "iiurlwidth": 480})
    pages = d.get("query", {}).get("pages", {})
    out = []
    for p in sorted(pages.values(), key=lambda x: x.get("index", 99)):
        ii = (p.get("imageinfo") or [{}])[0]
        mime = ii.get("mime", "")
        if not mime.startswith("image/") or mime not in ("image/jpeg", "image/png", "image/webp"):
            continue
        if (ii.get("width") or 0) < 400:
            continue
        em = ii.get("extmetadata", {})
        out.append({
            "title": p["title"].replace("File:", ""),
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


def main():
    kinds = sys.argv[1:] or ["beer", "wine", "sake"]
    data = {}
    if os.path.exists(OUT):
        with open(OUT, encoding="utf-8") as f:
            data = json.load(f)
    for kind in kinds:
        if kind not in data:
            data[kind] = {}
    total = sum(len(load(k)) for k in kinds)
    done = 0
    for kind in kinds:
        for it in load(kind):
            done += 1
            if it["id"] in data[kind]:
                continue
            queries = [it["img"]]
            en = it.get("en", "")
            if en and en not in queries:
                queries.append(en)
            short = " ".join(en.split()[:2])
            if short and short not in queries:
                queries.append(short)
            found = {}
            for q in queries:
                try:
                    res = search(q)
                except Exception as e:  # noqa: BLE001
                    print("  !", it["id"], q, e)
                    res = []
                for c in res:
                    found.setdefault(c["title"], c)
                if len(found) >= 2:
                    break
                time.sleep(0.3)
            cands = list(found.values())
            data[kind][it["id"]] = cands
            print(f"[{done}/{total}] {kind}:{it['id']} -> {len(cands)} cands :: {queries}")
            if done % 5 == 0:
                with open(OUT, "w", encoding="utf-8") as f:
                    json.dump(data, f, ensure_ascii=False, indent=1)
            time.sleep(0.3)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)

    lines = []
    for kind in ["beer", "wine", "sake"]:
        if kind not in data:
            continue
        lines.append(f"\n######## {kind.upper()} ########")
        items = {it["id"]: it for it in load(kind)}
        for iid, cands in data[kind].items():
            it = items.get(iid, {})
            lines.append(f"\n[{iid}] {it.get('ko','')} / {it.get('en','')} / q={it.get('img','')}")
            for i, c in enumerate(cands[:6]):
                lines.append(f"   {i}. {c['title']} ({c['width']}x{c['height']})")
    with open(REVIEW, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print("wrote", OUT, "and", REVIEW)


if __name__ == "__main__":
    main()
