# Writes posts.json for the site's Writing list from the Substack feed,
# read through rss2json (Substack refuses requests from GitHub's servers).
import json, re, html, urllib.request, urllib.parse
from datetime import datetime, timezone

FEED = "https://bozhao.substack.com/feed"
API = "https://api.rss2json.com/v1/api.json?rss_url=" + urllib.parse.quote(FEED, safe="")

def clean(s, n=96):
    s = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html.unescape(s or ""))).strip()
    return s if len(s) <= n else s[:n].rsplit(" ", 1)[0].rstrip(",;:—-") + "…"

d = json.loads(urllib.request.urlopen(API, timeout=30).read())
if d.get("status") != "ok" or not d.get("items"):
    raise SystemExit("feed reader returned no posts: " + str(d.get("message") or d.get("status")))
posts = []
for i in d["items"]:
    dt = datetime.strptime(i["pubDate"], "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
    posts.append({"title": clean(i["title"], 200), "url": i["link"].strip(), "date": dt.strftime("%b %Y"),
                  "iso": dt.isoformat(), "line": clean(i.get("description", ""))})
posts.sort(key=lambda p: p["iso"], reverse=True)
with open("posts.json", "w") as f:
    json.dump({"source": FEED, "count": len(posts), "posts": posts[:12]}, f, ensure_ascii=False, indent=1)
print(len(posts), "posts; newest:", posts[0]["title"])
