# Run before every push: points index.html at the current version of each script,
# so a visitor's browser never pairs a new page with an old cached script.
import hashlib, re
t = open("index.html").read()
for f in ["race3d.js", "data.js"]:
    h = hashlib.sha1(open(f, "rb").read()).hexdigest()[:8]
    t = re.sub(r'src="%s(\?v=[a-f0-9]+)?"' % re.escape(f), 'src="%s?v=%s"' % (f, h), t)
open("index.html", "w").write(t)
print("stamped")
