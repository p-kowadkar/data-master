import re, io, contextlib, traceback, sys

DEST = sys.argv[1]
text = open(DEST, encoding="utf-8").read()

blocks = []
for m in re.finditer(r"```python\n(.*?)```", text, re.S):
    code = m.group(1)
    pre = text[:m.start()]
    hdr = None
    for h in re.finditer(r"^## (\d+\.\d+.*)$", pre, re.M):
        hdr = h.group(1)
    blocks.append((hdr, code))

print("found %d python blocks in %s\n" % (len(blocks), DEST))
fails = 0
for i, (hdr, code) in enumerate(blocks):
    buf = io.StringIO()
    g = {"__name__": "__main__"}
    try:
        with contextlib.redirect_stdout(buf):
            exec(code, g)
        out = buf.getvalue().strip()
        print("[OK]   node %s" % hdr)
        for line in out.splitlines()[:24]:
            print("        " + line)
    except Exception as e:
        fails += 1
        print("[FAIL] node %s -> %r" % (hdr, e))
        print("        " + traceback.format_exc().strip().splitlines()[-1])
    print()
print("SUMMARY: %d blocks, %d failed" % (len(blocks), fails))
