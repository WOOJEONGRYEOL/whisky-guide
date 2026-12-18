# -*- coding: utf-8 -*-
"""항목별 맞춤 검색어로 Commons 이미지 후보 재수집."""
import json
import os
import random
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = ("DrinkGuideBuilder/1.0 (https://github.com/WOOJEONGRYEOL; "
      "contact: woojeongryeol1@users.noreply.github.com)")
API = "https://commons.wikimedia.org/w/api.php"
CACHE = os.path.join(ROOT, "tools", "cache", "drink_probe.json")

QUERIES = {
    # beer
    "asahi-super-dry": ["Asahi Super Dry", "Asahi beer can"],
    "sierra-nevada-pale-ale": ["Sierra Nevada Pale Ale", "Sierra Nevada Brewing"],
    "kilkenny": ["Kilkenny beer", "Kilkenny ale"],
    "pliny-the-elder": ["Pliny the Elder Russian River", "Russian River Brewing"],
    "stone-ipa": ["Stone Brewing", "Stone IPA beer"],
    "sierra-nevada-torpedo": ["Sierra Nevada Torpedo", "Sierra Nevada Brewery"],
    "tree-house-julius": ["Tree House Brewing", "Tree House Brewery"],
    "toppling-goliath-king-sue": ["Toppling Goliath"],
    "ballast-point-sculpin": ["Sculpin IPA", "Ballast Point Brewing"],
    "weihenstephaner-hefeweissbier": ["Weihenstephaner", "Weihenstephan brewery"],
    "blanche-de-bruxelles": ["Blanche de Bruxelles", "Lefebvre brewery"],
    "black-butte-porter": ["Deschutes Brewery", "Black Butte Porter"],
    "founders-breakfast-stout": ["Founders Brewing", "Founders Breakfast Stout"],
    "russian-river-supplication": ["Russian River Brewing", "Supplication"],
    "terra": ["Terra beer", "Terra (beer)"],
    "kelly": ["Kelly beer", "Kelly (beer)"],
    "capri": ["Capri beer", "Capri (beer)"],
    "fitz-super-clear": ["Fitz beer", "Fitz Super Clear"],
    "max-beer": ["Max beer Korea", "OB Max beer"],
    "jeju-wit-ale": ["Jeju beer", "Jeju Brewery"],
    "jeju-pellong-ale": ["Jeju beer", "Jeju Brewery"],
    # wine
    "jadot-corton-charlemagne": ["Corton-Charlemagne", "Louis Jadot"],
    "leflaive-puligny": ["Domaine Leflaive", "Puligny-Montrachet"],
    "drouhin-meursault": ["Meursault wine", "Joseph Drouhin"],
    "veuve-clicquot": ["Veuve Clicquot"],
    "whispering-angel": ["Whispering Angel", "Château d'Esclans"],
    "brovia-barolo": ["Barolo wine", "Brovia"],
    "ruffino-prosecco": ["Prosecco", "Ruffino"],
    "allegrini-amarone": ["Amarone", "Allegrini"],
    "santa-margherita-pinot-grigio": ["Pinot Grigio", "Santa Margherita wine"],
    "screaming-eagle": ["Screaming Eagle wine", "Screaming Eagle winery"],
    "caymus-special-selection": ["Caymus", "Caymus Vineyards"],
    "kendall-jackson-chardonnay": ["Kendall-Jackson", "Kendall Jackson wine"],
    "almaviva": ["Almaviva wine", "Viña Almaviva"],
    "montes-alpha-cabernet": ["Montes Alpha", "Viña Montes"],
    "penfolds-bin-389": ["Penfolds Bin 389", "Penfolds"],
    "yellowtail-shiraz": ["Yellow Tail wine", "Casella wine"],
    "cloudy-bay-sauvignon-blanc": ["Cloudy Bay", "Cloudy Bay winery"],
    "villa-maria-sauvignon-blanc": ["Villa Maria wine", "Villa Maria New Zealand"],
    "grahams-20-tawny": ["Graham's port", "Graham's Port"],
    # sake
    "dassai-23": ["Dassai"],
    "dassai-39": ["Dassai"],
    "dassai-45": ["Dassai"],
    "kubota-manju": ["Kubota sake", "Kubota Manju"],
    "kubota-hekiju": ["Kubota sake"],
    "koshi-no-kanbai-muku": ["Koshi no Kanbai", "Koshinokanbai"],
    "hakkaisan-jdg": ["Hakkaisan"],
    "hakushika-jdg": ["Hakushika"],
    "kokuryu-ryu": ["Kokuryu sake", "Kokuryu"],
    "tatenokawa-50": ["Tatenokawa"],
    "hakkaisan-jg": ["Hakkaisan"],
    "kubota-senju": ["Kubota sake"],
    "kikumasamune-jg": ["Kikumasamune"],
    "ozeki-jg": ["Ozeki sake"],
    "hakushika-jg": ["Hakushika"],
    "suehiro-ken-jg": ["Suehiro sake", "Suehiro Ken"],
    "dewazakura-jg": ["Dewazakura"],
    "umenishiki-jg": ["Umenishiki"],
    "gekkeikan-horin": ["Gekkeikan", "Gekkeikan Horin"],
    "kokuryu-daiginjo": ["Kokuryu"],
    "hakushika-daiginjo": ["Hakushika"],
    "dewazakura-daiginjo": ["Dewazakura"],
    "shichiken-daiginjo": ["Shichiken sake", "Shichiken"],
    "hakushika-ginjo": ["Hakushika"],
    "ozeki-ginjo": ["Ozeki sake"],
    "gekkeikan-ginjo": ["Gekkeikan"],
    "suehiro-ginjo": ["Suehiro sake"],
    "gekkeikan-junmai": ["Gekkeikan"],
    "kikumasamune-junmai": ["Kikumasamune"],
    "ozeki-junmai": ["Ozeki sake"],
    "hakushika-junmai": ["Hakushika"],
    "suehiro-junmai": ["Suehiro sake"],
    "hakkaisan-junmai": ["Hakkaisan"],
    "kizakura-honjozo": ["Kizakura sake", "Kizakura"],
    "ozeki-honjozo": ["Ozeki sake"],
    "hakushika-honjozo": ["Hakushika"],
    "takara-honjozo": ["Takara Shuzo", "Takara sake"],
    "dassai-nigori": ["Dassai"],
    "hakushika-nigori": ["Hakushika"],
    "kizakura-nama": ["Kizakura sake"],
    "gekkeikan-nama": ["Gekkeikan"],
    "dassai-sparkling-45": ["Dassai"],
    "mio-sparkling": ["Mio sparkling sake", "Mio sake"],
    "hakkaisan-awa": ["Hakkaisan"],
    "tatenokawa-sparkling": ["Tatenokawa"],
    "dassai-39": ["獺祭 三割九分", "獺祭 39"],
    "dassai-45": ["獺祭 純米大吟醸 45", "獺祭 45"],
    "dassai-nigori": ["獺祭 にごり", "Dassai nigori"],
    "dassai-sparkling-45": ["獺祭 スパークリング", "Dassai sparkling"],
    "kubota-manju": ["久保田 萬寿", "久保田 万寿"],
    "kubota-hekiju": ["久保田 碧寿"],
    "kubota-senju": ["久保田 千寿"],
    "koshi-no-kanbai-muku": ["越乃寒梅 無垢", "越乃寒梅"],
    "hakkaisan-jdg": ["八海山 純米大吟醸", "八海山 酒"],
    "hakushika-jdg": ["白鹿 純米大吟醸", "白鹿 酒"],
    "kokuryu-ryu": ["黒龍 龍", "黒龍 酒"],
    "tatenokawa-50": ["楯の川 50", "楯の川酒造"],
    "kikumasamune-jg": ["菊正宗 純米吟醸", "菊正宗 瓶"],
    "ozeki-jg": ["大関 純米吟醸", "大関 酒"],
    "gekkeikan-horin": ["月桂冠 鳳麟", "月桂冠 酒"],
    "kokuryu-daiginjo": ["黒龍 大吟醸"],
    "dewazakura-daiginjo": ["出羽桜 大吟醸"],
    "kizakura-honjozo": ["黄桜 酒", "黄桜 純米"],
    "takara-honjozo": ["宝酒造 清酒", "松竹梅 酒"],
    "mio-sparkling": ["澪 スパークリング", "Mio スパークリング"],
    "hakkaisan-awa": ["八海山 発泡", "Hakkaisan Awa"],
    "tatenokawa-sparkling": ["楯の川 スパークリング"],
    "umenishiki-jg": ["梅錦 酒"],
    "suehiro-ken-jg": ["末廣酒造 酒"],
    "shichiken-daiginjo": ["七賢 大吟醸"],
    "toppling-goliath-king-sue": ["Toppling Goliath Brewing", "King Sue beer"],
    "blanche-de-bruxelles": ["Blanche de Bruxelles beer", "Lefebvre Blanche"],
    "russian-river-supplication": ["Russian River Supplication", "Supplication ale"],
    "capri": ["Capri 맥주", "오비 카프리"],
    "kelly": ["켈리 맥주", "Kelly lager Korea"],
    "fitz-super-clear": ["피츠 맥주", "Fitz Super Clear beer"],
    "screaming-eagle": ["Screaming Eagle Napa", "Screaming Eagle Cabernet"],
    "caymus-special-selection": ["Caymus Vineyards", "Caymus Cabernet"],
    "almaviva": ["Almaviva Chile", "Almaviva Puente Alto"],
    "montes-alpha-cabernet": ["Montes Alpha Chile", "Montes Cabernet"],
    "villa-maria-sauvignon-blanc": ["Villa Maria Marlborough", "Villa Maria Estate"],
    "koshi-no-kanbai-muku": ["Koshi no Kanbai Junmai", "越乃寒梅 純米大吟醸"],
    "takara-honjozo": ["Takara Junmai", "Takara Shuzo sake"],
    "mio-sparkling": ["Mio sparkling", "Mio 澪"],
}


def api(params):
    params = dict(params, format="json", maxlag=5)
    url = API + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    last = None
    for i in range(14):
        try:
            with urllib.request.urlopen(req, timeout=35) as r:
                d = json.load(r)
            if d.get("error"):
                code = d["error"].get("code", "")
                last = RuntimeError("api error: %s" % code)
                if code == "cirrussearch-too-busy-error":
                    time.sleep(1.0 + random.random() * 1.2)
                    continue
                time.sleep(2 + i)
                continue
            return d
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.5 + random.random() * 1.2)
    raise RuntimeError("commons api failed: %s" % last)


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
        if mime not in ("image/jpeg", "image/png", "image/webp"):
            continue
        if (ii.get("width") or 0) < 400:
            continue
        em = ii.get("extmetadata", {})
        out.append({
            "title": p["title"].replace("File:", ""),
            "mime": mime, "width": ii.get("width"), "height": ii.get("height"),
            "thumb": (ii.get("thumburl") or "").split("?")[0],
            "url": (ii.get("url") or "").split("?")[0],
            "page": ii.get("descriptionurl"),
            "artist": clean(em.get("Artist", {}).get("value", ""))[:80],
            "license": clean(em.get("LicenseShortName", {}).get("value", ""))[:40],
        })
    return out


def main():
    ids = sys.argv[1:]
    data = {}
    if os.path.exists(CACHE):
        data = json.load(open(CACHE, encoding="utf-8"))
    todo = [i for i in (ids or list(QUERIES)) if i not in data]
    for n, iid in enumerate(todo, 1):
        found = {}
        for q in QUERIES[iid]:
            try:
                res = search(q)
            except Exception as e:  # noqa: BLE001
                print("  !", iid, q, e)
                res = []
            for c in res:
                found.setdefault(c["title"], c)
            if len(found) >= 4:
                break
            time.sleep(0.25)
        data[iid] = list(found.values())
        print(f"[{n}/{len(todo)}] {iid} -> {len(data[iid])} :: {QUERIES[iid]}")
        if n % 5 == 0:
            json.dump(data, open(CACHE, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        time.sleep(0.25)
    json.dump(data, open(CACHE, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
