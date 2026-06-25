import json, sys

OUT, DEST, PART = sys.argv[1], sys.argv[2], sys.argv[3]

HEADERS = {
"2": """# Part 2 -- Machine Learning Foundations

> The bridge from raw math to learning systems. These eight nodes -- the learning problem, the paradigms, the bias-variance tradeoff, regularization, validation, metrics, classical models, and representations -- are the concepts every later part assumes. `[CANON]`: they age slowly and pay off everywhere. Each is written to the standard five-depth-level bar (L1 intuition through L5 from-scratch code, plus misconceptions, papers, study materials, and a read-next graph), with the L1 kept genuinely beginner-accessible.
>
> Companion to `Part1_Mathematical_Foundations.md`, `Part3_Deep_Learning_Foundations.md`, and `volumes/Volume_8_Transformers_DeepDive.md`. Nodes: 2.1 The Learning Problem - 2.2 Learning Paradigms - 2.3 Bias-Variance Tradeoff - 2.4 Regularization - 2.5 Data Splits & Validation - 2.6 Evaluation Metrics - 2.7 Classical Models - 2.8 Representations & Embeddings.""",
"3": """# Part 3 -- Deep Learning Foundations

> Where math and machine learning become neural networks. These eleven nodes -- the neuron and the MLP, activations, backpropagation, initialization, normalization, regularization, training mechanics, gradient pathologies, CNNs, the pre-transformer sequence models, and word embeddings -- are the immediate substrate of the transformer (Part 4). Many link straight into it: activations into the FFN, normalization and residuals into the block, the fixed-context bottleneck into attention itself. Standard five-depth-level bar, L1 kept beginner-accessible.
>
> Companion to `Part1_Mathematical_Foundations.md`, `Part2_Machine_Learning_Foundations.md`, and `volumes/Volume_8_Transformers_DeepDive.md`. Nodes: 3.1 The Neuron & the MLP - 3.2 Activation Functions - 3.3 Backpropagation - 3.4 Weight Initialization - 3.5 Normalization - 3.6 Regularization in DL - 3.7 Training Mechanics - 3.8 Gradient Pathologies - 3.9 CNNs - 3.10 Sequence Models (Pre-Transformer) - 3.11 Word Embeddings.""",
}

raw = json.load(open(OUT, encoding="utf-8"))
data = raw["result"] if isinstance(raw, dict) else raw
if isinstance(data, str):
    data = json.loads(data)
data.sort(key=lambda n: [int(x) for x in n["id"].split(".")])

def clean(md, nid):
    i = md.find("## " + nid)
    if i == -1:
        i = md.find("## ")
    return md[i:].strip() if i > 0 else md.strip()

SECTIONS = ["### L1", "### L2", "### L3", "### L4", "### L5",
            "### Common misconceptions", "### Papers", "### Study materials", "### Read next"]
chunks = [HEADERS[PART].strip()]
report = []
ids = []
for n in data:
    md = clean(n["markdown"], n["id"]); chunks.append(md); ids.append(n["id"])
    rev = n.get("review") or {}
    cites = rev.get("citation_report", []) or []
    bad = [c for c in cites if c.get("status") in ("wrong", "unverifiable")]
    missing = [s for s in SECTIONS if s not in md]
    report.append("%-4s %-32s | verdict=%-6s code_runs=%s prose_match=%s | cites=%d flagged=%d | math=%d voice=%d | em=%d missing=%s chars=%d" % (
        n["id"], n["title"], rev.get("verdict"), rev.get("code_runs"), rev.get("code_output_matches_prose"),
        len(cites), len(bad), len(rev.get("math_code_issues", []) or []), len(rev.get("voice_format_issues", []) or []),
        md.count("—"), missing or "none", len(md)))
    for c in bad:
        report.append("    FLAG %s status=%s claimed=%s correct=%s" % (c.get("paper"), c.get("status"), c.get("claimed_arxiv"), c.get("correct_arxiv")))

open(DEST, "w", encoding="utf-8").write("\n\n---\n\n".join(chunks) + "\n")
print("WROTE", DEST, "|", len(data), "nodes |", "ids:", ",".join(ids))
print("=== PER-NODE REVIEW ===")
print("\n".join(report))
