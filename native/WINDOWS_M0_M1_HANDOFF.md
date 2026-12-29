# Windows Codex prompt | AI Atlas M0 and M1

Verify both frozen Mac releases on Windows while the Mac develops M2. Return separate M0 and M1 reports in chat. Keep the existing Windows checkout, browser game, curriculum, plans, saves and references intact. No edits to shared content, commits, pushes, merges, upgrades, purchases or cloud resources. Ask Pranav for administrator or personal licence actions. Use offscreen, silent automation only. Do not fall back to a visible launch or record the desktop. These controls supersede any interactive instructions in the older logs.

| Baseline | Detached HEAD | Expected map |
| --- | --- | --- |
| M0 | `18c6000c2aa4e5ecbde6fdea599fb91c4cc6adf6` | L_M0 |
| M1 with evidence | `2166740570dec48ddd0d31613db082bd595c22ad` | L_Emberfall |

M1 source was tested at `c99a1e11ebbc7e02eac4de8f4b0e4bebdb9e24d1`. The M1 pin includes the same project and the Mac evidence. Do not follow the moving branch after checkout.

## What the Mac pushed to GitHub

Repository [p-kowadkar/data-master](https://github.com/p-kowadkar/data-master/tree/awakening-mac), branch `awakening-mac`. Mac is primary. No merge into main. Read native/DEVELOPMENT_LOG.md at the branch tip for M2 progress and exact test evidence. Each milestone below is available from Git history.

- M0 -- UE 5.8.4 C++ third-person project, scoped LFS rules, L_M0, Mac AppKit input fix, Xcode 27.3 and Metal build, signed Mac package launch, clean clone rebuild and browser regression checks. [Mac log](Evidence/M0-mac.log.txt).
- M1 -- L_Emberfall well, stair, roof, belfry, ladder and drain. Jog, sprint, jump, mantle, dodge, interaction, shared first/third-person aim and Spark. [Collision view](Evidence/M1-collision.svg), [Mac build and input log](Evidence/M1-Mac.log.txt), [timings](Evidence/M1-Mac-frames.csv), [two-minute silent replay](Evidence/M1-Mac.mp4). Ten movement laps passed. Three warm offscreen Mac runs averaged 180.7 fps, frame p95 6.27 ms. A 669 ms startup gap preceded play. Two earlier desktop attempts lost synthetic Shift. No hands-on feel, human playtest or Windows result is implied.
- Source, config, assets, tooling and evidence travel with Git and LFS. Mac app bundles, Windows executables, engine installations, IDE files, cache and local logs stay local. Rebuild for Windows. Preserve the existing browser app. Do not upgrade the engine to open a newer checkout.

## Pull and continue on Windows

Use this **separate working checkout** to follow Mac progress. Do not use either pinned clone for development. In an existing clean clone with the correct origin, fetch before switching branches. Stop on errors or local edits. Never reset someone else's work. If this is the first checkout use `git clone --branch awakening-mac https://github.com/p-kowadkar/data-master.git AIAtlas-Work` and enter AIAtlas-Work. For an existing clone use the block below. Git can create the local tracking branch on the first switch.

```powershell
git remote get-url origin
git status --short --branch
git lfs install --local
git fetch origin awakening-mac
git switch awakening-mac
git pull --ff-only origin awakening-mac
git lfs pull
git lfs fsck
git rev-parse HEAD
git status --short --branch
```

Read the latest development log before continuing. Use the UE build commands in that log with the map appropriate to the revision. Only take on Windows changes when assigned. Coordinate binary level ownership with the Mac first. The verification task below is read-only apart from local build and evidence output.

## Prepare

Audit free disk, Windows version, CPU, RAM, discrete GPU, VRAM, NVIDIA driver, AC power, UE patch, VS workloads, MSVC, Windows SDK, Python, Git LFS and FFmpeg. Verify UE 5.8.4 in Engine/Build/Build.version. Record any blockers. From a new short parent directory with space, run PowerShell with a separate clone per baseline.

```powershell
$ErrorActionPreference = 'Stop'
function Confirm-AtlasCommand {
    if ($LASTEXITCODE -ne 0) { throw "Command failed with $LASTEXITCODE" }
}
$Pins = [ordered]@{
    M0 = '18c6000c2aa4e5ecbde6fdea599fb91c4cc6adf6'
    M1 = '2166740570dec48ddd0d31613db082bd595c22ad'
}
foreach ($Item in $Pins.GetEnumerator()) {
    $Dir = "AIAtlas-" + $Item.Key
    if (Test-Path $Dir) { throw "Use a new parent folder" }
    git clone --no-checkout --branch awakening-mac https://github.com/p-kowadkar/data-master.git $Dir
    Confirm-AtlasCommand
    Push-Location $Dir
    try {
        git lfs install --local
        Confirm-AtlasCommand
        git switch --detach $Item.Value
        Confirm-AtlasCommand
        if ((git rev-parse HEAD) -ne $Item.Value) { throw "Wrong revision" }
        git lfs pull
        Confirm-AtlasCommand
        git lfs fsck
        Confirm-AtlasCommand
        git status --short --branch
    } finally { Pop-Location }
}
```

## Verify each pin independently

Read plan/KICKOFF_PROMPT.md, plan/awakening/ENGINEERING.md, plan/awakening/PRODUCTION.md and native/DEVELOPMENT_LOG.md in the corresponding clone. Save local evidence under native/.local/Windows-M0 or native/.local/Windows-M1. Stop that baseline on a wrong revision or command failure. Continue independent checks if possible.

1. Use the logged Windows Build.bat command for AIAtlasEditor Win64 Development. Recompute every absolute path in the active clone. Run UnrealEditor-Cmd.exe with the logged Python commandlet, `-RenderOffscreen -nullrhi -unattended -nosplash -nosound -NoAnalytics -nop4`. M0 requires verify_m0.py and AIATLAS_M0_OK. M1 requires verify_emberfall.py and AIATLAS_A03_OK.
2. Package with the logged RunUAT.bat BuildCookRun command, selecting the map above, and a separate archive per clone. Pass `-AdditionalCookerOptions="-RenderOffscreen -nullrhi -nosound -nosplash"`. Require exit 0 and the actual archived EXE. No copying generated directories, credentials or cached project binaries.
3. Run the packaged game with `-RenderOffscreen -unattended -nosplash -nosound -NoAnalytics -d3d12 -windowed -ForceRes -ResX=1920 -ResY=1080`, a fresh absolute -UserDir for each test and a finite timeout. Use a hidden process, no console window. Require the correct map, BP_ThirdPersonGameMode_C, D3D12 on the discrete adapter and clean exit. If the platform cannot render offscreen, record the gap. M0 adds `-seconds=12 -ExecCmds="r.HighResScreenshotDelay 45,HighResShot 1"`. Inspect the saved viewport screenshot for the third-person mannequin and floor.
4. M1 only, run 10 movement laps in the editor game target with `-game -nullrhi -RenderOffscreen -unattended -nosound -nosplash -NoAnalytics -UseFixedTimeStep -FPS=60 -AtlasRoute`. Validate the log with native/Tools/verify_route.py. Include well, low eave, missed jump, dodge, camera swaps, cover, cooldown, single release and three climbs.
5. M1 only, run two separate packaged processes with the offscreen flags from step 3. Profile with `-AtlasRoute -AtlasCleanRoute -AtlasProfile -AtlasLaps=4 -seconds=200` at 1080p Medium, on AC. Capture with `-AtlasRoute -AtlasCleanRoute -AtlasCapture=3600 -AtlasLaps=6 -benchmark -fps=30`. Sample VRAM and memory during profiling. Check verify_route.py with `--profile --clean --laps 4` or `--clean --frames 3600 --laps 6` respectively. Use route_timings.py on the CSV and FFmpeg as in the M1 log for the silent uncut 120-second video. Do not mix capture with timing. Label results offscreen. A human observation must come from a person.
6. Report both full hashes, exact versions, commands, elapsed times, logs, screenshots, game evidence, hitches over 100 ms, issues, untested items and final clean Git status. If a check fails, include the first actionable error. Leave the Mac branch untouched.
