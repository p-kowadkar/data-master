"""Evaluate the Workshop's bounded Python exercises in the local browser worker."""

import ast
import copy
import math
import operator
import re
import sys


SYNTAX = (
    ast.Module, ast.FunctionDef, ast.arguments, ast.arg, ast.Return, ast.Pass,
    ast.Assign, ast.AugAssign, ast.Expr, ast.Name, ast.Load, ast.Store, ast.Constant,
    ast.If, ast.For, ast.While, ast.Break, ast.Continue, ast.IfExp, ast.Subscript,
    ast.Slice, ast.List, ast.Tuple, ast.Dict, ast.Set, ast.ListComp, ast.SetComp,
    ast.DictComp, ast.GeneratorExp, ast.comprehension, ast.Starred, ast.Call,
    ast.JoinedStr, ast.FormattedValue,
    ast.Attribute, ast.keyword, ast.BinOp, ast.UnaryOp, ast.BoolOp, ast.Compare,
    ast.Add, ast.Sub, ast.Mult, ast.Div, ast.FloorDiv, ast.Mod, ast.Pow,
    ast.BitOr, ast.BitAnd, ast.BitXor,
    ast.UAdd, ast.USub, ast.Not, ast.And, ast.Or, ast.Eq, ast.NotEq, ast.Is,
    ast.IsNot, ast.In, ast.NotIn, ast.Gt, ast.GtE, ast.Lt, ast.LtE,
)
METHODS = {"add", "append", "count", "discard", "get", "index", "items", "join", "keys",
           "split", "startswith", "strip", "values", "copy", "pop", "sort", "reverse", "insert",
           "union", "intersection", "difference", "update"}
# A width can ask for gigabytes of padding, so an f-string takes only short, fixed formats.
FORMAT = re.compile(r"[<>^]?\d{0,2},?(\.\d)?[dfg%]?")
OPERATIONS = {
    "Add": operator.add, "Sub": operator.sub, "Mult": operator.mul, "Div": operator.truediv,
    "FloorDiv": operator.floordiv, "Mod": operator.mod, "Pow": operator.pow,
    "BitOr": operator.or_, "BitAnd": operator.and_, "BitXor": operator.xor,
}
SETS = (set, frozenset, type({}.keys()), type({}.items()))
FILENAME = "<workshop>"
COPIED = (bool, int, float, str, list, tuple, dict)


def bounded_range(*args):
    result = range(*args)
    if len(result) > 500:
        raise ValueError("Use a range of at most 500 entries for the small Workshop fixtures.")
    return result


def calculate(name, left, right):
    sets = name in {"Sub", "BitOr", "BitAnd", "BitXor"} and type(left) in SETS and type(right) in SETS
    if sets or name == "BitOr" and type(left) is dict and type(right) is dict:
        result = OPERATIONS[name](left, right)
        if len(result) > 4096:
            raise ValueError("Keep combined sequences under 4,096 entries.")
        return result
    if not all(type(value) in {float, int, bool, str, list, tuple} for value in (left, right)):
        raise ValueError("Use numbers, lists or strings in arithmetic.")
    if name == "Pow":
        if not isinstance(right, (int, float)) or abs(right) > 64:
            raise ValueError("Use an exponent between -64 and 64.")
        if not isinstance(left, (int, float)) or abs(left) > 1e9:
            raise ValueError("Use a smaller base for this power.")
    if name in {"Add", "Mult", "Mod"} and any(isinstance(value, (str, list, tuple)) for value in (left, right)):
        if name == "Mult":
            repeat = left if isinstance(left, int) else right
            sequence = right if isinstance(left, int) else left
            if not isinstance(repeat, int) or not isinstance(sequence, (str, list, tuple)) or repeat > 4096 or len(sequence) * max(0, repeat) > 4096:
                raise ValueError("Keep repeated sequences under 4,096 entries.")
        if name == "Add" and isinstance(left, (str, list, tuple)) and isinstance(right, type(left)):
            if len(left) + len(right) > 4096:
                raise ValueError("Keep combined sequences under 4,096 entries.")
        if name == "Mod":
            raise ValueError("Use modulo for numbers and join for text.")
    result = OPERATIONS[name](left, right)
    if isinstance(result, (int, float)) and abs(result) > 1e100:
        raise ValueError("This exercise uses small values. Check the scale of the result.")
    return result


def augment(name, container, key, value):
    """`totals[k] += cost`, with the same limits as the rest of the arithmetic."""
    if type(container) not in (list, dict):
        raise ValueError("Change an item of a list or a dictionary.")
    container[key] = calculate(name, container[key], value)


def update(target, /, *others, **named):
    """`totals.update(extra)`, with the same ceiling as joining lists."""
    if type(target) not in (dict, set):
        raise ValueError("Use update on a dictionary or a set.")
    target.update(*others, **named)
    if len(target) > 4096:
        raise ValueError("Keep combined sequences under 4,096 entries.")


def bounded(text):
    """The same ceiling for an f-string as for joining with +."""
    if len(text) > 4096:
        raise ValueError("Keep combined sequences under 4,096 entries.")
    return text


BUILTINS = {
    "abs": abs, "all": all, "any": any, "bool": bool, "ceil": math.ceil, "dict": dict,
    "enumerate": enumerate, "exp": math.exp, "float": float, "int": int, "len": len,
    "list": list, "log": math.log, "max": max, "min": min, "range": bounded_range,
    "reversed": reversed, "round": round, "set": set, "sorted": sorted, "sqrt": math.sqrt,
    "str": str, "sum": sum, "tanh": math.tanh, "tuple": tuple, "zip": zip,
    "type": lambda value: type(value),
}


class BindArithmetic(ast.NodeTransformer):
    def visit_BinOp(self, node):
        self.generic_visit(node)
        return ast.copy_location(self.build_call(node.op, node.left, node.right), node)

    def visit_AugAssign(self, node):
        self.generic_visit(node)
        target = node.target
        if isinstance(target, ast.Subscript) and not any(isinstance(part, ast.Slice) for part in ast.walk(target.slice)):
            # One call, so the list and the position are each worked out only once.
            name = ast.Constant(type(node.op).__name__)
            call = ast.Call(ast.Name("_augment", ast.Load()), [name, target.value, target.slice, node.value], [])
            return ast.copy_location(ast.Expr(call), node)
        if not isinstance(target, ast.Name):
            raise ValueError("Use an ordinary assignment when changing a slice.")
        operand = ast.Name(node.target.id, ast.Load())
        expression = self.build_call(node.op, operand, node.value)
        return ast.copy_location(ast.Assign(targets=[node.target], value=expression), node)

    def visit_Call(self, node):
        self.generic_visit(node)
        if isinstance(node.func, ast.Attribute) and node.func.attr == "update":
            call = ast.Call(ast.Name("_update", ast.Load()), [node.func.value, *node.args], node.keywords)
            return ast.copy_location(call, node)
        return node

    def visit_JoinedStr(self, node):
        node.values = [self.visit(part) for part in node.values]
        return ast.copy_location(ast.Call(ast.Name("_bounded", ast.Load()), [node], []), node)

    def visit_FormattedValue(self, node):
        # The format after the colon has to stay as it is, so only the value is rewritten.
        node.value = self.visit(node.value)
        return node

    @staticmethod
    def build_call(operator_node, left, right):
        name = ast.Constant(type(operator_node).__name__)
        return ast.Call(ast.Name("_calculate", ast.Load()), [name, left, right], [])


def compile_solution(source, parameters):
    if len(source) > 3600:
        raise ValueError("Use a shorter function for this scroll.")
    tree = ast.parse(source)
    names = list(ast.walk(tree))
    if not tree.body or len(tree.body) != 1 or not isinstance(tree.body[0], ast.FunctionDef):
        raise ValueError("Keep one solve function at the top level.")
    fn = tree.body[0]
    args = fn.args
    if (fn.name != "solve" or fn.decorator_list or fn.returns
        or [arg.arg for arg in args.args] != parameters or args.posonlyargs
        or args.kwonlyargs or args.defaults or args.vararg or args.kwarg
        or any(arg.annotation is not None for arg in args.args)):
        raise ValueError("Keep the header def solve(" + ", ".join(parameters) + "):")
    if len(names) > 650 or sum(isinstance(node, ast.FunctionDef) for node in names) != 1:
        raise ValueError("Try a smaller solution with a single function.")
    for node in names:
        if not isinstance(node, SYNTAX):
            raise ValueError("The Workshop supports functions, loops, conditions and comprehensions with built-in helpers.")
        if isinstance(node, ast.Name) and node.id.startswith("_") and node.id != "_":
            raise ValueError("Start variable names with a letter.")
        if isinstance(node, ast.Attribute) and node.attr not in METHODS:
            raise ValueError("Use the string, list, set and dictionary methods shown in the scroll.")
        if isinstance(node, ast.Call):
            target = node.func
            if isinstance(target, ast.Name) and target.id in BUILTINS:
                continue
            if isinstance(target, ast.Attribute):
                if target.attr in METHODS:
                    continue
                raise ValueError("Use the string, list, set and dictionary methods shown in the scroll.")
            if isinstance(target, ast.Name) and target.id != "solve":
                raise ValueError("There is no " + target.id + " here. Use a helper such as len, sum, zip, sorted or log.")
            raise ValueError("Call a supported helper such as len, sum, zip or exp. The solve function cannot call itself.")
        if isinstance(node, ast.FormattedValue) and node.format_spec:
            parts = node.format_spec.values
            if not (all(isinstance(part, ast.Constant) for part in parts)
                    and FORMAT.fullmatch("".join(part.value for part in parts))):
                raise ValueError("Use a short format in an f-string, such as :.2f or :>8.")
        if isinstance(node, ast.Constant):
            value = node.value
            if type(value) in {int, float} and (not math.isfinite(value) or abs(value) > 1e9):
                raise ValueError("Keep literal numbers under one billion.")
            if type(value) is str and len(value) > 200:
                raise ValueError("Use shorter strings in this exercise.")
            if value is not None and type(value) not in {int, float, str, bool}:
                raise ValueError("Use ordinary text or numbers in the Workshop.")
    return compile(ast.fix_missing_locations(BindArithmetic().visit(tree)), FILENAME, "exec")


def matches(actual, expected, depth=0):
    if depth > 12:
        return False
    if type(expected) is bool or expected is None:
        return actual is expected
    if type(expected) in (int, float):
        return type(actual) in (int, float) and math.isclose(actual, expected, rel_tol=1e-7, abs_tol=1e-8)
    if isinstance(expected, list):
        return (isinstance(actual, (tuple, list)) and len(actual) == len(expected)
                and all(matches(a, b, depth + 1) for a, b in zip(actual, expected)))
    if isinstance(expected, dict):
        return (type(actual) is dict and actual.keys() == expected.keys()
                and all(matches(actual[key], expected[key], depth + 1) for key in expected))
    return type(actual) is str and actual == expected


def describe(value, depth=0):
    if depth > 3:
        return "…"
    if type(value) in (list, tuple):
        parts = [describe(item, depth + 1) for item in value[:8]]
        return "[" + ", ".join(parts) + (", …" if len(value) > 8 else "") + "]"
    if type(value) is dict:
        parts = []
        for i, (key, item) in enumerate(value.items()):
            if i == 8:
                parts.append("…")
                break
            parts.append(describe(key, depth + 1) + ": " + describe(item, depth + 1))
        return "{" + ", ".join(parts) + "}"
    if type(value) in (str, bool, int, float) or value is None:
        return repr(value)[:180]
    return "A value of type " + type(value).__name__


def holds_set(value, depth=0):
    """A set has no order, so a replay that listed one would describe an order the spell never chose."""
    if type(value) in (set, frozenset):
        return True
    if depth >= 4 or type(value) not in (list, tuple, dict):
        return False
    items = list(value.values() if type(value) is dict else value)[:64]
    return any(holds_set(item, depth + 1) for item in items)


def plain(value, depth=0):
    """A bounded, JSON-safe copy of an answer, so a replay can draw it without reading Python's printout.

    A range, set or other value that cannot be copied comes back as None inside a list.
    """
    if value is None or type(value) is bool:
        return value
    if type(value) is int:
        return value if abs(value) <= 10**12 else float(value)
    if type(value) is float:
        return value if math.isfinite(value) else str(value)
    if type(value) is str:
        return value[:200]
    if depth >= 4:
        return None
    if type(value) in (list, tuple):
        return [plain(item, depth + 1) for item in value[:64]]
    if type(value) is dict:
        return {str(key)[:60]: plain(item, depth + 1) for key, item in list(value.items())[:64]}
    return None


def call_solution(program, args):
    budget = 6000

    def tick(frame, event, arg):
        nonlocal budget
        if frame.f_code.co_filename != FILENAME:
            return None
        budget -= 1
        if budget < 0:
            raise RuntimeError("The spell ran too many steps. Check where your loops stop.")
        return tick

    scope = {"__builtins__": BUILTINS, "_calculate": calculate, "_augment": augment, "_bounded": bounded,
             "_update": update}
    exec(program, scope)
    previous_trace = sys.gettrace()
    try:
        sys.settrace(tick)
        return scope["solve"](*copy.deepcopy(args))
    finally:
        sys.settrace(previous_trace)


def explain_syntax(error, source):
    """Point at the line Python could not read and suggest the likely change."""
    lines = source.split("\n")
    number = min(error.lineno or 1, len(lines))
    code = lines[number - 1].strip()
    message = error.msg
    owner = re.search(r"expected an indented block after .* on line (\d+)", message)
    if "invalid character" in message or "invalid non-printable" in message:
        advice = "Swap the unusual character for a plain one. Curly quotes are a common cause."
    elif "&&" in code or "||" in code or re.search(r"!(?!=)", code):
        advice = "Python spells these out as and, or and not."
    elif re.match(r"else\s+if\b", code):
        advice = "Python joins else if into one word, elif."
    elif message == "expected ':'":
        advice = "End the line with a colon."
    elif "Maybe you meant '=='" in message:
        advice = "Use == to compare two values. A single = gives a name its value."
    elif "was never closed" in message:
        advice = f"Close the {message[1]} that opens here."
    elif message.startswith("unmatched"):
        advice = f"Remove the extra {message[-2]} or open it earlier."
    elif "unterminated string" in message:
        advice = "Close the quote that opens here."
    elif owner and int(owner[1]) == number:
        advice = "Add a line under it, indented four more spaces."
    elif owner:
        advice = f"Indent it four spaces more than line {owner[1]}."
    elif isinstance(error, IndentationError):
        advice = "Line up its first letter with the lines around it, using spaces."
    elif word := re.search(r"Did you mean '(\w+)'", message):
        advice = f"Did you mean {word[1]}?"
    elif message.startswith("invalid syntax"):
        advice = "Look for a missing or misspelled word, or a missing symbol such as + or >."
    else:
        advice = f"Python says {message}."
    shown = f", “{code[:60]}”" if code else ""
    return f"Python stopped at line {number}{shown}. {advice}"


def explain_failure(error):
    """Python reports a missing key as the bare key, which says nothing on its own."""
    if isinstance(error, KeyError) and error.args and error.args[0] != "pop from an empty set":
        return f"There is no key {repr(error.args[0])[:120]} in that dictionary."
    return str(error)[:180] or type(error).__name__


def check_workshop(source, parameters, cases):
    try:
        program = compile_solution(source, parameters)
    except SyntaxError as error:
        return {"error": explain_syntax(error, source)}
    except (ValueError, TypeError, OverflowError) as error:
        return {"error": str(error)[:180]}

    check_results = []
    for args, expected in cases:
        try:
            actual = call_solution(program, args)
            ok = matches(actual, expected)
            result = {"ok": ok, "actual": describe(actual)[:280]}
            # Leave the value out when it cannot be copied, so only a real None reads as "nothing sent".
            if actual is None or type(actual) in COPIED and not holds_set(actual):
                result["value"] = plain(actual)
            check_results.append(result)
        except (ArithmeticError, IndexError, KeyError, NameError, TypeError, ValueError, RuntimeError, AttributeError) as error:
            check_results.append({"ok": False, "error": explain_failure(error)})

    return {"checks": check_results}
