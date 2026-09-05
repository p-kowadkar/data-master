from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VOLUMES = ROOT / 'volumes'
OUT = ROOT / 'web' / 'public' / 'campaign.json'

NPCS = [
    ('Archivist Elian', 'Mathematics Archivist', 'The foundations are not a detour. They are the road.'),
    ('Nia Vector', 'Representation Weaver', 'Meaning has geometry. Show me where it lives.'),
    ('Mira Venn', 'Attention Engineer', 'Do not tell me it is stable. Show me the numbers.'),
    ('Tomas Relay', 'Systems Builder', 'Every layer leaves a trace. Follow it.'),
    ('Sera Bloom', 'Training Gardener', 'A model is a habit repeated at scale.'),
    ('The Preference Council', 'Alignment Delegation', 'What should an intelligent system do when the answer is unclear?'),
    ('Juno Flux', 'Inference Pilot', 'Speed is a design choice with a cost.'),
    ('Kade Quant', 'Compression Smith', 'Keep the capability. Lose the waste.'),
    ('Rafi Index', 'Retrieval Cartographer', 'A useful answer begins with the right evidence.'),
    ('Vela Prism', 'Multimodal Lensmaker', 'Different senses, one representation space.'),
    ('Oren Signal', 'Safety Examiner', 'A system that cannot be evaluated cannot be trusted.'),
    ('The Frontier Choir', 'Open-Problem Collective', 'The map ends where the real questions begin.'),
    ('Ada Harness', 'Agent Conductor', 'An agent is a loop, not a magic word.'),
]

CORE_GATES = {
    'self-attention': {'kind': 'code', 'prompt': 'Repair the scaled dot-product line so the softmax stays responsive.', 'answer': 'sqrt(d_k)', 'hint': 'The scale is derived from the key dimension.'},
    'linear-algebra': {'kind': 'choice', 'prompt': 'Choose the operation that preserves the meaning of a matrix product.', 'answer': 'dot', 'options': ['dot', 'shuffle', 'forget'], 'hint': 'Rows meet columns; dimensions must align.'},
    'embeddings': {'kind': 'choice', 'prompt': 'Which experiment best reveals that meaning has geometry?', 'answer': 'distance', 'options': ['distance', 'alphabetical order', 'file size'], 'hint': 'Semantic neighborhoods are measured in vector space.'},
    'transformer-block': {'kind': 'build', 'prompt': 'Assemble the stable order of a modern transformer block.', 'answer': 'attention>ffn>residual>norm', 'options': ['attention → FFN → residual → norm', 'norm → tokenization → database', 'FFN → delete context → residual'], 'hint': 'The block mixes information, transforms it, then preserves a stable path.'},
    'transformers': {'kind': 'choice', 'prompt': 'Pick the architecture that is naturally suited to next-token generation.', 'answer': 'decoder', 'options': ['decoder-only', 'encoder-only', 'random'], 'hint': 'Autoregressive generation needs a causal direction.'},
    'tokenization': {'kind': 'choice', 'prompt': 'What does a tokenizer create before a model sees text?', 'answer': 'subwords', 'options': ['subwords', 'thoughts', 'gradients'], 'hint': 'BPE and WordPiece split text into reusable pieces.'},
    'positional-encoding': {'kind': 'choice', 'prompt': 'What problem does positional information solve?', 'answer': 'order', 'options': ['order', 'color', 'storage'], 'hint': 'Self-attention alone does not know sequence order.'},
    'backpropagation': {'kind': 'choice', 'prompt': 'What carries credit backward through a computation graph?', 'answer': 'gradient', 'options': ['gradient', 'tokenizer', 'cache'], 'hint': 'The chain rule composes local derivatives.'},
    'rag': {'kind': 'choice', 'prompt': 'What is the first useful action in a grounded RAG answer?', 'answer': 'retrieve', 'options': ['retrieve', 'hallucinate', 'compress'], 'hint': 'The system should find evidence before generating.'},
    'tool-use-function-calling': {'kind': 'choice', 'prompt': 'What keeps tool use reliable?', 'answer': 'schema', 'options': ['schema', 'guessing', 'randomness'], 'hint': 'Structured input and output make the loop inspectable.'},
    'evaluation': {'kind': 'choice', 'prompt': 'What makes an evaluation meaningful?', 'answer': 'rubric', 'options': ['rubric', 'vibes', 'volume'], 'hint': 'A benchmark needs a defined task and scoring rule.'},
    'agent-design': {'kind': 'build', 'prompt': 'Put the agent loop in the correct order.', 'answer': 'perceive>reason>act>observe', 'options': ['perceive → reason → act → observe', 'act → forget → train → sleep', 'observe → delete → guess → act'], 'hint': 'The agent must see the world before deciding how to change it.'},
}


def slug(value: str) -> str:
    value = re.sub(r'[^a-z0-9]+', '-', value.lower()).strip('-')
    return value


def clean_text(value: str, limit: int = 520) -> str:
    value = re.sub(r'```.*?```', '', value, flags=re.S)
    value = re.sub(r'[#>*_`]', '', value)
    value = re.sub(r'\s+', ' ', value).strip()
    return value[:limit] + ('…' if len(value) > limit else '')


def extract_depths(body: str) -> dict[str, str]:
    matches = list(re.finditer(r'^###\s+L([1-5])[^\n]*\n', body, flags=re.M))
    depths: dict[str, str] = {}
    for index, match in enumerate(matches):
        end = matches[index + 1].start() if index + 1 < len(matches) else len(body)
        section = body[match.end():end]
        depths[f'L{match.group(1)}'] = clean_text(section)
    fallback = clean_text(body)
    return {f'L{i}': depths.get(f'L{i}', fallback) for i in range(1, 6)}


def parse_file(path: Path) -> tuple[str, list[dict]]:
    text = path.read_text(encoding='utf-8')
    chapter_match = re.search(r'^#\s+(.+)$', text, flags=re.M)
    chapter_name = chapter_match.group(1).strip() if chapter_match else path.stem
    node_matches = list(re.finditer(r'^##\s+([^\n]+)$', text, flags=re.M))
    nodes = []
    for position, match in enumerate(node_matches):
        title = match.group(1).strip()
        if title.lower().startswith('appendix') or title.lower().startswith('corpus'):
            continue
        end = node_matches[position + 1].start() if position + 1 < len(node_matches) else len(text)
        body = text[match.end():end]
        number = re.match(r'([0-9A-Za-z.]+)', title)
        node_id = slug(title)
        if number:
            node_id = slug(title[number.end():]) or node_id
        node_id = node_id.replace('the-', '')
        depths = extract_depths(body)
        title_lower = title.lower()
        gate = CORE_GATES.get(node_id)
        if not gate and 'attention' in title_lower:
            gate = CORE_GATES['self-attention']
        elif not gate and 'linear algebra' in title_lower:
            gate = CORE_GATES['linear-algebra']
        elif not gate and 'embedding' in title_lower:
            gate = CORE_GATES['embeddings']
        elif not gate and 'transformer block' in title_lower:
            gate = CORE_GATES['transformer-block']
        elif not gate and 'architecture families' in title_lower:
            gate = CORE_GATES['transformers']
        elif not gate and 'tokenization' in title_lower:
            gate = CORE_GATES['tokenization']
        elif not gate and 'positional encoding' in title_lower:
            gate = CORE_GATES['positional-encoding']
        elif not gate and 'backpropagation' in title_lower:
            gate = CORE_GATES['backpropagation']
        elif not gate and title_lower == '9.3 rag (retrieval-augmented generation)':
            gate = CORE_GATES['rag']
        elif not gate and 'tool use' in title_lower:
            gate = CORE_GATES['tool-use-function-calling']
        elif not gate and title_lower.startswith('11.1 evaluation'):
            gate = CORE_GATES['evaluation']
        elif not gate and 'agent design' in title_lower:
            gate = CORE_GATES['agent-design']
        if not gate:
            gate = {
                'kind': 'reflection',
                'prompt': f'Prove you can use {title} by choosing the strongest next move.',
                'answer': 'explain',
                'options': ['explain the mechanism and test it', 'repeat the title once', 'skip the destination'],
                'hint': 'Mastery means you can explain a mechanism and predict what changes when an assumption changes.',
            }
        nodes.append({
            'id': node_id,
            'title': title,
            'number': number.group(1) if number else '',
            'summary': depths['L1'],
            'depths': depths,
            'gate': gate,
            'source': str(path.relative_to(ROOT)),
            'position': len(nodes),
        })
    return chapter_name, nodes


def main() -> None:
    part_files = list(VOLUMES.glob('Part*.md'))
    part_files.sort(key=lambda path: int(re.search(r'Part(\d+)', path.stem).group(1)))
    files = part_files + sorted(VOLUMES.glob('AppendixA_*.md'))
    chapters = []
    for chapter_index, path in enumerate(files):
        name, nodes = parse_file(path)
        if not nodes:
            continue
        npc = NPCS[min(chapter_index, len(NPCS) - 1)]
        chapter_id = slug(path.stem)
        chapters.append({
            'id': chapter_id,
            'name': name.replace(' -- ', ' · '),
            'source': str(path.relative_to(ROOT)),
            'npc': {'name': npc[0], 'role': npc[1], 'voice': npc[2]},
            'nodes': nodes,
            'tone': ['foundations', 'blueprint', 'deep-forest', 'brass', 'ember'][chapter_index % 5],
        })
    payload = {
        'version': '1.0.0',
        'title': 'The Broken Signal Campaign',
        'chapters': chapters,
        'nodeCount': sum(len(chapter['nodes']) for chapter in chapters),
    }
    OUT.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    print(f'generated {payload["nodeCount"]} nodes across {len(chapters)} chapters -> {OUT}')


if __name__ == '__main__':
    main()
