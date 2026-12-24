"""Bellwood Road quests and the limited Python constructs their spells use."""

import ast
import io
from copy import deepcopy

ROAD_CASES = {
    "sign": [
        {"stops": ["inn", "oak", "ford"]}, {"stops": ["mill", "bridge"]},
        {"stops": ["camp"]}, {"stops": ["brook", "bend", "pine", "gate"]},
    ],
    "tree": [
        {"owners": {"fox": "Nia", "owl": "Pip"}, "tag": "owl"},
        {"owners": {"fox": "Pip", "owl": "Nia"}, "tag": "owl"},
        {"owners": {"owl": "Nia", "hare": "Ivo"}, "tag": "hare"},
    ],
    "lamps": [
        {"lamps": [1, 3, 2, 5], "limit": 3},
        {"lamps": [], "limit": 3},
        {"lamps": [3, 4], "limit": 3},
        {"lamps": [4, 5, 1, 8, 2], "limit": 5},
    ],
    "fare": [{"passengers": n} for n in (4, 0, 1, 6)],
    "toll": [
        {"arrivals": ["fox", "owl", "fox"], "fares": {"fox": 3, "owl": 9}},
        {"arrivals": ["owl", "owl", "owl"], "fares": {"owl": 1, "fox": 5}},
        {"arrivals": ["mist", "fox"], "fares": {"fox": 4}},
        {"arrivals": [], "fares": {"fox": 3}},
        {"arrivals": ["ash", "mist", "ash", "oak"], "fares": {"ash": 0, "oak": 7}},
        {"arrivals": ["ram", "moth", "ram", "yak", "moth"], "fares": {"ram": 4, "yak": 11, "moth": 2}},
    ],
    "bakery": [
        {"arrivals": ["fox", "owl", "fox"], "fares": {"fox": 3, "owl": 9}},
        {"arrivals": ["hare", "hare", "mist", "lynx"], "fares": {"hare": 2, "lynx": 7}},
        {"arrivals": [], "fares": {"fox": 6}},
        {"arrivals": ["pine", "ash", "ash", "pine", "fox"], "fares": {"pine": 0, "ash": 3, "owl": 4}},
    ],
}
FUNCTIONS = {"fare": ("fare", ["passengers"]), "toll": ("toll", ["arrivals", "fares"]),
             "bakery": ("toll", ["arrivals", "fares"])}
BASE = (ast.Module, ast.Expr, ast.Name, ast.Load, ast.Store, ast.Constant, ast.Call,
        ast.Assign, ast.BinOp, ast.Add, ast.Sub, ast.UnaryOp, ast.USub)
EXTRAS = {
    "sign": (ast.Subscript, ast.List),
    "tree": (ast.Subscript, ast.Dict),
    "lamps": (ast.For, ast.If, ast.Compare, ast.Lt, ast.LtE, ast.Gt, ast.GtE,
              ast.Eq, ast.NotEq, ast.AugAssign, ast.Subscript, ast.List),
    "fare": (ast.FunctionDef, ast.arguments, ast.arg, ast.Return, ast.Mult, ast.If,
             ast.Compare, ast.Eq, ast.NotEq, ast.Lt, ast.LtE, ast.Gt, ast.GtE),
    "toll": (ast.For, ast.If, ast.Compare, ast.In, ast.NotIn, ast.Eq, ast.NotEq,
             ast.BoolOp, ast.And, ast.Or, ast.AugAssign, ast.Subscript, ast.Dict,
             ast.Set, ast.List, ast.Attribute, ast.Continue, ast.FunctionDef,
             ast.arguments, ast.arg, ast.Return),
}
EXTRAS["bakery"] = EXTRAS["toll"]


def expected(quest, values):
    if quest == "sign":
        return values["stops"][-1]
    if quest == "tree":
        return values["owners"][values["tag"]]
    if quest == "lamps":
        return "\n".join("oil" for light in values["lamps"] if light < values["limit"])
    if quest == "fare":
        return 2 * values["passengers"] + 1
    tags = values["arrivals"]
    if quest == "toll":
        tags = dict.fromkeys(tags)
    return sum(values["fares"].get(tag, 0) for tag in tags)


def validate_spell(tree, quest):
    nodes = list(ast.walk(tree))
    if not tree.body:
        raise ValueError("Your scroll needs a spell.")
    if len(nodes) > 220 or sum(isinstance(node, ast.For) for node in nodes) > 1:
        raise ValueError("Keep this spell to one loop and a few moves.")
    if quest in FUNCTIONS:
        name, args = FUNCTIONS[quest]
        if len(tree.body) != 1 or not isinstance(tree.body[0], ast.FunctionDef):
            raise ValueError(f"Keep one function named {name} on this scroll.")
        fn = tree.body[0]
        if (sum(isinstance(node, ast.FunctionDef) for node in nodes) != 1
            or fn.name != name or [arg.arg for arg in fn.args.args] != args
            or fn.args.posonlyargs or fn.args.vararg or fn.args.kwonlyargs or fn.args.kwarg
            or fn.args.defaults or fn.returns or fn.decorator_list):
            raise ValueError(f"Keep the header def {name}({', '.join(args)}):")
    for node in nodes:
        if not isinstance(node, BASE + EXTRAS[quest]):
            raise ValueError("That move is outside this spellbook. Ask Sage for a move that works here.")
        if isinstance(node, ast.Name) and node.id.startswith("_"):
            raise ValueError("Start variable names with a letter in this spell.")
        if isinstance(node, ast.For) and not isinstance(node.target, ast.Name):
            raise ValueError("Give each item in the loop a single name.")
        if isinstance(node, ast.AugAssign) and not isinstance(node.target, ast.Name):
            raise ValueError("Add to a named total, such as total += 2.")
        if isinstance(node, ast.Call):
            if isinstance(node.func, ast.Name) and node.func.id in {"print", "len", "set"}:
                continue
            if isinstance(node.func, ast.Attribute) and node.func.attr in {"add", "get"}:
                continue
            raise ValueError("Use the calls shown by Sage. You can ask for a worked spell.")
        if isinstance(node, ast.Attribute) and node.attr not in {"add", "get"}:
            raise ValueError("The toll scroll knows set.add() and dictionary.get().")
        if isinstance(node, ast.Constant):
            value = node.value
            if (type(value) is int and abs(value) <= 10000
                or type(value) is str and len(value) <= 80 or isinstance(value, bool) or value is None):
                continue
            raise ValueError("Keep numbers and quoted words short.")


class RoadOperations(ast.NodeTransformer):
    """Bound arithmetic and capture an optional running toll total."""

    def __init__(self, trace):
        self.trace = trace

    def visit_BinOp(self, node):
        self.generic_visit(node)
        return ast.copy_location(self.arithmetic(node.op, node.left, node.right), node)

    def visit_AugAssign(self, node):
        self.generic_visit(node)
        value = self.arithmetic(node.op, ast.Name(node.target.id, ast.Load()), node.value)
        return ast.copy_location(ast.Assign(targets=[node.target], value=value), node)

    @staticmethod
    def arithmetic(op, left, right):
        return ast.Call(ast.Name("__calculate", ast.Load()),
                        [ast.Constant(type(op).__name__), left, right], [])

    def visit_For(self, node):
        self.generic_visit(node)
        if self.trace:
            trace = ast.parse(f"__trace({node.target.id}, __locals())").body
            node.body = [ast.Try(body=node.body, handlers=[], orelse=[], finalbody=trace)]
        return node


def calculate(operator, left, right):
    if operator == "Add" and type(left) is type(right) is str and len(left) + len(right) <= 150:
        return left + right
    if type(left) is type(right) is int and -10000 <= left <= 10000 and -10000 <= right <= 10000:
        if operator == "Add":
            return left + right
        if operator == "Sub":
            return left - right
        return left * right
    raise ValueError("Try arithmetic with small whole numbers, or join two short strings with +.")


def check_road(source, quest, case=None):
    if not source.strip() or len(source) > 420:
        return {"error": "The spell needs between 1 and 420 characters."}
    try:
        tree = ast.parse(source)
        validate_spell(tree, quest)
        tree = ast.fix_missing_locations(RoadOperations(quest in {"toll", "bakery"}).visit(tree))
        compiled = compile(tree, "<bellwood>", "exec")
    except SyntaxError as error:
        return {"error": f"Line {error.lineno}: {error.msg}. Check the brackets and indentation."}
    except ValueError as error:
        return {"error": str(error)}

    readings = []
    cases = ROAD_CASES[quest]
    if isinstance(case, int) and 0 <= case < len(cases):
        cases = [cases[case]]
    for values in cases:
        args = deepcopy(values)
        out = io.StringIO()
        trace = []

        def speak(*words):
            line = " ".join(str(word) for word in words)
            if out.tell() + len(line) > 160:
                raise ValueError("The scroll holds only a few words. Check what the loop prints.")
            print(line, file=out)

        def trace_total(tag, scope):
            total = scope.get("total")
            if isinstance(tag, str) and type(total) is int and len(trace) < 16:
                trace.append({"tag": tag, "total": total})

        builtins = {"print": speak, "len": len, "set": set, "__trace": trace_total,
                    "__locals": locals, "__calculate": calculate}
        scope = {"__builtins__": builtins}
        is_function = quest in FUNCTIONS
        if not is_function:
            scope.update(args)
        target = expected(quest, values)
        row = {"values": values, "target": target, "spoken": "", "actual": None, "trace": trace, "ok": False}
        try:
            exec(compiled, scope)
            if is_function:
                name, params = FUNCTIONS[quest]
                actual = scope[name](*(args[param] for param in params))
            else:
                actual = out.getvalue().removesuffix("\n")
            row["ok"] = type(actual) is type(target) and actual == target
            if actual is None or type(actual) in (str, bool) or type(actual) is int and abs(actual) <= 10000:
                row["actual"] = actual
            else:
                row["issue"] = "The keeper takes a small whole number. Check what your spell returns."
        except IndexError:
            row["issue"] = "There’s no stop at that index. The first stop is [0], and [-1] looks from the end."
        except KeyError as error:
            pool = values.get("owners", values.get("fares", {}))
            keys = ", ".join(pool) or "none"
            row["issue"] = f"The key {str(error)[:60]} is missing. This ledger contains: {keys}."
        except NameError as error:
            row["issue"] = f"Sage can’t find {error.name}. Check the variable names on the scroll."
        except (ValueError, TypeError, OverflowError, AttributeError) as error:
            row["issue"] = str(error)[:150]
        row["spoken"] = out.getvalue().removesuffix("\n")
        readings.append(row)
        if not row["ok"]:
            break
    return {"roadReadings": readings}
