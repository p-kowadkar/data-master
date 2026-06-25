import json, re

OUT = r"C:\Users\Asus\AppData\Local\Temp\claude\D--My-Projects-DataMaster\186b5641-3451-47b4-bfbb-d8c7d9bd5559\tasks\wtjbs3wat.output"
DEST = r"D:\My-Projects\DataMaster\volumes\Part1_Mathematical_Foundations.md"

raw = json.load(open(OUT, encoding="utf-8"))
data = raw["result"] if isinstance(raw, dict) else raw
if isinstance(data, str):
    data = json.loads(data)
data.sort(key=lambda n: [int(x) for x in n["id"].split(".")])

HEADER = """# Part 1 -- Mathematical Foundations

> The substrate of everything else in AI Atlas. These six nodes -- linear algebra, calculus, probability & statistics, information theory, optimization, and numerics -- are `[CANON]`: learn them once and they compound forever. Every later node, from attention to RLHF, traces back here. Each is written to the standard five-depth-level bar (L1 intuition through L5 from-scratch code, plus misconceptions, papers, study materials, and a read-next graph), with the L1 intuition kept genuinely beginner-accessible.
>
> Companion to `volumes/Volume_8_Transformers_DeepDive.md` (the transformer architecture, index Part 4) and `01_CONTENT_INDEX.md` (the full map). Nodes: 1.1 Linear Algebra · 1.2 Calculus · 1.3 Probability & Statistics · 1.4 Information Theory · 1.5 Optimization · 1.6 Numerics & Floating Point."""

def clean(md, nid):
    marker = "## " + nid
    idx = md.find(marker)
    if idx == -1:
        idx = md.find("## ")
    if idx > 0:
        md = md[idx:]
    return md.strip()

chunks = [HEADER.strip()]
report = []
SECTIONS = ["### L1", "### L2", "### L3", "### L4", "### L5",
            "### Common misconceptions", "### Papers", "### Study materials", "### Read next"]
for n in data:
    md = clean(n["markdown"], n["id"])
    chunks.append(md)
    rev = n.get("review") or {}
    cites = rev.get("citation_report", []) or []
    bad = [c for c in cites if c.get("status") in ("wrong", "unverifiable")]
    missing = [s for s in SECTIONS if s not in md]
    em = md.count("—")  # real em dash, should be 0
    report.append("%s %s | verdict=%s sections_ok=%s | citations=%d flagged=%d | math_issues=%d voice_issues=%d | em_dashes=%d missing_sections=%s chars=%d"
                  % (n["id"], n["title"], rev.get("verdict"), rev.get("sections_complete"),
                     len(cites), len(bad), len(rev.get("math_code_issues", []) or []),
                     len(rev.get("voice_format_issues", []) or []), em, missing or "none", len(md)))
    for c in bad:
        report.append("    FLAG %s -> status=%s claimed=%s correct=%s"
                      % (c.get("paper"), c.get("status"), c.get("claimed_arxiv"), c.get("correct_arxiv")))

body = "\n\n---\n\n".join(chunks) + "\n"
open(DEST, "w", encoding="utf-8").write(body)
print("WROTE", DEST, "|", len(body), "chars |", len(data), "nodes")
print("=== PER-NODE REVIEW ===")
print("\n".join(report))
