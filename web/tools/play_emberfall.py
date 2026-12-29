"""Play Emberfall in a real browser the way a player would: walk, try by hand, small enemies, fight, boss.

It takes wrong answers on purpose, runs out of hearts, is thrown back by the boss, and reloads part way,
because those are the places a save or a screen can go wrong. It does not judge whether any of it is fun.

Needs the dev server on http://localhost:5173, Playwright for Python and Microsoft Edge.
    python -B tools/play_emberfall.py <screenshot folder> [phone] [desk]
ATLAS_URL points it at another server.
"""

import json
import subprocess
import sys
from pathlib import Path

from play_repairs import SIZES, URL

WEB = Path(__file__).resolve().parents[1]
STRIKES = json.loads((WEB / "src" / "rpg" / "strikes.json").read_text(encoding="utf-8"))
LECTURES = json.loads((WEB / "src" / "rpg" / "lectures.json").read_text(encoding="utf-8"))
JOURNEY = "aiatlas:journey:v2"
FIGHTS = {
    "demon": 'print("demon destructo")',
    "echo": "print(rune)",
    "swarm": 'for i in range(count):\n    print("spark")',
    "floor": 'if heat >= 5:\n    print("jump")\nelse:\n    print("walk")',
    "duel": 'for i in range(count):\n    if i >= limit:\n        print("jump")\n    else:\n        print("walk")',
}
# Things that run off the edge, are cut short, break inside a word, or sit on top of each other.
SPILLS = """() => {
  const found = document.documentElement.scrollWidth > innerWidth ? ['page wider than the screen'] : [];
  const box = document.querySelector('main.emberfall .dialogue').getBoundingClientRect();
  for (const part of document.querySelectorAll('main.emberfall .dialogue :is(button, b, small, code, pre, input, .samples > div), .slate *, .stages button, .hud-btn')) {
    if (part.closest('.visually-hidden')) continue;
    const r = part.getBoundingClientRect();
    const inside = part.closest('.dialogue') ? box : { left: 0, right: innerWidth };
    if (r.width && (r.right > inside.right + 1 || r.left < inside.left - 1)) found.push('spills: ' + part.textContent.slice(0, 24));
    if (part.tagName === 'BUTTON' && part.scrollWidth > part.clientWidth + 2) found.push('cut off: ' + part.textContent.slice(0, 24));
  }
  const walker = document.createTreeWalker(document.querySelector('main.emberfall'), NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) for (const { 0: word, index } of walker.currentNode.data.matchAll(/\\S+/g)) {
    const range = document.createRange();
    range.setStart(walker.currentNode, index);
    range.setEnd(walker.currentNode, index + word.length);
    if (!walker.currentNode.parentElement.closest('.visually-hidden, textarea')
      && new Set([...range.getClientRects()].map(line => Math.round(line.top))).size > 1) found.push('breaks a word: ' + word);
  }
  const words = ['.location h1', '.location span', '.stages button', '.hud-btn', '.foe-tag', '.reward', '.spoken',
    '.you-marker', '.slate', '.dialogue'];
  const parts = [...words, '.boss-sprite', '.hero-sprite'].flatMap(name =>
    [...document.querySelectorAll('main.emberfall ' + name)]
      .filter(part => !(name.endsWith('sprite') && part.closest('.dialogue')) && getComputedStyle(part.closest('.actor') ?? part).opacity > .1)
      .map(part => {
        const { left, right, top, bottom } = part.getBoundingClientRect();
        // A sprite's picture has clear edges, so only its middle counts.
        const x = name.endsWith('sprite') ? (right - left) * .2 : 0, y = name.endsWith('sprite') ? (bottom - top) * .1 : 0;
        return { name, part, left: left + x, right: right - x, top: top + y, bottom: bottom - y };
      })).filter(part => part.right > part.left);
  for (const [i, a] of parts.entries()) for (const b of parts.slice(i + 1)) {
    if (a.name === b.name || (a.name + b.name).includes('.dialogue') && (a.name + b.name).includes('sprite')) continue;
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3)
      found.push(a.name + ' covers ' + b.name);
  }
  return [...new Set(found)];
}"""


class Emberfall:
    def __init__(self, page, shots, size):
        self.page, self.shots, self.size, self.problems = page, shots, size, []

    def note(self, text):
        if text not in self.problems:
            self.problems.append(text)

    def button(self, name, exact=True):
        return self.page.get_by_role("button", name=name, exact=exact)

    def look(self, name):
        for found in self.page.evaluate(SPILLS):
            self.note(f"{name}: {found}")
        self.page.screenshot(path=str(self.shots / f"{name}-{self.size}.png"), full_page=True)

    def saved(self):
        return json.loads(self.page.evaluate("key => localStorage.getItem(key)", JOURNEY))

    def stage(self):
        return self.page.locator(".stages [aria-current]").inner_text()

    def walk(self, quest):
        beats = LECTURES[quest]
        for at, beat in enumerate(beats):
            told = self.page.locator(".lecture").inner_text()
            if told != beat["say"].replace("`", ""):
                self.note(f"{quest} walk {at + 1}: says {told[:50]!r}")
            for found in self.page.evaluate(SPILLS):
                self.note(f"{quest} walk {at + 1}: {found}")
            if at == len(beats) - 3:
                self.page.wait_for_timeout(1050)
                self.look(f"{quest}-1-walk")
            self.page.keyboard.press("Enter")  # the walk never needs the mouse

    def by_hand(self, quest):
        go = self.button("I’m ready")
        if go.count():
            self.note(f"{quest}: ready before trying anything")
        click = lambda *names: [self.button(name).click() for name in names]
        if quest == "demon":
            self.page.get_by_label("Words to say").fill('my "own" words')
            click("Cast", "rain")
            if self.page.locator(".spoken").inner_text() != "rain":
                self.note("demon: the wand did not say rain")
        elif quest == "echo":
            click("print(rune)", "frost", "print(rune)", "ember", "print(rune)", 'print("rune")')
        elif quest == "swarm":
            click(*[f"Cast for imp {i}" for i in range(4)], "One imp fewer", "Run the loop")
        elif quest == "floor":
            click("Walk", "Jump", "Jump", "Walk", "Walk", "Jump", "Walk", "Jump")
        else:
            for name in ("Neuron A: is on for at least", "Neuron B: is on for at most"):
                self.page.get_by_role("group", name=name).get_by_role("button", name="1").click()
        go.wait_for(timeout=6000)
        self.look(f"{quest}-2-try")
        go.click()

    def question(self):
        """The strike on the screen, found by its words and its spell."""
        self.page.locator(".strike-ask").wait_for()
        ask = self.page.locator(".strike-ask").inner_text()
        rows = self.page.locator(".code-line code")
        code = "\n".join(rows.all_inner_texts()) if rows.count() else ""
        stones = self.page.locator(".strike-stones .stone")
        if stones.count():
            calls = [text.strip() for text in stones.all_inner_texts()]
            return next(s for s in STRIKES if "stones" in s and [row[2] for row in s["stones"]] == calls)
        if not code:
            code = "\n".join(self.page.locator("pre.strike-code > span:not(.strike-given)").evaluate_all("rows => rows.map(r => r.textContent)")).replace("?", "___")
        return next(s for s in STRIKES if s.get("code") == code and ask.endswith(s["ask"].replace("`", "")))

    def strike(self, right=True):
        strike = self.question()
        if strike["kind"] == "spot":
            place = strike["line"] if right else (strike["line"] + 1) % len(strike.get("stones") or strike["code"].split("\n"))
            self.page.locator(".strike-stones .stone, .code-line").nth(place).click()
        else:
            want = strike["options"][0 if right else 1].split("\n")
            for tile in self.page.locator(".strike-options .hand-tile").all():
                if tile.locator("span").all_inner_texts() == want:
                    tile.click()
                    break
        verdict = self.page.locator(".strike-verdict")
        verdict.wait_for()
        if ("good" in verdict.get_attribute("class")) != right:
            self.note(f"{strike['id']}: judged a {'right' if right else 'wrong'} answer the other way")
        for found in self.page.evaluate(SPILLS):
            self.note(f"{strike['id']}: {found}")
        return strike["id"]

    def on(self):
        self.page.locator(".strike-verdict .cast-btn").click()

    def hearts(self):
        return self.page.locator(".hearts .full").count()

    def skirmish(self, quest):
        if quest == "echo":  # three misses in a row, then back on the feet
            seen = []
            for left in (2, 1, 0):
                seen.append(self.strike(right=False))
                if self.hearts() != left:
                    self.note(f"echo: {self.hearts()} hearts after a miss, not {left}")
                if not left:
                    self.look("echo-3-down")
                self.on()
            if seen[0] == seen[1]:
                self.note("echo: a miss brought the same question back")
            if self.hearts() != 3:
                self.note("echo: did not get its hearts back")
        for foe in range(3):
            self.strike()
            if foe == 1:
                self.look(f"{quest}-3-skirmish")
            self.on()

    def fight(self, quest):
        if quest == "ward":
            self.button("Add neuron").click()
            self.button("Add neuron").click()
            self.button("Train ward").click()
            self.page.locator(".bridge").wait_for(timeout=40000)
            for _ in range(3):
                self.button("Scan stones").click()
                self.page.locator(".bridge .stone", has_text="Safe").click()
        else:
            box = self.page.get_by_label("Python spell")
            box.wait_for()
            if quest == "duel":
                self.button("Cast spell").click()
                self.page.get_by_text("There are 4 steps, and your spell spoke 3 times.").wait_for(timeout=40000)
                if self.button("Hint").count():
                    self.note("duel: the boss gives hints")
                self.look("duel-4-fight")
            # The first fight selects the word to replace on first focus, so let that happen before typing.
            box.focus()
            self.page.wait_for_timeout(150)
            box.fill(FIGHTS[quest])
            self.button("Cast spell").click()
        self.page.locator(".won-copy").wait_for(timeout=40000)
        self.page.wait_for_timeout(600)
        self.look(f"{quest}-5-won")

    def boss(self):
        self.strike()
        self.on()
        for _ in range(3):  # thrown off the bridge
            self.strike(right=False)
            self.on()
        lessons = []
        for _ in range(5):
            lessons.append(self.strike())
            if len(lessons) == 3:
                self.look("duel-3-questions")
            self.on()
        asked = {s["lesson"] for s in STRIKES if s["id"] in lessons}
        if len(asked) != 5:
            self.note(f"duel: asked about {sorted(asked)} only")

    def play(self):
        self.page.goto(URL)
        self.page.locator(".lecture").wait_for()
        self.page.evaluate("() => document.fonts.ready.then(() => true)")  # words measured in a stand-in font mean nothing
        for number, quest in enumerate(["demon", "echo", "swarm", "floor", "ward"]):
            self.page.locator(".lecture").wait_for()
            self.walk(quest)
            self.by_hand(quest)
            if quest == "swarm":  # a reload part way opens the same part of the same quest
                self.page.reload()
                if self.stage() != "Skirmish":
                    self.note(f"swarm: reload opened {self.stage()}")
            self.skirmish(quest)
            self.fight(quest)
            if len(self.saved()["prologue"]) != number + 1 or self.saved()["stage"]:
                self.note(f"{quest}: saved as {self.saved()}")
            self.page.locator(".won-copy .cast-btn").click()
        self.boss()
        self.page.reload()
        if self.stage() != "Last spell":
            self.note(f"duel: reload opened {self.stage()}")
        self.fight("duel")
        self.page.locator(".won-copy .cast-btn").click()
        self.page.get_by_role("heading", name="Emberfall Inn").wait_for()
        # A finished quest can be played again without losing anything.
        self.button("Spellbook").click()
        self.page.locator(".book-quest", has_text="The burning stair").click()
        self.page.locator(".lecture").wait_for()
        self.button("Skip to the fight").click()
        self.page.get_by_label("Python spell").wait_for()
        self.button("Learn").click()
        self.page.locator(".lecture").wait_for()
        if len(self.saved()["prologue"]) != 6:
            self.note("replaying a quest lost progress")


def main():
    shots, sizes = Path(sys.argv[1]), sys.argv[2:] or list(SIZES)
    shots.mkdir(parents=True, exist_ok=True)
    if len(sizes) > 1:
        runs = [subprocess.Popen([sys.executable, "-B", __file__, str(shots), size]) for size in sizes]
        sys.exit(1 if sum(run.wait() != 0 for run in runs) else 0)
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge", headless=True)
        width, height = SIZES[sizes[0]]
        page = browser.new_page(viewport={"width": width, "height": height})
        page.set_default_timeout(10000)
        errors = []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        game = Emberfall(page, shots, sizes[0])
        try:
            game.play()
        except Exception as error:
            game.note(f"stopped: {type(error).__name__}: {' '.join(str(error).split())[:260]}")
            page.screenshot(path=str(shots / f"FAILED-{sizes[0]}.png"), full_page=True)
        problems = game.problems + ["console: " + e[:150] for e in errors[:5]]
        print(f"{sizes[0]}: " + ("\n  ".join(problems) or "Emberfall played from the first walk to the inn. No problems."), flush=True)
        browser.close()
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
