"""Play a new save through the whole story and the finale in a real browser.

Every encounter is won with its answer, in story order, the way a player would move on: region openings,
boss phases, region endings and the save after a reload. It does not judge the clues or the difficulty.

Needs the dev server on http://localhost:5173, Playwright for Python and Microsoft Edge.
    python -B tools/play_story.py <screenshot folder> [phone] [desk]
ATLAS_URL points it at another server.
"""

import re
import sys
from pathlib import Path

from play_repairs import LOOK, M, SIZES, URL, chain
from spell_results import WEB, load_scrolls

PLAN = (WEB.parent / "plan" / "CAMPAIGN.md").read_text(encoding="utf-8")
REGIONS = [path.split(" → ") for path in re.findall(r"^\*\*Story path\*\* · (.+?)\. ", PLAN, re.M)]
STORY = [key for region in REGIONS for key in region]
ENDINGS = {region[-1] for region in REGIONS}


def play(page, scrolls, shots, size):
    problems, fights = [], 0
    for encounter in [*STORY, "capstone"]:
        note = lambda text: problems.append(f"{encounter}: {text}")
        page.locator(f'main.atlas-expedition[data-lesson="{encounter}"]').wait_for(timeout=20000)
        begin = page.get_by_role("button", name="Begin the encounter")
        if begin.count():
            begin.click()
        phases = chain(scrolls, encounter)
        for number, key in enumerate(phases):
            box = page.locator(M + "textarea")
            box.wait_for(timeout=20000)
            if box.input_value() != scrolls[key]["starter"]:
                note(f"{key} did not open with its broken spell")
            box.fill(scrolls[key]["answer"])
            page.locator(M + "form .cast-btn").click()
            page.locator(M + ".quest-clear").wait_for(timeout=40000)
            fights += 1
            for found in page.evaluate(LOOK):
                note(f"{key} {found}")
            if number < len(phases) - 1:
                page.get_by_role("button", name="Start the next phase").click()
                page.locator(M + ".quest-clear").wait_for(state="detached", timeout=20000)
        if encounter == "capstone":
            break
        ending = page.locator(M + ".region-exit")
        if bool(ending.count()) != (encounter in ENDINGS):
            note("the region ending is " + ("missing" if encounter in ENDINGS else "told too early"))
        elif ending.count():
            page.screenshot(path=str(shots / f"ending-{encounter}-{size}.png"), full_page=True)
        page.locator(M + ".quest-clear .road-actions .cast-btn").click()
    if not page.get_by_role("button", name="Save the apprentice’s report").count():
        problems.append("capstone: no report to save")
    page.screenshot(path=str(shots / f"finale-{size}.png"), full_page=True)
    page.reload()
    page.get_by_text("You became the Sage").wait_for(timeout=20000)
    cleared = set(page.evaluate("() => JSON.parse(localStorage.getItem('aiatlas:campaign:v1')).cleared"))
    missing = [key for encounter in [*STORY, "capstone"] for key in chain(scrolls, encounter) if key not in cleared]
    if missing:
        problems.append("lost from the save: " + ", ".join(missing[:8]))
    return fights, problems


def main():
    from playwright.sync_api import sync_playwright
    shots = Path(sys.argv[1])
    shots.mkdir(parents=True, exist_ok=True)
    scrolls, failed = load_scrolls(), 0
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge", headless=True)
        for size in sys.argv[2:] or SIZES:
            width, height = SIZES[size]
            page = browser.new_page(viewport={"width": width, "height": height})
            errors = []
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(URL + "#campaign")
            try:
                fights, problems = play(page, scrolls, shots, size)
            except Exception as error:
                at = page.locator("main.atlas-expedition").get_attribute("data-lesson", timeout=2000)
                fights, problems = 0, [f"stopped at {at}: {type(error).__name__}: {str(error).splitlines()[0][:150]}"]
                page.screenshot(path=str(shots / f"FAILED-{size}.png"), full_page=True)
            problems += ["console: " + e[:150] for e in errors[:5]]
            failed += bool(problems)
            print(f"{size}: {len(STORY)} story encounters and the finale, {fights} fights won. "
                  f"{'; '.join(problems) or 'No problems.'}", flush=True)
            page.close()
        browser.close()
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
