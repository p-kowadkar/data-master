import re, io, contextlib, traceback, sys

DEST = r"D:\My-Projects\DataMaster\volumes\Part1_Mathematical_Foundations.md"
text = open(DEST, encoding="utf-8").read()

try:
    import numpy  # noqa
    print("numpy: available", numpy.__version__)
except Exception as e:
    print("numpy: MISSING", e)
try:
    import torch  # noqa
    print("torch: available", torch.__version__)
except Exception as e:
    print("torch: MISSING")

blocks = []
for m in re.finditer(r"```python\n(.*?)```", text, re.S):
    code = m.group(1)
    pre = text[:m.start()]
    hdr = None
    for h in re.finditer(r"^## (\d\.\d.*)$", pre, re.M):
        hdr = h.group(1)
    blocks.append((hdr, code))

print("found %d python blocks\n" % len(blocks))
for i, (hdr, code) in enumerate(blocks):
    print("===== BLOCK %d | node %s =====" % (i, hdr))
    buf = io.StringIO()
    g = {"__name__": "__main__"}
    try:
        with contextlib.redirect_stdout(buf):
            exec(code, g)
        out = buf.getvalue()
        print("RUN OK. stdout:")
        print(out.strip()[:1800] if out.strip() else "(no stdout)")
    except Exception as e:
        print("RUN ERROR:", repr(e))
        tb = traceback.format_exc()
        print(tb[-800:])
    print()
