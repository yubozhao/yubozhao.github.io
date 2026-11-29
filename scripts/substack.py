# Reads the Substack feed and writes posts.json for the site's Writing list.
import json, re, html, urllib.request, xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

FEED = "https://bozhao.substack.com/feed"
req = urllib.request.Request(FEED, headers={"User-Agent": "yubozhao.github.io"})
root = ET.fromstring(urllib.request.urlopen(req, timeout=30).read())

def clean(s, n=96):
    s = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html.unescape(s or ""))).strip()
    if len(s) <= n: return s
    cut = s[:n].rsplit(" ", 1)[0].rstrip(",;:—-")
    return cut + "…"

posts = []
for it in root.iter("item"):
    d = parsedate_to_datetime(it.findtext("pubDate"))
    posts.append({"title": clean(it.findtext("title"), 200), "url": it.findtext("link").strip(),
                  "date": d.strftime("%b %Y"), "iso": d.isoformat(), "line": clean(it.findtext("description"))})
posts.sort(key=lambda p: p["iso"], reverse=True)
with open("posts.json", "w") as f:
    json.dump({"source": FEED, "count": len(posts), "posts": posts[:12]}, f, ensure_ascii=False, indent=1)
print(len(posts), "posts; newest:", posts[0]["title"] if posts else None)
