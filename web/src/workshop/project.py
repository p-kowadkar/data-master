"""Exercise independently authored modules together on a local rescue scenario."""


PROJECT_MODULES = {
    "9.1": ("query", "passages"),
    "9.3": ("notices", "minimum_date"),
    "9.4": ("request", "known", "fresh_id"),
    "9.6": ("guest", "events"),
    "A.4": ("durations", "stale_options"),
    "11.1": ("before", "after", "group_sizes"),
    "A.10": ("tiers", "allowed"),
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

    def prepare(query, routes, minimum, request, known, tiers):
        slot = invoke("9.1", query, [route["key"] for route in routes])
        chosen = routes[slot]
        platform = invoke("9.3", chosen["notices"], minimum)
        # Booking is on the board only when a current platform backs it.
        allowed = ["cite"] if platform is None else ["cite", "reserve"]
        order = invoke("A.10", tiers, allowed)
        ticket = invoke("9.4", request, known, 48) if order == "reserve" else None
        return [chosen["label"], platform, order, ticket]

    routes = [
        {"label": "north ledger", "key": [1, 0], "notices": [[5, True, 4], [4, True, 7]]},
        {"label": "east ledger", "key": [0, 1], "notices": [[3, True, 2], [5, False, 8]]},
    ]

    trials = [
        ("The timeout after the rescue booking",
         lambda: prepare([1, 0], routes, 5, "rescue-47", {"rescue-47": 47},
                         [["reserve", 0.6, 0.9], ["reserve", 0.92, 0.8]]),
         ["north ledger", 4, "reserve", 47]),
        ("No current platform for the second rescue",
         lambda: prepare([0, 1], routes, 5, "rescue-52", {},
                         [["reserve", 0.97, 0.8], ["cite", 0.7, 0.9]]),
         ["east ledger", None, "handoff", None]),
        ("A memory deletion on the rescue ledger",
         lambda: [invoke("9.6", guest, [["Pip", "North"], ["Arin", "South"],
                                      ["Pip", "West"], ["Pip", None]])
                  for guest in ("Pip", "Arin")],
         [None, "South"]),
        ("The surest tier asks for something off the board",
         lambda: invoke("A.10", [["publish", 0.99, 0.5], ["reserve", 0.8, 0.8], ["cite", 0.95, 0.5]],
                        ["cite", "reserve"]),
         "reserve"),
        ("No tier is sure enough to book",
         lambda: invoke("A.10", [["reserve", 0.88, 0.9], ["cite", 0.6, 0.75], ["publish", 0.99, 0.5]],
                        ["cite", "reserve"]),
         "handoff"),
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
