"""Play every repair in a real browser: cast the broken spell, then the answer, at phone and desktop width.

Needs the dev server on http://localhost:5173, Playwright for Python and Microsoft Edge.
    python -B tools/play_repairs.py <screenshot folder> [quest folder or quest id ...]
Add --jobs N to run several browsers at once. ATLAS_URL points it at another server.
"""

import os
import subprocess
import sys
from pathlib import Path

from spell_results import load_scrolls

URL = os.environ.get("ATLAS_URL", "http://localhost:5173/")
SIZES = {"phone": (360, 760), "desk": (1280, 800)}
M = "main.atlas-expedition "
LOOK = """() => {
  const found = [];
  if (document.documentElement.scrollWidth > innerWidth) found.push('page wider than the screen');
  const code = document.querySelector('main.atlas-expedition textarea');
  if (code && code.scrollWidth - code.clientWidth > 2) found.push('code cut off by ' + (code.scrollWidth - code.clientWidth) + 'px');
  for (const replay of document.querySelectorAll('main.atlas-expedition .replay')) {
    const box = replay.getBoundingClientRect();
    for (const part of replay.querySelectorAll('svg text, .kit-chip, .kit-value, .kit-name, td, th, button')) {
      const r = part.getBoundingClientRect();
      const svg = part.closest('svg')?.getBoundingClientRect() ?? box;
      if (r.width && (r.right > svg.right + 1.5 || r.left < svg.left - 1.5 || r.right > box.right + 1.5))
        found.push('spills: ' + part.textContent.slice(0, 30));
    }
  }
  return [...new Set(found)].slice(0, 6);
}"""


def chain(scrolls, key):
    first = scrolls[key].get("first")
    return (chain(scrolls, first) if first else []) + [key]


def play(shots, names):
    from playwright.sync_api import sync_playwright
    scrolls = load_scrolls()
    opened = {s["first"] for s in scrolls.values() if "first" in s}
    quests = [k for k, s in scrolls.items() if k not in opened and (not names or k in names or s["folder"] in names)]
    failed = 0
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge", headless=True)
        for size, (width, height) in SIZES.items():
            page = browser.new_page(viewport={"width": width, "height": height})
            errors = []
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(URL)
            for quest in quests:
                phases = chain(scrolls, quest)
                for number, key in enumerate(phases):
                    scroll, problems = scrolls[key], []
                    errors.clear()
                    try:
                        page.evaluate("s => { localStorage.clear(); localStorage.setItem('aiatlas:campaign:v1', JSON.stringify(s)); }",
                                      {"cleared": ["ferry-return", *phases[:number]], "relics": [], "current": quest, "sound": False})
                        page.goto(URL + "#campaign")
                        page.reload()
                        box = page.locator(M + "textarea")
                        box.wait_for(timeout=15000)
                        if box.input_value() != scroll["starter"]:
                            problems.append("did not open this scroll")
                        shot = lambda tag: page.screenshot(path=str(shots / f"{key}-{size}-{tag}.png"), full_page=True)
                        problems += page.evaluate(LOOK)
                        button = page.locator(M + "form .cast-btn")
                        button.click()
                        page.locator(M + ".repair-outcome [role=status] > strong").first.wait_for(timeout=40000)
                        page.wait_for_timeout(500)
                        problems += page.evaluate(LOOK)
                        shot("broken")
                        box.fill(scroll["answer"])
                        button.click()
                        page.locator(M + ".quest-clear").wait_for(timeout=40000)
                        page.wait_for_timeout(500)
                        problems += page.evaluate(LOOK)
                        shot("won")
                    except Exception as error:
                        problems.append(f"{type(error).__name__}: {str(error).splitlines()[0][:150]}")
                        try:
                            page.screenshot(path=str(shots / f"{key}-{size}-FAILED.png"), full_page=True)
                        except Exception:
                            problems.append("no screenshot of the failure either")
                    problems += ["console: " + e[:150] for e in errors[:3]]
                    failed += bool(problems)
                    print(f"{key:8} {size:5} {'; '.join(dict.fromkeys(problems)) or 'ok'}", flush=True)
            page.close()
        browser.close()
    print(f"{len(quests)} quests played, {failed} runs with problems.")
    return failed


def main():
    args = sys.argv[1:]
    jobs = 1
    if "--jobs" in args:
        at = args.index("--jobs")
        jobs = int(args[at + 1])
        del args[at:at + 2]
    shots = Path(args[0])
    shots.mkdir(parents=True, exist_ok=True)
    names = args[1:]
    if jobs > 1:
        scrolls = load_scrolls()
        opened = {s["first"] for s in scrolls.values() if "first" in s}
        quests = [k for k, s in scrolls.items() if k not in opened and (not names or k in names or s["folder"] in names)]
        parts = [quests[i::jobs] for i in range(jobs) if quests[i::jobs]]
        runs = [subprocess.Popen([sys.executable, "-B", __file__, str(shots), *part]) for part in parts]
        sys.exit(1 if sum(run.wait() != 0 for run in runs) else 0)
    sys.exit(1 if play(shots, names) else 0)


if __name__ == "__main__":
    main()
