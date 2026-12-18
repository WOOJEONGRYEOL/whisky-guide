# -*- coding: utf-8 -*-
"""맥주·와인·사케 카탈로그 + 검증된 Wikimedia Commons 사진을 합쳐
data/beers.json · data/wines.json · data/sakes.json 과 js/drinks-data.js 를 만든다.

사진 URL 은 실제 HTTP GET 으로 200 + image/* 응답을 확인한 것만 저장한다.
사진이 없거나 검증에 실패한 항목은 image=null → 프런트엔드 주종별 SVG 일러스트로 보완.
"""
import concurrent.futures as cf
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_drinks import load  # noqa: E402
from image_map_drinks import BEER, WINE, SAKE  # noqa: E402

UA = ("DrinkGuideBuilder/1.0 (https://github.com/WOOJEONGRYEOL; "
      "contact: woojeongryeol1@users.noreply.github.com)")
API = "https://commons.wikimedia.org/w/api.php"


def clean(v):
    return re.sub(r"<[^>]+>", "", v or "").replace("\n", " ").strip()


def api(params):
    params = dict(params, format="json", maxlag=5)
    url = API + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    last = None
    for i in range(10):
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                d = json.load(r)
            if d.get("error"):
                last = RuntimeError(str(d["error"]))
                time.sleep(2 + i * 2)
                continue
            return d
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(2 + i * 2)
    raise RuntimeError("commons api failed: %s" % last)


def commons_info(titles):
    out = {}
    titles = sorted(set(titles))
    full = ["File:" + t for t in titles]
    for i in range(0, len(full), 40):
        chunk = full[i:i + 40]
        d = api({"action": "query", "titles": "|".join(chunk), "prop": "imageinfo",
                 "iiprop": "url|mime|size|extmetadata", "iiurlwidth": 480})
        norm = {n["to"]: n["from"] for n in d.get("query", {}).get("normalized", [])}
        for pg in d.get("query", {}).get("pages", {}).values():
            t = pg.get("title", "")
            ii = (pg.get("imageinfo") or [{}])[0]
            if not ii:
                continue
            em = ii.get("extmetadata", {})
            rec = {
                "title": t.replace("File:", ""),
                "mime": ii.get("mime"),
                "width": ii.get("width"),
                "height": ii.get("height"),
                "url": (ii.get("thumburl") or ii.get("url") or "").split("?")[0],
                "original_url": (ii.get("url") or "").split("?")[0],
                "page": ii.get("descriptionurl"),
                "artist": clean(em.get("Artist", {}).get("value", ""))[:80],
                "license": clean(em.get("LicenseShortName", {}).get("value", ""))[:40],
            }
            key = t.replace("File:", "")
            out[key] = rec
            if key in norm:
                out[norm[key].replace("File:", "")] = rec
        time.sleep(0.4)
    return out


def fetch_ok(url):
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
            time.sleep(1.2 + attempt * 1.5)
    return False, "ERR", str(last), 0


def build(kind):
    items = load(kind)
    mapping = {"beer": BEER, "wine": WINE, "sake": SAKE}[kind]
    titles = [t for t, _k in mapping.values()]
    info = commons_info(titles)
    missing = [t for t in set(titles) if t not in info]
    if missing:
        print("  !! not found on Commons:", missing)

    records = []
    for it in items:
        entry = mapping.get(it["id"])
        image = None
        if entry:
            title, ikind = entry
            m = info.get(title)
            if m:
                image = {
                    "title": m["title"], "kind": ikind, "url": m["url"],
                    "original_url": m["original_url"], "page": m["page"],
                    "artist": m["artist"] or "Wikimedia Commons", "license": m["license"],
                    "width": m["width"], "height": m["height"], "note": "",
                }
        rec = {
            "id": it["id"], "name_ko": it["ko"], "name_en": it["en"],
        }
        if kind == "beer":
            rec.update({
                "brewery": it["brewery"], "type": it["type"], "region": it["region"],
                "country": it["country"], "abv": it["abv"], "ibu": it["ibu"],
                "price_krw_band": it["price"], "price_tier": it["tier"],
                "flavor": {"hop_citrus": it["fl"][0], "malt_grain": it["fl"][1],
                           "fruity_ester": it["fl"][2], "roast_chocolate": it["fl"][3],
                           "sour_dry": it["fl"][4]},
            })
        elif kind == "wine":
            rec.update({
                "winery": it["winery"], "type": it["type"], "variety": it["variety"],
                "variety_detail": it["variety_detail"], "region": it["region"],
                "country": it["country"], "vintage": it["vintage"], "abv": it["abv"],
                "body_level": it["body_level"], "sweetness_level": it["sweet"],
                "price_krw_band": it["price"], "price_tier": it["tier"],
                "flavor": {"body": it["fl"][0], "tannin": it["fl"][1],
                           "acidity": it["fl"][2], "sweetness": it["fl"][3],
                           "fruit_oak": it["fl"][4]},
            })
        else:
            rec.update({
                "brewery": it["brewery"], "type": it["type"], "region": it["region"],
                "country": it["country"], "seimaibuai": it["seimaibuai"],
                "nihonshu_do": it["nihonshu"], "abv": it["abv"],
                "price_krw_band": it["price"], "price_tier": it["tier"],
                "flavor": {"ginjo_aroma": it["fl"][0], "umami_rice": it["fl"][1],
                           "acidity": it["fl"][2], "sweetness": it["fl"][3],
                           "finish_dry": it["fl"][4]},
            })
        rec.update({
            "tasting": {"nose": it["nose"], "palate": it["palate"], "finish": it["finish"]},
            "craft_note": it["craft"], "serve": it["serve"], "pairing": it["pairing"],
            "tags": it["tags"], "image": image,
        })
        records.append(rec)

    urls = sorted({r["image"]["url"] for r in records if r["image"] and r["image"]["url"]})
    print(f"verifying {len(urls)} {kind} image urls ...")
    results = {}
    with cf.ThreadPoolExecutor(max_workers=4) as ex:
        futs = {ex.submit(fetch_ok, u): u for u in urls}
        for fut in cf.as_completed(futs):
            results[futs[fut]] = fut.result()
    bad = [u for u, (ok, *_r) in results.items() if not ok]
    for u in bad:
        print("  !! BAD URL:", u, results[u])
    badset = set(bad)
    for r in records:
        if r["image"] and r["image"]["url"] in badset:
            r["image"] = None
    doc = {
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "source": "Wikimedia Commons (https://commons.wikimedia.org)",
        "count": len(records),
        kind + "s": records,
    }
    out_json = os.path.join(ROOT, "data", kind + "s.json")
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
    nb = sum(1 for r in records if r["image"])
    print(f"OK {kind}: records={len(records)} photo={nb} svg_fallback={len(records)-nb} urls_ok={len(urls)-len(bad)}/{len(urls)}")
    return doc


def main():
    docs = {}
    for kind in ("beer", "wine", "sake"):
        docs[kind] = build(kind)
    out_js = os.path.join(ROOT, "js", "drinks-data.js")
    with open(out_js, "w", encoding="utf-8") as f:
        f.write("// 자동 생성: tools/build_drinks.py — 직접 수정하지 마세요.\n")
        for kind, var in (("beer", "BEER"), ("wine", "WINE"), ("sake", "SAKE")):
            f.write("window." + var + "_DATA = " + json.dumps(docs[kind], ensure_ascii=False) + ";\n")
    print("wrote", out_js)


if __name__ == "__main__":
    main()
