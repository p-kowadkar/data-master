"""Local Python exercises for Emberfall. Loaded as source in the game worker."""

import ast
import io
import json
import math
import random
from contextlib import redirect_stdout

# A small language surface keeps error feedback and execution predictable.
ALLOWED = (
    ast.Module, ast.Expr, ast.Assign, ast.Name, ast.Store, ast.Load, ast.Constant,
    ast.Call, ast.For, ast.If, ast.Compare, ast.Eq, ast.NotEq, ast.Gt, ast.GtE,
    ast.Lt, ast.LtE, ast.BinOp, ast.Add, ast.Sub, ast.UnaryOp, ast.USub,
    ast.IfExp, ast.keyword,
)


def check_spell(source, quest):
    if not source.strip():
        return {"error": "Your scroll is blank. Ask me for a hint if you’re stuck."}
    if len(source) > 300:
        return {"error": "Try a shorter spell. This scroll holds 300 characters."}
    if any(char in source for char in "“”‘’"):
        return {"error": "Python needs straight quotes. Try \"spark\" with a quote at each end."}
    try:
        tree = ast.parse(source)
        nodes = list(ast.walk(tree))
        for node in nodes:
            if not isinstance(node, ALLOWED):
                return {"error": "Keep it simple here. Try print, variables, a for loop or an if statement."}
            if isinstance(node, ast.Call) and (
                not isinstance(node.func, ast.Name) or node.func.id not in ("print", "range")
            ):
                return {"error": "Python knows print and range here. Use lowercase print to speak a spell."}
            # Stored back in a loop, a sum could double a word until the page runs out of memory.
            if isinstance(node, ast.Assign) and any(isinstance(part, ast.BinOp) for part in ast.walk(node.value)):
                return {"error": "Put the sum right where you use it. This scroll can’t store one with =."}
        if sum(isinstance(n, ast.For) for n in nodes) > 1:
            return {"error": "One loop will do the trick here."}
        code = compile(tree, "<spell>", "exec")
        tests = {
            "demon": [({}, "demon destructo")],
            "echo": [({"rune": word}, word) for word in ("frost", "ember", "mist")],
            "swarm": [({"count": n}, "\n".join(["spark"] * n)) for n in (3, 2, 4)],
            "floor": [({"heat": n}, "jump" if n >= 5 else "walk") for n in (7, 2, 5, 4, 8)],
            "duel": [({"count": n, "limit": k}, "\n".join("jump" if i >= k else "walk" for i in range(n)))
                     for n, k in ((4, 2), (3, 1), (5, 4), (2, 3))],
        }[quest]
        readings = []
        for values, target in tests:
            out = Scroll()
            with redirect_stdout(out):
                exec(code, {"__builtins__": {"print": print, "range": short_range}, **values})
            spoken = out.getvalue().removesuffix("\n")
            readings.append({"values": values, "spoken": spoken, "target": target})
            if spoken != target:
                break
        return {"readings": readings}
    except IndentationError:
        return {"error": "Indent the spell inside the block by four spaces. Keep else lined up with if."}
    except SyntaxError as error:
        if "unterminated" in error.msg or "closed" in error.msg:
            return {"error": 'Match your quotes and parentheses. Try print("spark") as a pattern.'}
        # Python sometimes adds a guess after a full stop. The first sentence is the part that is always true.
        why = error.msg.split(". ")[0].rstrip(".")
        return {"error": f"Line {error.lineno} needs a fix: {why}. Check quotes, parentheses and colons."}
    except NameError as error:
        return {"error": f"Python thinks {error.name} is a name. Put quotes around spoken words, but leave variable names bare."}
    except (TypeError, ValueError, OverflowError) as error:
        return {"error": str(error)[:140]}


def short_range(*args):
    values = range(*args)
    if len(values) > 12:
        raise ValueError("Keep this loop to twelve turns or fewer.")
    return values


class Scroll(io.StringIO):
    def write(self, value):
        if self.tell() + len(value) > 160:
            raise ValueError("Too many words. Check how often you print the spell.")
        return super().write(value)


# The left and right gems measure brightness from 0 to 1. Traptrix uses
# exclusive OR. Fit the four corners, then test different brightness levels.
LESSONS = [(0, 0, 0), (0, 1, 1), (1, 0, 1), (1, 1, 0)]
TRIALS = [(0.92, 0.86, 0), (0.12, 0.94, 1), (0.88, 0.06, 1), (0.08, 0.13, 0)]
BRIDGE = [
    [(0.82, 0.09), (0.08, 0.17), (0.14, 0.92)],
    [(0.91, 0.85), (0.94, 0.04), (0.09, 0.84)],
    [(0.06, 0.88), (0.90, 0.13), (0.96, 0.93)],
]


def train(hidden):
    """Binary classifier. Batch gradient descent on cross-entropy."""
    if hidden not in range(5):
        raise ValueError("Choose zero to four hidden neurons.")
    rng = random.Random(0)
    layer = [[rng.uniform(-1, 1) for _ in range(3)] for _ in range(hidden)]
    output = [rng.uniform(-1, 1) for _ in range((hidden or 2) + 1)]

    def forward(left, right):
        x = [2 * left - 1, 2 * right - 1, 1]
        features = [math.tanh(dot(w, x)) for w in layer] + [1] if hidden else x
        return x, features, 1 / (1 + math.exp(-dot(output, features)))

    def dot(weights, inputs):
        return sum(w * v for w, v in zip(weights, inputs))

    for _ in range(500):
        grad = [0.0] * len(output)
        back = [[0.0] * 3 for _ in layer]
        for left, right, label in LESSONS:
            x, features, p = forward(left, right)
            error = p - label
            for j, f in enumerate(features):
                grad[j] += error * f
            for j in range(hidden):
                delta = error * output[j] * (1 - features[j] ** 2)
                for i in range(3):
                    back[j][i] += delta * x[i]
        rate = 0.5 / len(LESSONS)
        for j, g in enumerate(grad):
            output[j] -= rate * g
        for j in range(hidden):
            for i in range(3):
                layer[j][i] -= rate * back[j][i]

    def scan(a, b):
        _, features, probability = forward(a, b)
        return {
            "gems": [a, b],
            "signals": features[:-1] if hidden else [],
            "score": probability,
            "trap": probability >= 0.5,
        }

    # Change the safe tile's position on replays without changing the model.
    return {
        "examples": [scan(a, b) for a, b, _ in LESSONS],
        "trials": [dict(scan(a, b), actual=bool(label)) for a, b, label in TRIALS],
        "bridge": [[scan(a, b) for a, b in random.sample(row, len(row))] for row in BRIDGE],
    }
