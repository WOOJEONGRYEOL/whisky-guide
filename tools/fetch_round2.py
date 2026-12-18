# -*- coding: utf-8 -*-
import json, os, sys, time, urllib.parse, urllib.request, re
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog import catalog
UA=("WhiskyGuideBuilder/1.0 (https://github.com/WOOJEONGRYEOL; contact: woojeonglyeol1@users.noreply.github.com)")
API="https://commons.wikimedia.org/w/api.php"
def api(p):
    p=dict(p,format="json")
    for i in range(4):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(API+"?"+urllib.parse.urlencode(p),headers={"User-Agent":UA}),timeout=30))
        except Exception as e:
            time.sleep(1.5+i*2)
    raise RuntimeError("fail")
def clean(v): return re.sub(r"<[^>]+>","",v or "").replace("\n"," ").strip()
def search(q, limit=10):
    d=api({"action":"query","generator":"search","gsrnamespace":6,"gsrsearch":q,"gsrlimit":limit,"prop":"imageinfo","iiprop":"url|mime|size|extmetadata","iiurlwidth":480})
    out=[]
    for p in sorted(d.get("query",{}).get("pages",{}).values(), key=lambda x:x.get("index",99)):
        ii=(p.get("imageinfo") or [{}])[0]; m=ii.get("mime","")
        if m not in ("image/jpeg","image/png","image/webp"): continue
        em=ii.get("extmetadata",{})
        out.append({"title":p["title"],"mime":m,"width":ii.get("width"),"height":ii.get("height"),
                    "thumb":(ii.get("thumburl") or "").split("?")[0],"url":(ii.get("url") or "").split("?")[0],
                    "page":ii.get("descriptionurl"),"artist":clean(em.get("Artist",{}).get("value",""))[:80],
                    "license":clean(em.get("LicenseShortName",{}).get("value",""))[:40]})
    return out
missing=sys.argv[1:]
ws={w["id"]:w for w in catalog()}
path=os.path.join(ROOT,"tools","cache","candidates2.json")
data=json.load(open(path)) if os.path.exists(path) else {}
for wid in missing:
    if wid in data: continue
    w=ws[wid]
    b=w["img"].replace(" The "," ").strip()
    qs=[b+" bottle", w["dist"]+" bottle", w["en"].split(" Single ")[0].split(" Kentucky")[0]+" bottle", w["img"]+" single malt"]
    found={}
    for q in qs:
        try:
            for c in search(q): found.setdefault(c["title"],c)
        except Exception as e: print("!",wid,q,e)
        time.sleep(0.12)
    data[wid]={"candidates":list(found.values())}
    print("###",wid,"|",w["en"])
    for c in list(found.values())[:14]:
        print("   -",c["title"].replace("File:",""),f"[{c['width']}x{c['height']}]")
    json.dump(data,open(path,"w"),ensure_ascii=False,indent=1)
