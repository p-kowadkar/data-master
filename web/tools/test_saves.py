"""Load saves that older builds wrote, and odd or blocked ones, in a real browser.

Old story progress has to open at the right place with its clears kept, a boss or the finale left part
way has to resume, the first build's Emberfall count has to import, and no stored value or blocked
storage may blank a screen or lose what the player has just done. The keyboard may not get lost either,
on the few buttons that go away or dim when they are pressed.

Needs the dev server on http://localhost:5173, Playwright for Python and Microsoft Edge.
    python -B tools/test_saves.py [part of a check's name ...]
ATLAS_URL points it at another server.
"""

import json
import sys
import time

from play_repairs import M, URL, chain
from play_story import STORY
from spell_results import WEB, load_scrolls

CAMPAIGN, JOURNEY, EMBERFALL = "aiatlas:campaign:v1", "aiatlas:journey:v2", "aiatlas:emberfall:v1"
WORKSHOP, EXPEDITIONS = "aiatlas:workshop:v1", "aiatlas:expeditions:v1"
CHAPTERS, GATES = "aiatlas:expedition", "aiatlas:gate-attempts"
KEYS = [CAMPAIGN, JOURNEY, EMBERFALL, WORKSHOP, EXPEDITIONS, CHAPTERS, GATES]
SESSION = ["aiatlas:viewed", "aiatlas:trial-assistance"]
REGIONS = [*map(str, range(12)), "A", "12"]
PROLOGUE = ["demon", "echo", "swarm", "floor", "ward"]
# A lesson whose scroll takes the Workshop's own signature, so a verified spell carries into the story.
CARRIES = "0.3"
# Workshop scrolls that changed what they ask, with the header a pass for the old question was written to.
RETIRED = {"11.4": "def solve(events):", "11.5": "def solve(sources, start):", "A.8": "def solve(events):",
           "A.9": "def solve(reports, minimum_date):", "A.10": "def solve(calls, allowed, budget):"}
# The same headers laid out other ways. Python read each as the old question, so it passed back then.
LAID_OUT = {"11.4": "def solve(events,):", "11.5": "def solve(\n    sources,\n    start,\n):",
            "A.8": "def solve(events  # the log\n):", "A.9": "def solve(reports, minimum_date\\\n):",
            "A.10": "def \\\nsolve(calls, allowed, budget):"}
DAY = 86_400_000
DESK = {"width": 1280, "height": 800}
# What Edge does with cookies blocked: even touching the property throws.
BLOCKED = """for (const name of ['localStorage', 'sessionStorage'])
  Object.defineProperty(window, name, { configurable: true,
    get() { throw new DOMException('Storage is blocked', 'SecurityError'); } });"""
FULL = "Storage.prototype.setItem = () => { throw new DOMException('Storage is full', 'QuotaExceededError'); };"
# Every lesson starts a Python worker. Checks that never cast a spell load several times faster without it.
STILL = "window.Worker = class { postMessage() {} terminate() {} };"


class Text(str):
    """A stored value written exactly as given, for broken JSON."""


class Stop(Exception):
    pass


def workshop_solution(key):
    """The Workshop's own worked answer. Its cases can ask more than the story's answer handles."""
    for line in (WEB / "src" / "workshop" / "exercises.txt").read_text(encoding="utf-8").splitlines():
        if line.startswith(key + "|"):
            _, signature, _, body, _ = line.split("|")
            return "def solve(" + signature + "):\n" + "\n".join("    " + row for row in body.split("\\n"))
    raise KeyError(key)


def passed(code):
    """A Workshop record the way a verified run writes it."""
    return {"code": code, "solved": True, "revealed": False, "verifiedCode": code,
            "verifiedAt": "2026-12-24T10:00:00.000Z"}


class Game:
    def __init__(self, browser, init=None):
        self.context = browser.new_context(viewport=DESK)
        self.context.set_default_timeout(20000)
        if init:
            self.context.add_init_script(init)
        self.page = self.context.new_page()
        self.errors, self.problems = [], []
        self.page.on("pageerror", lambda e: self.errors.append(str(e).splitlines()[0][:130]))

    def need(self, ok, problem):
        if not ok:
            self.problems.append(problem)

    def flush(self, what):
        self.problems += [f"{what}: crashed with {e}" for e in dict.fromkeys(self.errors)][:2]
        self.errors.clear()

    def seed(self, local=None, session=None, at=""):
        """Writes storage from a page that runs none of the game, then loads the game cold."""
        self.page.goto(URL + "wand.svg")
        raw = [{k: v if isinstance(v, Text) else json.dumps(v) for k, v in (store or {}).items()}
               for store in (local, session)]
        self.page.evaluate("""([local, session]) => {
          localStorage.clear(); sessionStorage.clear();
          for (const [key, value] of Object.entries(local)) localStorage.setItem(key, value);
          for (const [key, value] of Object.entries(session)) sessionStorage.setItem(key, value);
        }""", raw)
        self.page.goto(URL + at)

    def stored(self, key):
        return json.loads(self.page.evaluate("key => localStorage.getItem(key)", key) or "null")

    def hash(self, value):
        self.page.evaluate("value => { location.hash = value; }", value)

    def button(self, name):
        return self.page.get_by_role("button", name=name)

    def press(self, name):
        """Presses a button with the keyboard alone."""
        self.button(name).focus()
        self.page.keyboard.press("Enter")

    def keyboard_on(self, words, what):
        self.page.wait_for_timeout(200)  # it moves after the paint
        found = self.page.evaluate(
            "document.activeElement === document.body ? 'nothing' : document.activeElement.innerText")
        self.need(words in found, f"{what}: the keyboard is on {found[:60]!r}")

    def wait(self, selector):
        """Waits for a screen, and gives up at once if the game has crashed."""
        end = time.monotonic() + 20
        while not self.page.locator(selector).count():
            if self.errors or time.monotonic() > end:
                raise Stop(f"{selector} never appeared")
            self.page.wait_for_timeout(50)
        self.page.wait_for_timeout(50)  # effects run after the paint, and can still take it down
        if self.errors:
            raise Stop(f"{selector} went down")

    def opened(self, lesson):
        self.wait("main[data-lesson] .quest-hud")
        found = self.page.locator("main[data-lesson]").get_attribute("data-lesson")
        self.need(found == lesson, f"opened {found}, not {lesson}")

    def scroll(self):
        begin = self.button("Begin the encounter")
        if begin.count():
            begin.click()
        self.wait(M + "textarea")
        return self.page.locator(M + "textarea").input_value()

    def holds(self, code, what):
        found = self.scroll()
        self.need(found == code, f"{what}: the scroll holds {found[:70]!r}")

    def journal(self):
        self.page.locator(M + ".quest-hud button", has_text="Journal").click()
        self.wait(".world-board")
        text = self.page.locator(".world-board").inner_text()
        self.button("Close journal").click()
        return text

    def cast(self, code):
        self.page.locator(M + "textarea").fill(code)
        self.page.locator(M + "form .cast-btn").click()
        self.page.locator(M + ".quest-clear").wait_for(timeout=40000)

    def library_and_back(self):
        self.button("Study this lesson").click()
        self.wait(".academy-header")
        self.button("Return to the game").click()
        self.wait("main[data-lesson] .quest-hud")

    def reopen(self, save):
        """Swaps the campaign save while the Library is up, then comes back, which remounts the campaign."""
        self.hash("library")
        self.wait(".academy-header")
        self.page.evaluate("([key, value]) => localStorage.setItem(key, value)", [CAMPAIGN, json.dumps(save)])
        self.hash("campaign")
        self.wait("main[data-lesson] .quest-hud")

    def coast(self):
        self.hash("")
        self.wait("main.emberfall .quest-hud")
        self.button("Spellbook").click()
        self.button("Explore the Attention Route").click()
        self.wait(".expedition-start:not([disabled])")

    def tour(self):
        """Opens every screen once. Any of them going down stops it."""
        self.wait("main.emberfall .quest-hud h1")
        self.button("Spellbook").click()
        self.wait("#book-title")
        self.button("Close spellbook").click()
        self.hash("campaign")
        self.wait("main[data-lesson] .quest-hud")
        self.journal()
        self.hash("library")
        self.wait(".library-region button")
        self.page.locator(".library-region button").first.click()
        self.wait(".depth-viewer")
        for place, shows in (("workshop", ".atlas-workshop .library-region"), ("workshop/0.3", "#workshop-code"),
                             ("workshop/patrols", ".apprentice-modules"), ("workshop/apprentice", ".apprentice-modules"),
                             ("expeditions", ".voyage-map")):
            self.hash(place)
            self.wait(shows)
        self.page.locator(".voyage-top button", has_text="Journal").click()
        self.wait(".replay-journal")
        self.coast()
        self.button("Field guide").click()
        self.wait(".map-wrap")
        self.button("Back to game").click()
        self.page.locator(".expedition-start").click()
        self.wait(".campaign-mission, .lighthouse-mission")


def first_build_story(g, S):
    """ade5a00 saved clears by lesson id only. No drafts, patrols or commission."""
    done = [*STORY[:5], "0.2"]
    g.seed({CAMPAIGN: {"cleared": done, "relics": ["0"], "current": "", "sound": False}}, at="#campaign")
    g.opened(STORY[5])
    g.holds(S[chain(S, STORY[5])[0]]["starter"], STORY[5])
    g.need(g.button("Enable sounds").count(), "the sound came back on")
    journal = g.journal()
    g.need(f"{len(done)} / " in journal and "1 relic found" in journal, "the journal lost the clears or the relic")
    g.need("next patrol is ready in 1 day" in journal, "old clears did not queue a first patrol")
    saved = g.stored(CAMPAIGN)
    g.need(set(done) <= set(saved["cleared"]) and saved["relics"] == ["0"] and saved["sound"] is False,
           "the first load dropped part of the save")
    g.page.reload()
    g.opened(STORY[5])


def left_on_a_cleared_lesson(g, S):
    g.seed({CAMPAIGN: {"cleared": STORY[:5], "relics": [], "current": STORY[4], "sound": True}}, at="#campaign")
    g.opened(STORY[4])
    g.button("Resume the story").click()
    g.opened(STORY[5])


def finished_before_the_finale_had_phases(g, S):
    every = [*STORY, "capstone", "ferry-return"]
    g.seed({CAMPAIGN: {"cleared": every, "relics": REGIONS, "current": "capstone", "sound": True}}, at="#campaign")
    g.wait(M + ".quest-clear")
    g.need(g.page.get_by_text("You became the Sage").count(), "the ending is not shown")
    g.need(not g.button("Save the apprentice’s report").count(), "offers a report with no spells to put in it")
    g.need(set(every) <= set(g.stored(CAMPAIGN)["cleared"]), "lost clears")
    g.button("Replay the finale").click()
    g.holds(S[chain(S, "capstone")[0]]["starter"], "finale replay")


def drafts_and_patrols(g, S):
    draft = "def solve(values):\n    return 'half written'"
    later = int(time.time() * 1000) + 5 * DAY
    patrols = {"0.1": {"passes": 2, "due": 0}, "0.3": {"passes": 1, "due": later}}
    g.seed({CAMPAIGN: {"cleared": ["0.1", "0.3"], "relics": [], "current": "0.5", "sound": False,
                       "drafts": {"0.5a": draft}, "patrols": patrols}}, at="#campaign")
    g.opened("0.5")
    g.holds(draft, "a draft")
    g.page.reload()
    g.holds(draft, "a draft after a reload")
    g.page.locator(M + ".quest-hud button", has_text="Journal").click()
    g.need(g.page.get_by_role("heading", name="Patrols ready · 1").count(), "the due patrol is not offered")
    g.page.locator(".patrols button").first.click()
    g.holds(f"def solve({', '.join(S['0.1']['parameters'])}):\n    return None", "a patrol's blank scroll")
    g.cast(S["0.1"]["answer"])
    g.need(g.page.get_by_text("It comes back in 14 days").count(), "the patrol lost its earlier passes")
    saved = g.stored(CAMPAIGN)
    g.need(saved["patrols"]["0.1"]["passes"] == 3 and saved["patrols"]["0.3"] == patrols["0.3"], "patrols changed wrongly")
    g.need(saved["drafts"].get("0.5a") == draft, "the patrol overwrote a draft")


def bosses_resume(g, S):
    opened = {s["first"] for s in S.values() if "first" in s}
    bosses = [k for k, s in S.items() if "first" in s and k not in opened]
    g.seed(at="#campaign")
    g.wait("main[data-lesson] .quest-hud")
    for boss in bosses:
        fight = chain(S, boss)
        base = {"relics": [], "current": boss, "sound": False}
        for won in range(len(fight)):
            g.reopen({**base, "cleared": fight[:won], "drafts": {fight[won]: "# mine"}})
            g.opened(boss)
            g.holds("# mine", f"{boss} with {won} of {len(fight)} phases won")
        # An earlier phase saved as the current place opens the fight it belongs to.
        g.reopen({**base, "current": fight[0], "cleared": [], "drafts": {fight[0]: "# first"}})
        g.opened(boss)
        g.holds("# first", f"{boss} saved as its phase {fight[0]}")
        # An older save has the last phase cleared and has never heard of the ones before it.
        g.reopen({**base, "cleared": [boss], "drafts": {fight[0]: "# again"}})
        if boss != "capstone":
            g.holds("# again", f"{boss} cleared before it had phases")


def finale_left_part_way(g, S):
    rules = chain(S, "capstone")
    g.seed({CAMPAIGN: {"cleared": STORY, "relics": [], "current": "capstone-1", "sound": False}}, at="#campaign")
    g.opened("capstone")
    for number, key in enumerate(rules):
        g.holds(S[key]["starter"], key)
        g.cast(S[key]["answer"])
        g.page.reload()
    g.wait(M + ".quest-clear")
    g.need(g.page.get_by_text("You became the Sage").count(), "the ending is not shown after the last reload")
    # Catch the report in the page. A real download here crashed Playwright's driver when Edge closed.
    g.page.evaluate("""() => {
      URL.createObjectURL = blob => { blob.text().then(text => { window.report = text; }); return 'blob:report'; };
      HTMLAnchorElement.prototype.click = () => {};
    }""")
    g.button("Save the apprentice’s report").click()
    g.page.wait_for_function("window.report")
    report = json.loads(g.page.evaluate("window.report"))
    g.need([rule["spell"] for rule in report["rules"]] == [S[key]["answer"] for key in rules],
           "the report does not hold the three spells cast across the reloads")


def emberfall_count_imports(g, S):
    def home(local):
        g.seed(local)
        g.wait("main.emberfall .quest-hud h1")
        return g.page.locator(".quest-hud .location").inner_text()

    where = home({EMBERFALL: {"cleared": 3, "wisp": True, "sound": False}})
    g.need("Quest 4 · The burning stair" in where, f"three old clears opened at {where!r}")
    g.need(g.page.locator(".wisp").count() and g.button("Enable sounds").count(), "lost the wisp or the mute")
    g.button("Spellbook").click()
    g.need("3 of 5 quests cleared" in g.page.locator(".spellbook").inner_text(), "the spellbook lost the clears")
    new = g.stored(JOURNEY)
    g.need(new == {**new, "prologue": PROLOGUE[:3], "wisp": True, "sound": False}, f"imported as {new}")
    for count, place in ((5, "Emberfall Inn"), (99, "Emberfall Inn"), (0, "Quest 1"), (-2, "Quest 1"),
                         ("3", "Quest 1"), (2.5, "Quest 1"), (None, "Quest 1")):
        where = home({EMBERFALL: {"cleared": count}})
        g.need(place in where, f"an old count of {count!r} opened at {where!r}")
    newer = {"prologue": PROLOGUE, "wisp": False, "sound": True,
             "road": {"place": "camp", "cleared": ["sign"], "clues": ["boot"]}}
    g.need("Caravan Camp" in home({JOURNEY: newer, EMBERFALL: {"cleared": 1}}), "the old count beat the newer save")
    g.need("Quest 3" in home({JOURNEY: Text("{"), EMBERFALL: {"cleared": 2}}), "a broken newer save hid the old one")


def old_workshop_spell_carries(g, S):
    code = workshop_solution(CARRIES)
    record = {"code": code, "solved": True, "revealed": False, "verifiedCode": code,
              "verifiedAt": "2026-12-24T10:00:00.000Z"}
    g.seed({WORKSHOP: {CARRIES: record},
            CAMPAIGN: {"cleared": ["0.1"], "relics": [], "current": "0.3", "sound": False}}, at="#workshop/" + CARRIES)
    g.wait("#workshop-code")
    g.need(g.page.locator("#workshop-code").input_value() == code, "the Workshop lost the saved code")
    g.button("Carry verified spell into the story").click()
    g.opened(CARRIES)
    g.holds(code, "the carried spell")


def retired_workshop_spells_are_forgotten(g, S):
    records = {key: passed(header + "\n    return None") for key, header in RETIRED.items()}
    # A draft already written to the new header over an old pass, and a pass won with a new one.
    draft = "def solve(steps, call, new):\n    return 0"
    records["A.8"]["code"] = draft
    records["A.9"] = passed(workshop_solution("A.9"))
    g.seed({WORKSHOP: records}, at="#workshop")
    g.wait(".library-region button")
    g.need("1 verified" in g.page.locator(".bench-filters").inner_text(), "an old pass still counts as verified")
    g.hash("workshop/apprentice")
    g.wait(".apprentice-modules")
    g.need("A.10 · Needs a verified spell" in g.page.locator(".apprentice-modules").inner_text(),
           "the apprentice takes an old spell")
    for key in ("11.4", "11.5", "A.8", "A.10"):
        g.hash("workshop/" + key)
        g.wait("#workshop-code")
        code = g.page.locator("#workshop-code").input_value()
        blank = f"def solve({', '.join(S[key]['parameters'])}):\n    # Write your spell here.\n    return None"
        g.need(code == (draft if key == "A.8" else blank), f"{key}: the Workshop holds {code[:60]!r}")
        g.need(not g.button("Carry verified spell into the story").count(), f"{key}: offers to carry an old spell")
        g.need(not g.button("Download verified spell").count(), f"{key}: offers an old spell as verified")
        g.button("Play the encounter").click()
        g.opened(key)
        g.holds(S[chain(S, key)[0]]["starter"], f"{key} from the Workshop")
        g.need(not g.page.get_by_text("Your Workshop spell is on the scroll").count(), f"{key}: claims a spell")
    g.hash("workshop/A.9")
    g.wait("#workshop-code")
    g.button("Carry verified spell into the story").wait_for()


def blank_bench(S, key):
    return f"def solve({', '.join(S[key]['parameters'])}):\n    # Write your spell here.\n    return None"


def old_headers_laid_out_otherwise_are_forgotten(g, S):
    """None of them counts, and none may be carried over the work already on the story scrolls."""
    drafts = {phase: "# mine " + phase for key in LAID_OUT for phase in chain(S, key)}
    g.seed({WORKSHOP: {key: passed(header + "\n    return None") for key, header in LAID_OUT.items()},
            CAMPAIGN: {"cleared": [], "relics": [], "current": "11.4", "sound": False, "drafts": drafts}},
           at="#workshop")
    g.wait(".library-region button")
    g.need("0 verified" in g.page.locator(".bench-filters").inner_text(), "an old pass still counts as verified")
    g.need(not g.button("Export my portfolio").count(), "offers to export old passes")
    g.hash("workshop/apprentice")
    g.wait(".apprentice-modules")
    g.need("A.10 · Needs a verified spell" in g.page.locator(".apprentice-modules").inner_text(),
           "the apprentice takes an old spell")
    for key in LAID_OUT:
        g.hash("workshop/" + key)
        g.wait("#workshop-code")
        g.need(g.page.locator("#workshop-code").input_value() == blank_bench(S, key), f"{key}: shows the old spell")
        g.need(not g.button("Download verified spell").count(), f"{key}: offers an old spell as verified")
        g.button("Play the encounter").click()
        g.opened(key)
        g.holds(drafts[chain(S, key)[0]], f"{key} story draft")
        g.need(not g.page.get_by_text("Your Workshop spell is on the scroll").count(), f"{key}: claims a spell")
    g.need(g.stored(CAMPAIGN)["drafts"] == drafts, "the story drafts changed")


def half_written_old_drafts_are_not_passes(g, S):
    """Opening the old worked example, or stopping half way, saved a draft under the old header."""
    for body in ("\n    # Write your spell here.\n    return None", "\n    seen = set(\n    for", ""):
        g.seed({WORKSHOP: {key: {"code": header + body, "solved": False, "revealed": True}
                           for key, header in RETIRED.items()}}, at="#workshop")
        g.wait(".library-region button")
        g.need("0 verified" in g.page.locator(".bench-filters").inner_text(), "a draft counts as verified")
        for key in RETIRED:
            g.hash("workshop/" + key)
            g.wait("#workshop-code")
            code = g.page.locator("#workshop-code").input_value()
            g.need(code == blank_bench(S, key), f"{key}: the Workshop holds {code[:60]!r}")
            g.need(not g.button("Carry verified spell into the story").count(), f"{key}: offers to carry a draft")


def drafts_typed_on_a_rewritten_scroll_stay(g, S):
    """Even an old spell pasted in to be rewritten. Only a save from before the change loses its old draft."""
    old = RETIRED["11.4"] + "\n    return 0"
    for what, draft in (("a pasted old spell", old),
                        ("an old spell kept above the new one", old + "\n\ndef solve(bands):\n    return 1")):
        g.seed(at="#workshop/11.4")
        g.wait("#workshop-code")
        g.page.get_by_text("Python helpers and hints").click()
        g.button("Show worked example").click()
        g.page.locator("#workshop-code").fill(draft)
        # A save on another scroll writes every record again.
        g.hash("workshop/0.3")
        g.wait("#workshop-code[aria-label]")
        g.page.locator("#workshop-code").fill("# elsewhere")
        g.page.reload()
        g.wait("#workshop-code")
        g.hash("workshop/11.4")
        g.page.wait_for_function("location.hash === '#workshop/11.4' && document.querySelector('.bench-description')"
                                 ".innerText.includes('calibration')")
        g.need(g.page.locator("#workshop-code").input_value() == draft, f"{what}: the draft is gone")
        record = g.stored(WORKSHOP)["11.4"]
        g.need(record["revealed"] and not record["solved"] and "verifiedCode" not in record,
               f"{what}: saved as {({k: v for k, v in record.items() if k != 'code'})}")


def rewritten_workshop_spells_carry(g, S):
    """A pass won now on each rewritten scroll reaches the last phase of its quest, and wins it."""
    for key in RETIRED:
        spell = workshop_solution(key)
        g.seed(at="#workshop/" + key)
        g.wait("#workshop-code")
        g.page.locator("#workshop-code").fill(spell)
        g.button("Run all checks").click()
        g.page.get_by_text("Verified spell", exact=True).wait_for(timeout=40000)
        g.button("Carry verified spell into the story").click()
        g.opened(key)
        for earlier in chain(S, key)[:-1]:
            g.holds(S[earlier]["starter"], earlier)
            g.cast(S[earlier]["answer"])
            g.button("Start the next phase").click()
        g.holds(spell, f"{key}, carried")
        g.need(g.page.get_by_text("Your Workshop spell is on the scroll").count(), f"{key}: the story does not say so")
        g.cast(spell)


def old_expedition_resumes(g, S):
    route = {"kind": "route", "route": "ridge"}
    run = {"version": 1, "region": "0", "seed": 7, "gear": "compass", "commands": [route]}
    lost = {**run, "commands": [route, *[{"kind": "cast", "choices": [2]}] * 3]}
    g.seed({EXPEDITIONS: {"active": run, "replays": [lost], "restored": ["0", "1", "2"], "cache": True,
                          "summit": False, "gear": "visor"}}, at="#expeditions")
    g.wait(".voyage-map")
    g.need(g.page.get_by_text("3 / 14 districts restored").count(), "restored districts are gone")
    g.need(g.button("Resume Launchpad").count(), "the run in progress is gone")
    g.need(g.page.locator(".voyage select").input_value() == "visor", "the equipped kit is gone")
    g.page.locator(".voyage-top button", has_text="Journal").click()
    g.wait(".voyage-replays button")
    g.need("Retreated · 7" in g.page.locator(".voyage-replays").inner_text(), "the old replay is gone")


def old_coast_progress(g, S):
    # The first gate logged a bucket, not an outcome.
    gate = {"ts": 1, "conceptId": "attention", "gateId": "scaling", "bucket": "cleared-after-descent"}
    g.seed({CHAPTERS: ["linear-algebra", "embeddings"], GATES: [gate]})
    g.coast()
    g.need(g.page.get_by_text("Your next stop is The Relay Forge.").count(), "the coast opened at the wrong mission")
    g.need(g.page.get_by_label("3 of 5 missions complete").count(), "the coast lost a cleared mission")


def very_long_drafts(g, S):
    g.page.set_viewport_size({"width": 360, "height": 760})
    for draft, what in (("x = 1\n" * 30_000, "30000 lines"), ("a" * 200_000, "one 200000 letter line")):
        g.seed({CAMPAIGN: {"cleared": ["0.1"], "relics": [], "current": "0.3", "sound": False,
                           "drafts": {"0.3": draft}},
                WORKSHOP: {"0.3": {"code": draft, "solved": False, "revealed": False}}}, at="#campaign")
        found = g.scroll()
        g.need(found == draft[:3600], f"{what}: the story scroll holds {len(found)} characters")
        g.need(g.page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{what}: page wider than a phone")
        g.hash("workshop/0.3")
        g.wait("#workshop-code")
        g.need(len(g.page.locator("#workshop-code").input_value()) == 3600, f"{what}: the Workshop did not cap it")


def unknown_ids_are_dropped(g, S):
    g.seed({CAMPAIGN: {"cleared": ["99.99", "toString", "0.1"], "relics": ["Z"], "current": "__proto__",
                       "sound": True, "drafts": {"99.99": "x"}, "patrols": {"99.99": {"passes": 1, "due": 0}},
                       "commission": {"99.99": "x"}}}, at="#campaign")
    g.opened("0.3")
    journal = g.journal()
    g.need("1 / " in journal and "0 relics" in journal and "Patrols ready" not in journal, "unknown ids were counted")


def every(value):
    return {key: value for key in KEYS}


ODD = {
    "broken JSON": every(Text('{"cleared": [')),
    "null": every(None),
    "bare values": {**every(7), CAMPAIGN: "junk", WORKSHOP: "junk", EXPEDITIONS: True, CHAPTERS: "attention"},
    "lists": every([None, 1, "x", {}, []]),
    "empty objects": every({}),
    "wrong types inside": {
        CAMPAIGN: {"cleared": [None, 5, {}, ["0.1"], "0.1", "0.1"], "relics": [7, None, {}], "current": {"a": 1},
                   "sound": "no", "drafts": {"0.1": 5, "0.3": None},
                   "patrols": {"0.1": None, "0.3": "soon", "0.5": {"passes": "1", "due": []}},
                   "commission": {"capstone": 5}},
        JOURNEY: {"prologue": PROLOGUE, "wisp": "yes", "sound": 0,
                  "road": {"place": "__proto__", "cleared": [None, 3, "sign", "constructor"], "clues": "arin"}},
        WORKSHOP: {"0.1": None, "0.3": {"code": 5}, "return-0.1": 4,
                   "1.1": {"code": "x", "solved": "yes", "verifiedCode": 5, "verifiedAt": {}}},
        EXPEDITIONS: {"active": {"version": 1, "region": "toString", "seed": 1, "gear": "compass", "commands": []},
                      "replays": [None, 5, "x", {"version": 1, "region": "0", "seed": 1, "gear": "compass",
                                                 "commands": [{"kind": "cast", "choices": [99]}]}],
                      "restored": "all", "cache": "yes", "gear": "constructor"},
        CHAPTERS: {"linear-algebra": True},
        GATES: [None, 5, "x", {"conceptId": 5}, {"conceptId": "attention", "followUp": 1}],
    },
    "unknown ids": {
        CAMPAIGN: {"cleared": ["gone"], "relics": ["Z"], "current": "nowhere", "drafts": {"gone": "x"}},
        JOURNEY: {"prologue": PROLOGUE, "road": {"place": "moonbase", "cleared": ["warp"], "clues": ["sock"]}},
        WORKSHOP: {"99.99": {"code": "x"}, "toString": {"code": "x"}},
        EXPEDITIONS: {"active": {"version": 9}, "restored": ["99"], "gear": "jetpack"},
        CHAPTERS: ["quantum"],
        GATES: [{"conceptId": "quantum", "gateId": "x", "outcome": "pass"}],
    },
}


def odd_saved_values(g, S):
    for what, local in ODD.items():
        try:
            g.seed(local)
            g.tour()
        except Stop as stop:
            g.need(False, f"{what}: {stop}")
        g.flush(what)


def odd_session_values(g, S):
    """The Library and the coast keep what was read this visit in sessionStorage."""
    for what, value in (("a number", 5), ("text", "junk"), ("wrong types inside", {"0.1": 5, "attention": 5}),
                        ("broken JSON", Text("{"))):
        session = {key: value for key in SESSION}
        try:
            g.seed(session=session, at="#library")
            g.wait(".library-region button")
            g.page.locator(".library-region button").first.click()
            g.wait(".depth-viewer")
        except Stop:
            g.need(False, f"{what}: opening a Library lesson blanks the game")
        g.flush(what)
        try:
            g.seed({CHAPTERS: ["linear-algebra", "embeddings"]}, session)
            g.coast()
            g.page.locator(".expedition-start").click()
            g.wait(".lighthouse-mission")
            g.button("Tune the receiver").click()
            g.page.get_by_text("Get help").click()
            g.button("Get a hint").click()
            g.wait(".lighthouse-hints")
        except Stop:
            g.need(False, f"{what}: the lighthouse or its hint fails")
        g.flush(what)


def blocked_storage_runs(g, S):
    g.page.goto(URL)
    g.wait("main.emberfall textarea")
    # The first quest selects the word to replace on first focus, so type over it as a player does.
    g.page.locator("main.emberfall textarea").focus()
    g.page.wait_for_function("document.activeElement.selectionEnd - document.activeElement.selectionStart === 5")
    g.page.keyboard.type("demon destructo")
    g.page.keyboard.press("Enter")
    g.page.locator("main.emberfall .won-copy").wait_for(timeout=40000)
    g.tour()


def blocked_storage_keeps_the_visit(g, S):
    """Nothing can be written, so the visit lives in memory. A change of screen must not lose it."""
    g.page.goto(URL + "#campaign")
    g.opened("0.1")
    g.holds(S["0.1"]["starter"], "0.1")
    g.cast(S["0.1"]["answer"])
    g.button("Continue the story").click()
    g.library_and_back()
    g.need("1 / " in g.journal(), "story: the win is gone after a visit to the Library")

    spell = workshop_solution(CARRIES)
    g.hash("workshop/" + CARRIES)
    g.wait("#workshop-code")
    g.page.locator("#workshop-code").fill(spell)
    g.button("Run all checks").click()
    g.page.get_by_text("Verified spell", exact=True).wait_for(timeout=40000)
    g.button("Carry verified spell into the story").click()
    g.opened(CARRIES)
    carried = g.scroll() == spell
    claims = g.page.get_by_text("Your Workshop spell is on the scroll").count()
    g.need(carried, "Workshop: the verified spell did not reach the story")
    g.need(carried or not claims, "Workshop: the story says the spell is on the scroll, and it is not")

    g.hash("expeditions")
    g.wait(".voyage-map")
    g.button("Lead the expedition").click()
    g.page.locator(".voyage-routes button").first.click()
    g.button("Return to the story").click()
    g.hash("expeditions")
    g.wait(".voyage-map")
    g.need(g.button("Resume Launchpad").count(), "expeditions: the run is gone after returning to the story")


def full_storage_keeps_the_visit(g, S):
    g.seed({CAMPAIGN: {"cleared": ["0.1"], "relics": [], "current": "0.3", "sound": False}}, at="#campaign")
    g.opened("0.3")
    g.context.add_init_script(FULL)
    g.page.reload()
    g.holds(S["0.3"]["starter"], "0.3")
    g.cast(S["0.3"]["answer"])
    g.library_and_back()
    g.need("2 / " in g.journal(), "story: the win is gone after a visit to the Library")


def on_the_road(place, clues=()):
    return {JOURNEY: {"prologue": PROLOGUE, "wisp": True, "sound": False,
                      "road": {"place": place, "cleared": ["sign"], "clues": [*clues]}}}


def going_back_to_the_quest_keeps_the_keyboard(g, S):
    g.seed({EMBERFALL: {"cleared": 1}})
    g.wait("main.emberfall textarea")
    g.press("Cast spell")
    quest = g.page.locator(".feedback").get_by_role("button", name="Quest")
    quest.wait_for(timeout=40000)
    quest.focus()
    g.page.keyboard.press("Enter")
    g.keyboard_on("This imp changes its weakness!", "going back to the quest")


def inside_the_ward_keeps_the_keyboard(g, S):
    g.seed({EMBERFALL: {"cleared": 4}})
    g.wait(".train-control")
    g.press("Train ward")
    g.button("Inside the ward").wait_for(timeout=40000)
    g.press("Inside the ward")
    g.keyboard_on("Flip the gems", "opening the ward")
    g.press("Back to the fight")
    g.keyboard_on("Inside the ward", "closing the ward")


def case_buttons_keep_the_keyboard(g, S):
    g.seed(on_the_road("sign"))
    g.wait("main.emberfall textarea")
    # Right for the first wagon and wrong for the second, so there are two cases to step through.
    g.page.locator("main.emberfall textarea").fill("print(stops[2])")
    g.press("Cast spell")
    g.button("Previous case").wait_for(timeout=40000)
    for name, place in (("Previous case", "1 / 2"), ("Next case", "2 / 2")):
        g.press(name)
        g.keyboard_on(name, f"{name}, at the end")
        g.page.keyboard.press("Enter")
        g.need(g.page.get_by_text(place, exact=True).count(), f"{name} did not stop at {place}")


def recovering_the_lantern_keeps_the_keyboard(g, S):
    g.seed(on_the_road("wagon", ["drawing", "arin"]))
    g.wait(".figure-wagon")
    g.press("Recover the lantern")
    g.keyboard_on("You keep Arin’s paper lantern", "taking the lantern")


CHECKS = [first_build_story, left_on_a_cleared_lesson, finished_before_the_finale_had_phases, drafts_and_patrols,
          bosses_resume, finale_left_part_way, emberfall_count_imports,
          old_workshop_spell_carries, retired_workshop_spells_are_forgotten,
          old_headers_laid_out_otherwise_are_forgotten, half_written_old_drafts_are_not_passes,
          drafts_typed_on_a_rewritten_scroll_stay, rewritten_workshop_spells_carry,
          old_expedition_resumes, old_coast_progress, very_long_drafts,
          unknown_ids_are_dropped, odd_saved_values, odd_session_values, blocked_storage_runs,
          blocked_storage_keeps_the_visit, full_storage_keeps_the_visit,
          going_back_to_the_quest_keeps_the_keyboard, inside_the_ward_keeps_the_keyboard,
          case_buttons_keep_the_keyboard, recovering_the_lantern_keeps_the_keyboard]
CASTS = {drafts_and_patrols, finale_left_part_way, rewritten_workshop_spells_carry,
         going_back_to_the_quest_keeps_the_keyboard, inside_the_ward_keeps_the_keyboard,
         case_buttons_keep_the_keyboard}
# These change what storage does, so each gets a browser profile of its own.
ALONE = {blocked_storage_runs: BLOCKED, blocked_storage_keeps_the_visit: BLOCKED, full_storage_keeps_the_visit: None}


def main():
    from playwright.sync_api import sync_playwright
    checks = [c for c in CHECKS if not sys.argv[1:] or any(word in c.__name__ for word in sys.argv[1:])]
    scrolls, failed = load_scrolls(), 0
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge", headless=True)
        casting, still = Game(browser), Game(browser, STILL)
        for check in checks:
            game = Game(browser, ALONE[check]) if check in ALONE else casting if check in CASTS else still
            game.problems, started = [], time.monotonic()
            game.errors.clear()
            game.page.set_viewport_size(DESK)
            try:
                check(game, scrolls)
            except Exception as error:
                game.problems.append(f"stopped: {type(error).__name__}: {str(error).splitlines()[0][:150]}")
            game.flush("page")
            failed += bool(game.problems)
            print(f"{'FAIL' if game.problems else 'ok  '} {check.__name__} ({time.monotonic() - started:.0f}s)", flush=True)
            for problem in game.problems[:12]:
                print("       " + problem, flush=True)
            if check in ALONE:
                game.context.close()
        print(f"{len(checks)} checks, {failed} failed.", flush=True)
        casting.context.close()
        still.context.close()
        browser.close()
    sys.exit(1 if failed or not checks else 0)


if __name__ == "__main__":
    main()
