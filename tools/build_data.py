# -*- coding: utf-8 -*-
"""카탈로그 + 검증된 Commons 사진 메타데이터를 합쳐 data/whiskies.json 과 js/data.js 를 만든다.

사진 URL 은 실제 HTTP GET 으로 200 + image/* 응답을 확인한 것만 저장한다.
"""
import concurrent.futures as cf
import json
import os
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog import catalog  # noqa: E402
from image_map import BOTTLES, DISTILLERY, PHOTO_NOTES  # noqa: E402

UA = ("WhiskyGuideBuilder/1.0 (https://github.com/WOOJEONGRYEOL; "
      "contact: woojeonglyeol1@users.noreply.github.com)")
API = "https://commons.wikimedia.org/w/api.php"
OUT_JSON = os.path.join(ROOT, "data", "whiskies.json")
OUT_JS = os.path.join(ROOT, "js", "data.js")


def clean(v):
    import re
    return re.sub(r"<[^>]+>", "", v or "").replace("\n", " ").strip()


def commons_info(titles):
    """{title: imageinfo} — 최대 40개씩 배치 조회."""
    out = {}
    titles = ["File:" + t for t in titles]
    for i in range(0, len(titles), 40):
        chunk = titles[i:i + 40]
        params = {"action": "query", "format": "json", "titles": "|".join(chunk),
                  "prop": "imageinfo", "iiprop": "url|mime|size|extmetadata", "iiurlwidth": 480}
        url = API + "?" + urllib.parse.urlencode(params)
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        for attempt in range(6):
            try:
                with urllib.request.urlopen(req, timeout=40) as r:
                    d = json.load(r)
                break
            except Exception as e:  # noqa: BLE001
                print("  api retry", attempt, e)
                time.sleep(2 + attempt * 2)
        else:
            raise RuntimeError("commons info failed")
        norm = {n["to"]: n["from"] for n in d.get("query", {}).get("normalized", [])}
        for pg in d.get("query", {}).get("pages", {}).values():
            t = pg.get("title", "")
            ii = (pg.get("imageinfo") or [{}])[0]
            if not ii:
                continue
            em = ii.get("extmetadata", {})
            out[t.replace("File:", "")] = {
                "title": t.replace("File:", ""),
                "mime": ii.get("mime"),
                "width": ii.get("width"),
                "height": ii.get("height"),
                "url": (ii.get("thumburl") or ii.get("url") or "").split("?")[0],
                "original_url": (ii.get("url") or "").split("?")[0],
                "page": ii.get("descriptionurl"),
                "artist": clean(em.get("Artist", {}).get("value", ""))[:80],
                "license": clean(em.get("LicenseShortName", {}).get("value", ""))[:40],
                "description": clean(em.get("ImageDescription", {}).get("value", ""))[:200],
            }
        time.sleep(0.3)
    return out


def fetch_ok(url):
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=40) as r:
                ctype = r.headers.get("content-type", "")
                data = r.read(2048)
                if r.status == 200 and ctype.startswith("image/") and len(data) > 500:
                    return True, ctype, r.headers.get("content-length")
                return False, ctype, str(len(data))
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.2 + attempt * 1.5)
    return False, "error: %s" % last, None


def main():
    items = catalog()
    all_titles = set(BOTTLES.values()) | set(DISTILLERY.values())
    print("whiskies:", len(items), "unique photos:", len(all_titles))
    info = commons_info(sorted(all_titles))
    missing = [t for t in all_titles if t not in info]
    if missing:
        print("!! not found on Commons:", missing)

    def pick(title, kind, note=None):
        m = info.get(title)
        if not m:
            return None
        return {
            "title": m["title"], "kind": kind, "url": m["url"], "original_url": m["original_url"],
            "page": m["page"], "artist": m["artist"] or "Wikimedia Commons", "license": m["license"],
            "width": m["width"], "height": m["height"], "note": note or "",
        }

    records = []
    for w in items:
        bottle_title = BOTTLES.get(w["id"])
        dist_title = DISTILLERY.get(w.get("dq", ""))
        photo = None
        dist_photo = None
        if dist_title and dist_title in info:
            dist_photo = pick(dist_title, "distillery")
        if bottle_title and bottle_title in info:
            photo = pick(bottle_title, "bottle", PHOTO_NOTES.get(w["id"]))
        if photo is None:
            # 병 사진이 없으면 검증된 증류소 사진을 대표 사진으로
            photo = dist_photo
            dist_photo = None
        rec = {
            "id": w["id"], "name_ko": w["ko"], "name_en": w["en"], "distillery": w["dist"],
            "type": w["type"], "region": w["region"], "country": w["country"],
            "abv": w["abv"], "age": w["age"], "cask": w["cask"], "cask_family": w["fam"],
            "peat": w["peat"], "peat_level": w["plevel"], "ncf_cs": w["ncf"],
            "price_krw_band": w["price"], "price_tier": w["tier"],
            "flavor": {
                "peat_smoke": w["fl"][0], "sherry_dried": w["fl"][1], "fruit_floral": w["fl"][2],
                "vanilla_honey": w["fl"][3], "spicy_oak": w["fl"][4],
            },
            "tasting": {"nose": w["nose"], "palate": w["palate"], "finish": w["finish"]},
            "craft_note": w["craft"], "serve": w["serve"], "pairing": w["pairing"],
            "tags": w["tags"],
            "image": photo,
            "distillery_image": dist_photo,
        }
        records.append(rec)

    # 최종 이미지 URL HTTP 검증 (병/증류소 사진 모두)
    urls = {}
    for r in records:
        for key in ("image", "distillery_image"):
            p = r.get(key)
            if p and p.get("url"):
                urls.setdefault(p["url"], []).append(r["id"])
    print("verifying", len(urls), "image urls ...")
    results = {}
    with cf.ThreadPoolExecutor(max_workers=4) as ex:
        futs = {ex.submit(fetch_ok, u): u for u in urls}
        for fut in cf.as_completed(futs):
            u = futs[fut]
            results[u] = fut.result()
    bad = [u for u, (ok, *_r) in results.items() if not ok]
    for u in bad:
        print("!! BAD URL:", u, results[u], urls[u])
    if bad:
        # 깨진 URL 은 남기지 않는다 — 해당 사진 제거
        badset = set(bad)
        for r in records:
            for key in ("image", "distillery_image"):
                p = r.get(key)
                if p and p.get("url") in badset:
                    if key == "image" and r.get("distillery_image"):
                        r["image"] = r["distillery_image"]
                        r["distillery_image"] = None
                    else:
                        r[key] = None
            if r.get("image") is None:
                raise SystemExit("no valid image for %s" % r["id"])

    doc = {
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "source": "Wikimedia Commons (https://commons.wikimedia.org)",
        "count": len(records),
        "whiskies": records,
    }
    os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
    os.makedirs(os.path.dirname(OUT_JS), exist_ok=True)
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write("// 자동 생성: tools/build_data.py — 직접 수정하지 마세요.\n")
        f.write("window.WHISKY_DATA = " + json.dumps(doc, ensure_ascii=False) + ";\n")
    nb = sum(1 for r in records if r["image"] and r["image"]["kind"] == "bottle")
    nd = sum(1 for r in records if r["image"] and r["image"]["kind"] == "distillery")
    print(f"OK records={len(records)} bottle_photo={nb} distillery_photo={nd} urls_ok={len(urls)-len(bad)}/{len(urls)}")
    print("wrote", OUT_JSON, "and", OUT_JS)


if __name__ == "__main__":
    main()
