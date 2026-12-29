# AI Atlas | Game design

**29 December 2026 · How the game plays, how it teaches, and how it ends**

**Current 3D direction** · Start with [The Awakening](awakening/README.md) and its [production plan](awakening/PRODUCTION.md). The earlier proposal below documents the browser experiment and preserves the original exam and writing guidance. Its uniform lesson order, React 3D stack and sequence of future steps have been superseded for the native game.

The player learns an idea, tries it by hand, beats small enemies with it, and then writes the code. At the end, Sage tests everything with real projects. The player leaves with working git repos to show in an interview.

## One lesson

There are 115 lessons. Each one runs in the same order.

1. **Teach.** About a minute. Sage or someone local walks with the hero and shows the idea on something in the world, with one worked example.
2. **Try it by hand.** The hero does one step of the idea: drags the boat downhill, or seats the letters. There is no code and no way to fail.
3. **Skirmishes.** Two or three small enemies turn up. Each falls to one quick strike.
   - *Predict:* what does this return?
   - *Spot:* which line is broken?
   - *Fill:* complete one blank in a line.

   A wrong strike costs health, and the enemy shows why it was wrong.
4. **Elite fight.** The hero repairs a broken Python spell, and the machine in the scene runs on the hero's code.

## One region

There are 14 regions. Lessons are places to walk between, and the journal keeps fast travel.

A **region boss** closes each one. The fight has several phases, mixes every lesson in the region and gives no hints. Its phases come from that region's strikes and repairs, in a new order on each attempt.

## The ending: Sage's exam

After the last region, Sage reveals that he made this world to teach the hero. Now he is the final boss.

| Trial | What the hero builds | Live attack |
| --- | --- | --- |
| 1 | An end-to-end ML pipeline: data, training, evaluation, serving | Yes |
| 2 | A RAG service over a set of documents | Yes |
| 3 | An MCP server with working tools | Yes |
| 4 | An agent from scratch: tool loop, memory, guardrails | No |
| 5 | A chatbot website, deployed | Yes |
| 6 | Evaluation and monitoring for one of the others | No |

Each trial has a brief from Sage and a starter template. The hero builds it in their own GitHub repo.

- **Repo checks.** The template's tests run in GitHub Actions on every push, and the game reads the result.
- **Live attack.** The hero gives the game a deployed URL. Sage sends it real requests and checks the answers.
- **Keys.** Starters call models through OpenRouter with the hero's own key. The game never asks for a key.

**Failing one trial.** Sage sends the hero back to the regions that trial covers. He is gone from those regions: no lectures, no hints, no nudges. The hero has to beat each of those region bosses again to return and retry.

**Passing all six.** The last page of the journal lists the six repos as the hero's portfolio.

## How Sage talks

These rules cover everything the game teaches with: lectures, quests, hints, feedback and the notes after a win.

- One idea in each sentence. Aim for 15 words or fewer, and split anything over 20.
- Use everyday words. Explain a technical word the first time it appears, in the same sentence or the next one.
- Show an example with real numbers before stating the rule.
- Say what a thing does before saying what it is called.
- There is no length cap. Clear and longer beats short and dense.

### The four parts of a quest

| Part | What it holds |
| --- | --- |
| **Story** | Who needs help and what is going wrong, in two to four short sentences |
| **Example** | One small case with real inputs, the right answer, and how to get there by hand |
| **Your job** | What the spell must return, in one or two sentences |
| **Rules** | Edge cases, one per line, only when the quest has them |

In `scrolls.json` these are `story`, `example` (`inputs`, `result` and `text`), `job` and `rules`. The game draws the example's inputs and answer from the data, and a test runs every example through the real answer.

## 3D

The game becomes a walkable low-poly world. Scenes are already separate from quest logic, so lessons, saves, the Python sandbox and its tests stay. The 2D view stays as a fallback for weaker devices.

- **Stack:** React 19, three, React Three Fiber, drei and rapier.
- **Models:** free CC0 packs, such as KayKit and Quaternius. Bosses are built from simple shapes.
- **Machines:** quest drawings first appear on boards in the world, then become moving machines, region by region.

## Build order

Historical browser proposal. Use the [native milestones](awakening/PRODUCTION.md#route-to-the-first-playable) for the new game.

| Step | Work | Then |
| --- | --- | --- |
| 1 | This page | Done |
| 2 | Simple English and the four-part quest, across the whole game | Done |
| 3 | The full lesson loop in Emberfall, on the 2D stage | Built, waiting for the playtest |
| 4 | Emberfall in 3D | Playtest |
| 5 | Every other region: lesson loop, then its 3D set | |
| 6 | One Sage trial from end to end (RAG), including exile | Playtest |
| 7 | The other five trials, the reveal and the portfolio page | |

Step 3 is 2D on purpose. If the loop isn't fun there, 3D won't save it. Emberfall's 30 strikes are written by hand and checked by running them. Building strikes from the repairs comes with step 5.
