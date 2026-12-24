"""Exercise independently authored modules together on a local rescue scenario."""


PROJECT_MODULES = {
    "9.1": ("query", "passages"),
    "9.3": ("notices", "minimum_date"),
    "9.4": ("request", "known", "fresh_id"),
    "9.6": ("guest", "events"),
    "A.4": ("durations", "stale_options"),
    "11.1": ("before", "after", "group_sizes"),
    "A.10": ("calls", "allowed", "budget"),
}


def run_apprentice(spells, compile_solution, call_solution, matches, describe):
    programs = {}
    for key, parameters in PROJECT_MODULES.items():
        try:
            programs[key] = compile_solution(spells.get(key, ""), list(parameters))
        except (SyntaxError, ValueError, TypeError, OverflowError) as err:
            return {"error": f"Module {key}: {err}"}

    def invoke(key, *args):
        return call_solution(programs[key], args)

    def prepare(query, routes, minimum, request, known):
        slot = invoke("9.1", query, [route["key"] for route in routes])
        chosen = routes[slot]
        platform = invoke("9.3", chosen["notices"], minimum)
        calls = ["cite"] if platform is None else ["cite", "reserve"]
        accepted, reason = invoke("A.10", calls, ["cite", "reserve"], 2)
        ticket = None
        if "reserve" in accepted:
            ticket = invoke("9.4", request, known, 48)
        return [chosen["label"], platform, ticket, reason]

    routes = [
        {"label": "north ledger", "key": [1, 0], "notices": [[5, True, 4], [4, True, 7]]},
        {"label": "east ledger", "key": [0, 1], "notices": [[3, True, 2], [5, False, 8]]},
    ]

    trials = [
        ("The timeout after the rescue booking",
         lambda: prepare([1, 0], routes, 5, "rescue-47", {"rescue-47": 47}),
         ["north ledger", 4, 47, "complete"]),
        ("No current platform for the second rescue",
         lambda: prepare([0, 1], routes, 5, "rescue-52", {}),
         ["east ledger", None, None, "complete"]),
        ("A memory deletion on the rescue ledger",
         lambda: [invoke("9.6", guest, [["Pip", "North"], ["Arin", "South"],
                                      ["Pip", "West"], ["Pip", None]])
                  for guest in ("Pip", "Arin")],
         [None, "South"]),
        ("An unapproved message arrives between approved calls",
         lambda: invoke("A.10", ["cite", "publish", "reserve"], ["cite", "reserve"], 3),
         [["cite"], "blocked"]),
        ("The western scout might be stale",
         lambda: invoke("A.4", [2, 4, 2], [0, 2]), 7),
        ("An average hides losses at the outer docks",
         lambda: invoke("11.1", [80, 14, 6], [82, 17, 1], [90, 25, 12]), [2]),
    ]
    checks = []
    for title, execute, expected in trials:
        try:
            observed = execute()
            checks.append({"title": title, "ok": matches(observed, expected),
                           "actual": describe(observed), "expected": describe(expected)})
        except (ArithmeticError, IndexError, KeyError, NameError, TypeError, ValueError, RuntimeError, AttributeError) as error:
            checks.append({"title": title, "ok": False, "error": str(error)[:180]})
    return {"projectChecks": checks}
