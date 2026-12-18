import json, sys, urllib.parse, urllib.request, time
UA = "WhiskyGuideBuilder/1.0 (https://github.com/WOOJEONGRYEOL; contact: woojeonglyeol1@users.noreply.github.com)"
API = "https://commons.wikimedia.org/w/api.php"
def api(params):
    params = dict(params, format="json")
    url = API + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    last = None
    for i in range(4):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except Exception as e:
            last = e
            time.sleep(2 + i*2)
    raise RuntimeError("api failed: %s" % last)
def search(q, limit=12):
    d = api({"action":"query","generator":"search","gsrnamespace":6,"gsrsearch":q,"gsrlimit":limit,
             "prop":"imageinfo","iiprop":"url|mime|size|extmetadata","iiurlwidth":480})
    pages = d.get("query",{}).get("pages",{})
    out = []
    for p in sorted(pages.values(), key=lambda x: x.get("index",99)):
        ii = p.get("imageinfo",[{}])[0]
        if not ii.get("mime","").startswith("image/"): continue
        out.append((p["title"], ii.get("mime"), ii.get("width"), ii.get("height"), ii.get("thumburl")))
    return out
if __name__ == "__main__":
    for q in sys.argv[1:]:
        print("=== ", q)
        for t in search(q):
            print("  ", t[0], t[1], t[2], "x", t[3])
        time.sleep(0.5)
