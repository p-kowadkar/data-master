# AI Atlas -- The Awakening

## M0 | 29 December 2026 | Mac

Starting revision `bbf7d39a37c6a490f51decfeb97ce03b66b448f0` on `awakening-mac` matched GitHub main. The adjacent browser worktree had independent edits. Keep the source lessons, browser game and project plans in their original locations. [Production criteria](../plan/awakening/PRODUCTION.md) define A01 and A02. Windows evidence is pending.

### Mac results

Tested the project tree in `8f807a46e054948f0029156e0cd43fb8a2609c7a`. Local Mac Development builds use arm64, Metal SM6, a simple lit floor and template input. These tests covered startup and shutdown on L_M0. Movement, assist settings and traversal remain untested. M1 has not started.

| Check | Observed |
| --- | --- |
| A01 host | Xcode first launch, arm64 C++20 executable, Metal compile and link passed. The native editor module linked using the bundled .NET SDK. |
| A01 package | The final clean BuildCookRun took 86.80 s. The cook reported zero errors and warnings. AutomationTool exited 0. The arm64 app passed strict signature verification. [Selected build and runtime logs](Evidence/M0-mac.log.txt) |
| Desktop launch | Launch Services opened the 815 MiB app from the final clean build, both at normal window size and forced 1080p. In the 1080p run, a fresh profile loaded `BP_ThirdPersonGameMode_C` on L_M0 using the M5 Pro. Engine init 1.92 s, map load 0.037 s, timed exit clean. These are startup observations only. |
| A02 repository | Independent local clone via `git clone --no-local --no-checkout --branch awakening-mac`, then local LFS setup, checkout, pull and `git lfs fsck`. All 140 uassets and one umap hydrated (131,824,383 bytes). No Binaries, Intermediate, Saved or project DDC copied. Shared engine and system caches remained available. |
| A02 rebuild | Clean editor target 33.48 s. The [editor check](Tools/verify_m0.py) reopened L_M0, verified the start, floor, native Blueprint parents, game mode assignments and skeletal mesh, and returned `AIATLAS_M0_OK` with zero errors and warnings. Git status was clean after repackaging. |
| Browser | The web, volumes, pipeline and plan Git trees match `bbf7d39`. An isolated export passed `npm test`, `npm run validate` and `npm run build`. The local save suite passed all 25 checks, including legacy progress and blocked storage. The disposable copy targeted Chrome because Edge was absent. No existing browser profile was used. |

[Packaged Mac startup frame](Evidence/M0-mac.png) from the standard window with a 1920 × 1080 HighResShot. The Mac reports a scaled desktop of 1512 × 982 points and picked a 1280 × 720 window. A separate run with `-windowed -ForceRes -ResX=1920 -ResY=1080` produced a 1920 × 1080 frame at screenshot multiplier 1. Medium settings and 100% resolution quality loaded. The forced window showed a lower camera angle than the normal window. Recheck focus and camera pitch on real input at A06. No FPS result is claimed.

**Startup fix.** Two startup frames showed the camera pointed down. An A/B launch using AppKit mouse handling restored the view behind the character. The Mac-only `Config/Mac/MacEngine.ini` selects this path with normal mouse capture. The packaged retest used no camera override. Check mouse feel and focus changes during M1.

**Open observations.** UnrealBuildTool warned about a missing `metal_irconverter_ext` include directory in the installed engine. No engine changes were needed to build. CoreAudio warned that it could not query the sample rate (2003332927), then initialized the mixer. L_M0 has no authored audio. Audible output remains unverified. Vite emitted its large-chunk warning.

**Source control.** The default Android File Server plugin wrote a generated token into the project configuration during initial editor setup. It was removed before publication. The desktop project disables this unused plugin. On any later platform change check generated configuration again before staging. Keep local credentials, package version counters, generated signing resources and build output out of Git.

### Host and tools

- Mac17,9, Apple M5 Pro (15 CPU, 16 GPU), 24 GB unified memory, Metal 4, AC power. 341.9 GB free at audit on the internal APFS SSD. macOS 27.3.1 (26C91).
- Xcode 27.3 (27C47), macOS SDK 27.3, Apple Clang 21.0.0. Existing license check succeeded. First-launch status changed from 69 to 0 after `xcodebuild -runFirstLaunch`. A native arm64 C++20 executable compiled, linked and ran.
- Epic Games Launcher 20.3.13. Installed UE 5.8.4, CL 58902052, in `/Users/Shared/Epic Games/UE_5.8`. Editor includes arm64. Bundled .NET SDK 10.0.203. Check `Engine/Build/Build.version` on each host because the project association records only 5.8.
- [Epic's Mac matrix](https://dev.epicgames.com/documentation/en-us/unreal-engine/macos-development-requirements-for-unreal-engine?application_version=5.8) recommends Xcode 26.1.1. [Apple's compatibility table](https://developer.apple.com/xcode/system-requirements) ends its host range at macOS 26.x. The installed `Engine/Config/Apple/Apple_SDK.json` allows through 27.9.0. Retain the installed pair and test actual packages.
- Git 2.54.0 (Apple Git-157), Git LFS 3.8.1 via Homebrew. Worktree-specific filters and hooks use Git's worktreeConfig extension. The browser checkout retains its previous hooks path. Native attributes leave web, plan and volumes unfiltered. VS Code Insiders 1.152.0 is present. Blender is optional.
- Metal Toolchain 27C47 installed via `xcodebuild -downloadComponent MetalToolchain`. Apple Metal 32023.928 compiled an air64 compute kernel. `metallib` linked a 3,505-byte macOS Metal library. These were temporary host tests under `native/.local/`.

### Project and assets

One module, `AIAtlas`, builds both Game and Editor targets. The editor and game open `/Game/Atlas/Maps/L_M0`. This is an empty test floor with a PlayerStart, sun, sky and third-person character. There are no Emberfall mechanics in M0. No services, account integrations, runtime Python or marketplace content were added. The verification script runs in the editor process only.

| Repository paths relative to AIAtlas | Source and handling |
| --- | --- |
| Source, Config/DefaultInput.ini, Content/ThirdPerson/Blueprints | Epic Games, UE 5.8.4 Templates/TP_ThirdPerson, base C++ classes, input and Blueprints. Renamed the module, trimmed unused dependencies and resaved the three Blueprints against their new C++ parents. Excluded variant games and their example levels. |
| Content/Characters, Content/Input | Epic Games, Templates/TemplateResources/High, Characters and Input packs. Kept the original mount paths, including Quinn and the animation and input references. |
| Content/Atlas/Maps/L_M0.umap | AI Atlas test level, created in Unreal Editor. References the engine's BasicShapes cube. No engine source or engine binaries in Git. |

Retain Epic's copyright notices and the [Unreal Engine terms for Examples](https://www.unrealengine.com/eula/unreal). Treat Epic's template assets separately from original project content. The native Git attributes store Unreal packages in LFS. Keep an owner for each binary level and coordinate before editing it.

### Mac reproduction

From the repository root with the Launcher 5.8.4 installation, Xcode 27.3 and its Metal component selected, use a standalone clone with LFS hydrated. Stop on any nonzero exit or missing success marker.

```zsh
E="/Users/Shared/Epic Games/UE_5.8/Engine"
P="$PWD/native/AIAtlas/AIAtlas.uproject"
xcodebuild -checkFirstLaunchStatus
xcrun -sdk macosx metal --version
git lfs fsck
"$E/Build/BatchFiles/Mac/Build.sh" AIAtlasEditor Mac Development -Project="$P" -architecture=arm64 -WaitMutex -NoHotReloadFromIDE -MaxParallelActions=6
"$E/Binaries/Mac/UnrealEditor-Cmd" "$P" -run=pythonscript -script="$PWD/native/Tools/verify_m0.py" -EnablePlugins=PythonScriptPlugin -unattended -nop4 -nosplash -nullrhi -nosound -stdout -FullStdOutLogOutput -NoAnalytics
"$E/Build/BatchFiles/RunUAT.sh" BuildCookRun -project="$P" -nop4 -unattended -utf8output -platform=Mac -architecture=arm64 -clientconfig=Development -map=/Game/Atlas/Maps/L_M0 -build -cook -stage -pak -iostore -package -archive -archivedirectory="$PWD/native/Packages"
codesign --verify --strict --verbose=2 native/Packages/Mac/AIAtlas.app
open native/Packages/Mac/AIAtlas.app
```

The verification command should log `AIATLAS_M0_OK` and the package step should log `BUILD SUCCESSFUL`. Signing is local and ad hoc. The bundle is for development on this Mac. Distribution and notarization are outside M0. The macOS app writes to its container under `~/Library/Containers/local.aiatlas.AIAtlas/Data/Library/`. Check `Logs/AIAtlas/AIAtlas.log` for the RHI, GPU, game class, map and exit. The generated bundle and local diagnostic logs are ignored.

### Windows handoff | untested

Use the i7-9750H laptop with 32 GB RAM and RTX 2060. Confirm OS, actual dedicated VRAM, driver, power, disk headroom and which GPU Unreal selects. The earlier Windows disk and Git LFS numbers in the plan are historical. Check before installing. Use the Launcher 5.8.4 build with templates and the Win64 target. Do not convert the project or edit binary assets during this reproduction.

Follow [Epic's UE 5.8 Visual Studio requirements](https://dev.epicgames.com/documentation/en-us/unreal-engine/setting-up-visual-studio-development-environment-for-cplusplus-projects-in-unreal-engine?application_version=5.8). Use Visual Studio 2022 17.14 with MSVC 14.44.35211 or newer within 14.44, or VS 2026 with the 14.50 LTSC tools at 14.50.35723 or later within that range. These patch floors avoid the exclusions in `Engine/Config/Windows/Windows_SDK.json`. Include the C++ desktop and game workloads and Windows SDK 10.0.26100. Record the exact MSVC and SDK from the build output.

Use PowerShell in a fresh parent folder. Set `$UE` to the local install path. Keep the existing Windows checkout intact.

```powershell
$ErrorActionPreference = 'Stop'
function Confirm-AtlasCommand {
    if ($LASTEXITCODE -ne 0) { throw "Previous command exited with $LASTEXITCODE" }
}
Get-PSDrive -PSProvider FileSystem
nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv
git lfs version
Confirm-AtlasCommand
git clone --no-checkout --branch awakening-mac https://github.com/p-kowadkar/data-master.git AIAtlas-M0
Confirm-AtlasCommand
Set-Location AIAtlas-M0
git lfs install --local
Confirm-AtlasCommand
git switch --detach 18c6000c2aa4e5ecbde6fdea599fb91c4cc6adf6
Confirm-AtlasCommand
git lfs pull
Confirm-AtlasCommand
git lfs fsck
Confirm-AtlasCommand
git rev-parse HEAD
git status --short --branch

$UE = 'C:\Program Files\Epic Games\UE_5.8'
$E = Join-Path $UE 'Engine'
$V = Get-Content "$E\Build\Build.version" -Raw | ConvertFrom-Json
if ("$($V.MajorVersion).$($V.MinorVersion).$($V.PatchVersion)" -ne '5.8.4') { throw 'Check engine patch' }
$V
$P = (Resolve-Path 'native\AIAtlas\AIAtlas.uproject').Path
$Check = (Resolve-Path 'native\Tools\verify_m0.py').Path
$Archive = Join-Path $PWD.Path 'native\Packages'
& "$E\Build\BatchFiles\Build.bat" AIAtlasEditor Win64 Development "-Project=$P" -WaitMutex -NoHotReloadFromIDE
Confirm-AtlasCommand
& "$E\Binaries\Win64\UnrealEditor-Cmd.exe" $P -run=pythonscript "-script=$Check" -EnablePlugins=PythonScriptPlugin -unattended -nop4 -nosplash -nullrhi -nosound -stdout -FullStdOutLogOutput -NoAnalytics
Confirm-AtlasCommand
& "$E\Build\BatchFiles\RunUAT.bat" BuildCookRun "-project=$P" -nop4 -unattended -utf8output -platform=Win64 -clientconfig=Development -map=/Game/Atlas/Maps/L_M0 -build -cook -stage -pak -iostore -package -archive "-archivedirectory=$Archive"
Confirm-AtlasCommand
Start-Process -FilePath "$Archive\Windows\AIAtlas.exe" -ArgumentList '-windowed -ResX=1920 -ResY=1080 -log -NoAnalytics' -Wait
git status --short --branch
```

Confirm the editor check marker and AutomationTool exit 0. If the CLI returns success without a package, record the missing artifact as a failed check. Verify the packaged EXE loads L_M0 with BP_ThirdPersonGameMode_C and the camera behind the mannequin. Record D3D12, the selected adapter, visible scene, any warnings, exit and clean Git status here. Rebuild from a clean Windows checkout before closing the two-host M0 gate. Record the reviewed Git revision alongside the Windows evidence. Coordinate ownership of L_M0 with the Mac branch before any edits. M1 awaits review.

## M1 | 29 December 2026 | Mac primary

Windows is running UE 5.8 per Pranav. The exact patch, M0 rebuild and Windows play results remain open. [Independent M0 verification prompt](WINDOWS_M0_HANDOFF.md) pins `18c6000c2aa4e5ecbde6fdea599fb91c4cc6adf6` while this branch advances. Do not resave the Mac-owned map during verification.

### A03 | Festival square

L_Emberfall is the new startup and game map. L_M0 remains in the project. The red banner marks the kitchen stair and 120 cm parapet. Drop off the far side past the firing slit and cross into the channel. Both slopes lead out, with two bridges above the drain. A raised ladder faces the market. The well, belfry, stalls, awnings, banners, architecture and palette are original blockout work in Content/Atlas using Epic's engine primitives. No external art, audio or attribution was added. See the M0 asset notes for template terms.

The [collision view](Evidence/M1-collision.svg) projects the reopened map's world bounds, with bridges above the drain. Red marks the low eave, orange the roof, ochre the steps and turquoise the ramps. The labels are annotations. The ladder has interaction geometry only. The editor reported `AIATLAS_A03_OK`, 61 blockers on Pawn and Visibility, 15 movable ladder pieces, zero errors and warnings. Physical route tests follow separately.

To validate from the repository root on Mac after building AIAtlasEditor, run

```sh
E="/Users/Shared/Epic Games/UE_5.8/Engine"
P="$PWD/native/AIAtlas/AIAtlas.uproject"
"$E/Binaries/Mac/UnrealEditor-Cmd" "$P" -run=pythonscript -script="$PWD/native/Tools/verify_emberfall.py" -EnablePlugins=PythonScriptPlugin -unattended -nop4 -nullrhi -nosound -NoAnalytics
```

Read the SVG under AIAtlas/Saved. The checked-in map is ready to use. Only the map owner should run build_emberfall.py, which requires `-RebuildEmberfall` to replace tagged actors on an existing map.

### A04 | Traversal

The existing Blueprint pawn uses Enhanced Input. WASD and mouse or the sticks steer. Hold left Shift or left stick click for 7.5 m/s sprint, release for 5 m/s jog. Space or South jumps and catches a 50–130 cm ledge with a 160 ms buffer. Climbing tests both sweeps with the pawn capsule and sweeps again during motion. Left Ctrl or East while moving dodges up to 3 m. X or West inspects the well. The HUD shows the inscription. Animation remains the template mannequin.

The arm64 editor module compiled. [Movement log](Evidence/M1-movement.log.txt) records 10 complete physical loops at each of two fixed simulation rates, 60 Hz and 30 Hz. Both passed well interaction, rejection under the eave, a missed jump to the street, dodge and recovery. Each lap checks stairs, mantle, roof, street, drain and return heights. The opt-in driver sends button events through the player controller and steers through DoMove and control rotation, with no teleport. These tests cover logic, with no GPU timing or human input claims.

```sh
"$E/Binaries/Mac/UnrealEditor-Cmd" "$P" -game -nullrhi -nosound -unattended -stdout -FullStdOutLogOutput -NoAnalytics -UseFixedTimeStep -FPS=60 -AtlasRoute
```

Require `ATLAS_EDGE_OK`, `ATLAS_ROUTE_OK laps=10` and no `ATLAS_FAIL`. Repeat at 30. The command-line driver is disabled in Shipping.

### A05 | Spark and the market shortcut

V or right stick click swaps cameras on the same pawn. Hold right mouse or left trigger to focus, then left mouse or right trigger casts Spark. Both cameras share an eye ray. A sweep from the eye to the rod tip and a trace from the tip to the target stop at cover. A gold reticle with longer arms marks the bell. A hit plays the original struck-metal effect and gives a text cue. The ladder drops 4.5 m once per visit. X or West at the base climbs it. First-person gloves, bracers and rod are primitive placeholders. The bell sound in Content/Atlas/Audio is an original procedural one-shot generated by Tools/make_bell.py.

A failed centre shot hit the decorative seal instead of the body. The six visible bell meshes now share a hit tag. Other decorative meshes have actor collision disabled explicitly. The updated [collision view](Evidence/M1-collision.svg) covers 66 blockers. Reopened map check passed with zero errors and warnings.

[Retest](Evidence/M1-spark.log.txt) passed 10 laps at 60 Hz, including three climbs using the deployed ladder. The driver verifies a moving sprint swap, a blocked shot, first-person aim at the same point, cooldown across a switch back, a second hit and exactly one release. Check the log markers even if the editor exits zero. The failing probe also returned zero.

### A06 | Repeatable Development runs

Rebuild AIAtlasEditor using the M0 command. Use the Emberfall validation command from A03. For Mac packaging from the repository root use

```sh
"$E/Build/BatchFiles/RunUAT.sh" BuildCookRun -project="$P" -nop4 -unattended -utf8output -platform=Mac -architecture=arm64 -clientconfig=Development -map=/Game/Atlas/Maps/L_Emberfall -build -cook -stage -pak -iostore -package -archive -archivedirectory="$PWD/native/Packages"
APP="$PWD/native/Packages/Mac/AIAtlas.app"
codesign --verify --strict "$APP"
open -n "$APP"
```

For automation, close manual sessions first. Launch a fresh profile for each test. Use the Mac app container as the parent so sandboxed writes succeed. Preserve the packaged game log, whose `ATLAS_OUTPUT` line locates the timing CSV or frames.

```sh
D="$HOME/Library/Containers/local.aiatlas.AIAtlas/Data/Library"
U="$D/M1Profile-$(date +%s)"
open -g -j -n -W "$APP" --args -windowed -ForceRes -ResX=1920 -ResY=1080 -RenderOffscreen -MetalOffscreenOnly -nosound -NoSplash -NoAnalytics -unattended -UserDir="$U" -AtlasRoute -AtlasCleanRoute -AtlasProfile -AtlasLaps=4 -seconds=200
python3 native/Tools/verify_route.py "$U/Saved/Logs/AIAtlas.log" --profile --clean --laps 4
python3 native/Tools/route_timings.py "$U"/Saved/Route/*/frames.csv
```

The profile runs the same roof route four times, with a separate startup segment and a warm-up lap. Exclude both from warm numbers. Time intervals come from the monotonic clock across successive pawn component ticks. Game and GPU times come from Unreal's GGameThreadTime and RHIGetGPUFrameCycles counters and can lag by a frame. Missing zero-valued counters are excluded and coverage is shown. P95 is nearest rank. Intervals above 100 ms are listed individually. The camera and pawn run at variable time during profiling. Capture mode writes viewport frames in a separate process.

**Windows M1 follow-up after M0** -- Leave the detached M0 checkout untouched. In another clean clone, fetch `awakening-mac`, detach at the tested M1 source commit listed below, install local LFS filters, pull and fsck. Reuse the M0 host audit, UE version check, Build.bat and packaging command with the new checkout paths. Set the Python script to `native\Tools\verify_emberfall.py` and change the map to `/Game/Atlas/Maps/L_Emberfall`. Require `AIATLAS_A03_OK`, Win64 AutomationTool exit 0 and the archived EXE. Run a manual session, then the timed test.

```powershell
$RunDir = Join-Path $PWD.Path ("native\.local\WinM1-" + (Get-Date -Format yyyyMMddHHmmss))
New-Item -ItemType Directory -Path $RunDir | Out-Null
$ArgsList = '-windowed -ForceRes -ResX=1920 -ResY=1080 -NoSplash -NoAnalytics -unattended -AtlasRoute -AtlasCleanRoute -AtlasProfile -AtlasLaps=4 -seconds=200 -UserDir="' + $RunDir + '"'
Start-Process -FilePath "$Archive\Windows\AIAtlas.exe" -ArgumentList $ArgsList -Wait
python native\Tools\verify_route.py "$RunDir\Saved\Logs\AIAtlas.log" --profile --clean --laps 4
Confirm-AtlasCommand
$Frames = Get-ChildItem "$RunDir\Saved\Route" -Recurse -Filter frames.csv
python native\Tools\route_timings.py $Frames.FullName
Confirm-AtlasCommand
```

Confirm the actual D3D12 adapter, 1080p resolution, medium quality and AC power. Sample VRAM during play using nvidia-smi. Report driver, RAM, VRAM, launch time, warm measurements and hitches. Save the uncut route separately with the capture flags below using another fresh UserDir. Keep the M0 and M1 reports separate. No map saves or Windows pushes are necessary.

**Desktop and input findings.** Keep automated runs off the foreground desktop. The first windowed 1080p profile stopped on lap 3 and an early capture stopped on lap 4 because the synthetic Shift state was lost on the drain return. Holding it across waypoints alone did not fix this. Neither partial run contributes to the timing table. Long captures and profiles now inject the held Enhanced Input sprint action each tick. The separate headless regression still generates Shift events and checks sprint speed and target continuity. Real keyboard release, focus loss, rapid re-press, controller feel and audible bell playback need hands-on verification. The normal game still uses the player's Enhanced Input bindings.

At 720p the initial third-person view put the mannequin's head under the crosshair. The revised spring arm sits 55 cm to the side and converges on the shared aim point. The camera switch now marks a cut to discard stale motion vectors. The HUD projects Spark from the rod or right hand, uses a larger minimum font and checks the same ledge clearance as the mantle action. A short fixed-time capture preroll allows the scene to appear before the first saved frame.

**Uncut recording.** Use a different process and profile for capture. Never include screenshot readback or encoding in frame timings. Record just the game viewport with no system or microphone audio.

```sh
U="$D/M1Capture-$(date +%s)"
open -g -j -n -W "$APP" --args -windowed -ForceRes -ResX=1920 -ResY=1080 -RenderOffscreen -MetalOffscreenOnly -nosound -NoSplash -NoAnalytics -unattended -UserDir="$U" -AtlasRoute -AtlasCleanRoute -AtlasCapture=3600 -AtlasLaps=6 -benchmark -fps=30
python3 native/Tools/verify_route.py "$U/Saved/Logs/AIAtlas.log" --laps 6 --clean --frames 3600
F=$(find "$U/Saved/Route" -name '00000.jpg' -print -quit)
ffmpeg -framerate 30 -i "$(dirname "$F")/%05d.jpg" -frames:v 3600 -c:v libx264 -preset medium -crf 24 -maxrate 2800k -bufsize 5600k -pix_fmt yuv420p -movflags +faststart native/.local/M1-route.mp4
```

On Windows omit Mac-specific launcher and Metal flags. For an interactive test launch the app directly without any replay flags. The recording is a continuous fixed-step demonstration driven by the test component. It cannot supply a first-time player's observation.

### A06 | Mac results

**Tested M1 source** `c99a1e11ebbc7e02eac4de8f4b0e4bebdb9e24d1` on awakening-mac. This is the M1 revision for Windows verification after M0. [Build and test log excerpts](Evidence/M1-Mac.log.txt) and [uncut Mac route](Evidence/M1-Mac.mp4).

- Xcode 27.3, UE 5.8.4. AIAtlasEditor and AIAtlas arm64 compiled. Final incremental BuildCookRun 48.76 s, cook zero errors and warnings, exit 0. The locally signed 816 MiB package passed strict signature verification. The missing Metal converter include-directory warning from M0 remains. No engine modifications.
- Final headless regression checked ten laps and all edge cases. The replay process ran six laps and the recorder saved 3,600 consecutive viewport frames after preroll. The silent H.264 recording is 1920 × 1080 at 30 fps, 120.000 seconds, verified by ffprobe and a full decode. It includes the kitchen stair, mantle, shot, street drop, drain return and deployed shortcut. The MP4 uses 40,994,311 bytes of scoped LFS storage. Raw captures, local logs and the app stay out of Git.
- MacBook Pro M5 Pro, 24 GB unified memory, AC power. First foreground package before camera refinements took 0.90 s for engine initialization and 0.024 s for Emberfall. Final build with a fresh offscreen profile took 0.61 s and 0.020 s respectively. Existing system and engine caches were available.
- Profile conditions were **offscreen Metal, 1920 × 1080, Medium, no audio or display presentation**. This measures the rendered blockout only. A normal window with audio, input latency, the future chamber transition and worst swarm have no comparable result yet.

| Lap | Frames | Seconds | FPS | Game p50 ms | GPU p50 ms | Frame p95 ms | Max ms | >100 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Start | 251 | 1.17 | 214.5 | 0.41 | 4.51 (247/251) | 2.54 | 669.08 | 1 |
| Warm-up | 4435 | 24.70 | 179.5 | 1.05 | 5.41 | 6.11 | 40.96 | 0 |
| Roof 1 | 4457 | 24.75 | 180.1 | 1.17 | 5.40 | 6.30 | 8.66 | 0 |
| Roof 2 | 4480 | 24.75 | 181.0 | 1.20 | 5.39 | 6.27 | 20.27 | 0 |
| Roof 3 | 4482 | 24.75 | 181.1 | 1.18 | 5.40 | 6.26 | 7.41 | 0 |
| Three warm laps | 13419 | 74.24 | 180.7 | 1.19 | 5.40 | 6.27 | 20.27 | 0 |

Hitch on lap 0, frame 251 at settle took 669.0756 ms (game 0.5298 ms, GPU 4.7934 ms).

[Raw per-frame data](Evidence/M1-Mac-frames.csv). The startup gap fell before movement. The log does not identify its cause. System swap stayed at 3,565.25 MiB and memory pressure stayed at level 1 throughout the five-second samples. Peak sampled app RSS was 1,737.5 MiB. These are host and process readings, not a GPU memory budget. No warm interval exceeded 100 ms.

**Review gate.** The Mac implementation and automated route checks are ready for review. Mantling and ladder use still move a placeholder mannequin without dedicated climbing animation. Verify feel, obstruction, focus and audio in a manual session. Observe a new player before describing the route, then record one spontaneous action verbatim and any help given. No unprompted observation was available in this session. Windows M0 verification and the separate M1 package, timing and recording are pending. Stay at M1 until review.

## M2 | 29 December 2026 | Mac primary

Windows should start with the [combined pinned M0 and M1 handoff](WINDOWS_M0_M1_HANDOFF.md). All new automated runs are offscreen. UE, Xcode and the web and planning trees remain unchanged.

### Runtime decision

Use a bounded C++ evaluator for the prologue. It parses a labelled Python subset and produces data only. Full Python and a separately isolated cross-platform runtime remain open. The installed 5.8.4 WebBrowser/Private/WebBrowserSingleton.cpp sets CEF no_sandbox to true. The default embed does not establish the plan's separate isolation requirements. No web bridge or interpreter is shipped for player edits.

An offline diagnostic used the web lockfile's Pyodide 314.0.4 in a disposable Node worker with a hard-coded trusted program. Cold 753.35 ms including worker creation, requests for 3, 2, 4 took 0.88, 0.27 and 0.33 ms. The five web asset files totalled 13,522,819 bytes. Highest sampled whole-process RSS 218,357,944 bytes, not a hard memory bound. Node is only a probe host. To repeat, copy web/package.json and package-lock.json to native/.local/m2-pyodide, run npm ci --offline --ignore-scripts there, then node native/Tools/probe_pyodide.mjs from the repository root. This needs the local dependency cache.

BellScript uses fixed arrays, a 300-character ASCII source cap, 24 statements, 128 steps, 12 trips, 12 practice events and 160 printed characters including newlines. The grammar permits one `for i in range(count):` or a literal limit 0–12, four-space indentation, one level of integer if/else comparisons, count, i, print of simple quoted strings or integers and cast("chime"). There are no imports, assignments, attributes, arbitrary calls or callbacks. The program validates the whole body even for zero trips. Failed traces are empty. The test fixture retains the web swarm count order 3, 2, 4. Web print semantics remain unchanged.

```sh
S=native/AIAtlas/Source/AIAtlas
mkdir -p native/.local
clang++ -std=c++20 -Wall -Wextra -Werror -O2 -I"$S" "$S/BellScript.cpp" native/Tools/check_bells.cpp -o native/.local/check-bells
python3 native/Tools/check_bells.py native/.local/check-bells
```

The editor module compiled. The standalone harness passed 66 trusted Python comparisons and rejected 19 invalid inputs. It also tested source and output boundaries, step exhaustion and tampered events. First call 2.375 microseconds, 10,000 repeats averaged 0.150 microseconds on this host. A result occupies 200 bytes. These exclude game scheduling, rendering and audio.

### Playable loop and Echo

The first draft uses a fixed three. Tab or View opens the paused Slate book anywhere in Emberfall. X or West also opens it at the small practice rack. The rack is original runtime geometry built from Epic primitives with the M1 palette. It has no collision. Choose a count, change the text directly or use the token controls, then Run or Step. Practice previews play UI chimes while world time stays frozen. Pulse markers expose the first spare spark or silent bell. Print writes to the page alone. Escape closes the book. A typed draft survives focus loss.

A worker receives only a source snapshot, count and request identity. It computes all six bounded traces. The game checks identity, count and draft before accepting a response. The game thread applies the five-second real-time deadline independently of pause. Edit, cancel, exit or supersession discards pending results. Timeout and stopped-worker tests inject a missing reply and an unavailable runner. The runtime does not launch a child interpreter. No technical failure spends mana or overwrites an equipped preset.

Equip requires valid traces for every row, checked in 3, 2, 4 order first. Q or the left bumper checks ownership, line of sight, range, cooldown, energy and the entire prepared variant before spending 5 mana per bell. One through six pulses are spaced at 0.25 seconds. Five seconds of cooldown precede passive recovery at 5 mana per second. The world rack and book share the existing original S_FestivalBell one-shot. The tower bell remains a separate Spark interaction.

A game-instance journal owns the versioned draft, preset source and revision, and selected count. Equipping or leaving the book writes alternating local SaveGame slots with read-back checks. The previous valid slot remains available. An unknown schema prevents writes. Restoring re-evaluates the preset instead of deserializing actions. A separate offscreen test recovered a valid slot alongside an empty slot. This is local workshop state only. No campaign mastery, loot or lesson progression is granted.

Ten M1 regression laps still passed on the M2 code. The 720p editor test confirmed the fixed loop produced 3/3/3 and could not equip. The adaptive loop produced 3/2/4 and equipped once. With a draft typo, the previously equipped revision still chimed four times, costing 20 mana. Tests cover single stepping, mid-playback cancellation, pending cancellation, stale response rejection, a worker stop, timeout, invalid input, no mana, cooldown, pause and return to play.

### M2 packaged proof | Mac

**Tested source** `ae6d67ffd89a850cf81b0c07d112211a9946ffa8`. [Quick start](README.md) · [fixed-count mismatch](Evidence/M2-mismatch.png) · [adaptive loop](Evidence/M2-loop.png) · [four bells in town](Evidence/M2-echo.png) · [offline mix](Evidence/M2-bells.wav) · [build and test excerpts](Evidence/M2-Mac.log.txt).

- Signed arm64 Development app, approximately 816 MiB. BuildCookRun took 81.13 s and exited 0. Cook zero errors and warnings. The existing UnrealBuildTool warning for metal_irconverter_ext remains. No engine upgrade.
- Unreal 5.8.4, 1920 × 1080 Metal offscreen, fresh profile. The fixed loop was rejected for equipment. A real Slate draft change produced 3, 2 and 4 chimes. Timeout fired after 5.005 s with no world-time advance, unchanged draft and 100 mana. Equipped Echo rang four bells, left 80 mana and rejected an immediate recast. A separate process restored both the unfinished draft and the earlier valid preset.
- The first offline capture advanced at a fixed duration per render frame. The final Development test explicitly advances the non-realtime mixer by elapsed time, restores automatic rendering and allows the queue to drain. Both final packaged processes exited without the earlier audio shutdown warning. The 48 kHz stereo game submix had 24 detected strikes, 20 in practice and four in the world. The last intervals were 245, 245 and 255 ms. The WAV is a format conversion of the recorded mixer output, with no added audio. It measures output events, not wall-clock silence or latency at the speakers. The screenshots and WAV add 4,254,173 bytes of scoped LFS objects.
- To reproduce, build the editor and package with the M1 commands using L_Emberfall. Append `-AdditionalCookerOptions="-RenderOffscreen -nullrhi -nosound -nosplash"` to BuildCookRun. Run `bash native/Tools/verify_m2_mac.sh` at the repository root. The script verifies the signature and creates a fresh sandboxed profile. It launches hidden, offscreen processes with a file-only mixer or sound disabled. It validates the logs, waveform and restored save. It never requires a visible game window.
- Windows should verify the [pinned M0 and M1 builds](WINDOWS_M0_M1_HANDOFF.md) first. To reproduce M2 in a separate current checkout, follow the M1 Win64 build with the same map. Use the Development EXE with `-RenderOffscreen -unattended -nosplash -NoAnalytics -d3d12 -windowed -ForceRes -ResX=1920 -ResY=1080 -AtlasSpellTest -AtlasScreens -DeterministicAudio -AtlasMix "-ini:Engine:[Audio]:AudioMixerModuleName=NonRealtimeAudioRenderer" -seconds=50` and an explicit fresh `-UserDir=<absolute path>`. Run verify_spells.py on the saved log with `--mix <Saved/M2-mix.f32>`. Preserve that log. Run a second offscreen process using the same profile and `-nosound -AtlasSpellTest -AtlasRestore` without the capture or mixer flags. Pass the new log to verify_spells.py with `--restore`. If the file renderer is unavailable, omit the mix and use `-nosound`, recording the audio gap.
- M2 uses the documented prologue fallback. A full sandboxed Python runtime, Windows execution and unaided player testing remain unverified. No M3 content has been started.

## M3 | Living street | 29 December 2026

**Tested source** `fde4d0b8e32b3e14585bd48453dcd1dc3e1823f7` on `awakening-mac`. UE 5.8.4 Launcher, Xcode 27.3, arm64 Development, L_Emberfall. Gameplay and props are a runtime layer on the M1 level. No level resave. Windows remains on the separate [M0 and M1 pins](WINDOWS_M0_M1_HANDOFF.md).

### Playable encounter

- Arin runs up the stairs. The player can walk away from Sage's wick lesson, return for a short recap or skip him. The well, upper stair, drain and far east approach share one disappearance. A stall bell stops, the low bell strikes, two trails of footprints move and Nia holds one boot. Arin's name remains in the spellbook.
- The tower bell lures the imp and releases the ladder. The sluice exposes a second wet trail around the guard. At the well, the first rune is `demon destructo`. Miss the spelling or spacing and the rune switches to `ember`. Read the new inscription before retrying. The word panel takes literal text inside displayed quotes. It executes no user code. A matching word disperses the guard. X at the well records arrival at the open seal after any one approach. The lift and Archive rooms are M4 work.
- Repair the tea stall's awning with X or shoot its rockets with Spark. The vendor ducks before the flare. Subsequent visits remember the original choice. The secret `moonlight` calls, dismisses or recalls the wisp. It reacts near the side channel and supplies no mandatory answer.
- The game-instance journal upgrades schema 1 in memory, preserving draft, count and equipped revision. Schema 2 adds validated story flags. Each change alternates the two slots and checks the write. A future schema locks writes. A failed write leaves session progress with a warning. No player text is logged. Reload starts at the square with the saved scene restored.

### Build and verify

Use the existing M0 Mac editor build and M1 L_Emberfall BuildCookRun commands above. Always add `-AdditionalCookerOptions="-RenderOffscreen -nullrhi -nosound -nosplash"` and skip any foreground launch commands from previous milestones. The signed Mac package is local in `native/Packages/Mac/AIAtlas.app`. The previous M2 bundle is preserved locally under `native/.local/M2`. A pull supplies the source and LFS content.

```sh
mkdir -p native/.local
S=native/AIAtlas/Source/AIAtlas
clang++ -std=c++20 -Wall -Wextra -Werror -I"$S" native/Tools/check_street.cpp -o native/.local/check-street
native/.local/check-street
bash native/Tools/verify_m3_mac.sh
bash native/Tools/verify_m2_mac.sh
```

The M3 script requires FFmpeg for the market image check. It uses separate sandboxed profiles and silent, hidden Metal offscreen sessions. On each of the three paths the driver walks the actual pawn and uses the input bindings. It presses F, sets the Slate text field programmatically and invokes the same submit action as the panel. It checks the guard, encounter, decision, secret and saved return. It does not test a physical keyboard, IME, controller or human response. The timing pass uses another profile without screenshots or fixed time. Run `python3 -B native/Tools/verify_street.py <report-directory>` on the resulting logs.

**Windows follow-up after the pinned work, only when assigned.** Use a separate checkout at the tested source, Git LFS pull and fsck, and the M1 Win64 build and cook instructions for L_Emberfall. For each N from 1 to 3 use a fresh absolute UserDir. Launch hidden twice with the following arguments, replacing `-UseFixedTimeStep -FPS=60` with `-AtlasReturn "-ExecCmds=t.MaxFPS 60"` only on the second run in that same directory. Copy Saved/Logs/AIAtlas.log immediately after each exit into a separate report directory as `1-first.log`, `1-return.log`, etc. Keep the screenshots for inspection.

```text
-RenderOffscreen -nosound -unattended -NoSplash -NoAnalytics -d3d12 -windowed -ForceRes -ResX=1920 -ResY=1080 -seconds=95 -AtlasRoute -AtlasStreet=N -UseFixedTimeStep -FPS=60 -AtlasScreens -UserDir="<fresh path for N>"
```

For timings run route 1 on AC with `-AtlasProfile` in a fourth profile. Omit `-UseFixedTimeStep -FPS=60 -AtlasScreens -AtlasReturn`. Preserve the log as `profile.log` and Saved/Route/*/frames.csv as `market.csv`. Run the same Python verifier. Confirm discrete GPU selection and observe VRAM separately. If offscreen rendering is unavailable, report the gap and do not open a foreground session.

### Art budget and issues found

- Original modular geometry in StreetKit.h, StreetActors.cpp and TeaStall.cpp uses Epic BasicShapes and the project's existing solid-colour materials. The bell effect comes from Tools/make_bell.py. No external art, recordings, music, plugins or services were added. Keep the existing Unreal asset terms with the project.
- The featured tea stall occupies about 4.5 m of frontage. Its current budget is 541 instances in 41 mesh/material/parent groups, two local lights without shadows and three solid boxes, plus the fuse trace. The whole M3 layer reports 811 instances in 125 groups. Draw calls were not measured. Keep this as the reference corner before repeating it elsewhere. The wider district, mannequin and stylised residents remain prototype art.
- Initial offscreen renders showed grey fallback checks. The 15 palette materials now carry the instancing usage flag. Run Tools/prepare_market.py via the M0 offscreen Python commandlet only after regenerating those materials. The package always cooks the palette. The old binary map remains unchanged.
- Offscreen macOS could not activate a native text input context. Offscreen focus now stays on the Slate panel. Interactive play still focuses the text field. A lamp blocked Nia in shoulder view. The nearby post now hides along the camera segment, preserving its wick and gameplay state.

### Mac results and limitations

[Selected engine logs and every recorded hitch over 100 ms](Evidence/M3-Mac.log.txt) · [Final raw frame timings](Evidence/M3-Mac-frames.csv) · [Market before the choice](Evidence/M3-market.png) · [Repaired](Evidence/M3-patch.png) · [Scorched](Evidence/M3-soot.png) · [Imp](Evidence/M3-well.png) · [Nia](Evidence/M3-boot.png) · [Wisp](Evidence/M3-wisp.png)

- Editor compiled and packaged Development passed strict local signature verification. BuildCookRun took 65.29 s and returned 0. Cook reported zero errors and warnings. UBT retained the known missing metal_irconverter_ext include-directory warning. Local bundle size was 817 MiB. The six evidence PNGs use 14,524,020 bytes of Git LFS. The palette update uploaded about 71 KB.
- The standalone model exercised 240 orderings of the two decisions, three clues and wisp, plus invalid states and exact text. In the packaged game the well path interrupted Sage, returned for the recap, mended the awning and retried the changed rune. The drain path skipped Sage and scorched the awning after finding the trail. The roof path rang the decoy first and repaired the awning later. All reached the seal, called, dismissed and recalled the wisp. The well run also visited the hidden track and spoke to Nia.
- Each first run observed one disappearance. Each new process saw zero repeats, its original decision and a following wisp. Save sequences stayed at 10, 7 and 8 respectively across returns. A fixed-step return caught the HUD before the market rendered. Repeating all returns at real time with a 60 fps cap produced visible scenes in both cameras. The FFmpeg brightness check rejects the original empty counter frame. The final verified reports are local under native/.local/M3Test-20261229-211921-92943 with recaptures in its realtime directory.
- At 1920 × 1080 Medium on **battery**, the three warm two-second views of the same stall averaged 173.5 fps offscreen. Game thread median 0.99 ms, GPU median 5.68 ms, frame p95 6.10 ms, maximum 7.09 ms. The final trace had one 604.09 ms startup interval and no further intervals over 100 ms. Swap used 3264.69 MiB at both readings. An earlier diagnostic with overlapping jobs had severe travel hitches up to 683 ms. The cause is unresolved. These stationary samples do not establish sustained performance or meet the plan's AC comparison conditions. Repeat on both hosts on AC.
- The M1 movement test passed all ten laps again. A copy of the M2 save completed a street route and a new process recovered the existing unfinished draft, equipped revision 1 and count 4. The final packaged M2 test passed the watchdog, cancellation, stale response and restore checks. Its non-realtime audio mix contained all 24 strikes with final gaps of 265, 255 and 255 ms.
- An isolated export passed npm test, validation of all 115 lessons and the web production build, with Vite's existing chunk-size warning. The 25 legacy save checks passed using muted headless Chrome in place of Edge. The adjacent browser worktree, curriculum, planning documents and reference images stayed untouched.
- Open checks include human play, physical keyboard and controller, audible playback and Windows. All automated gameplay ran silently offscreen. The M3 scene uses captioned dialogue and environmental bell effects. Full festival music and voice acting are absent. No M4 content was started.

## 2026-12-29 | M4 -- The Turning Archive on Mac

**Tested source** `59436dda2a620d12fb080a18982a6fa99f47f4d8` on `awakening-mac`. Parent milestone `68c3ece`. The M0 and M1 [Windows pins](WINDOWS_M0_M1_HANDOFF.md) stay in force. Do not switch an active verification checkout. M5 has not started.

[Landing](Evidence/M4-landing.png) · [Loop workshop](Evidence/M4-loops.png) · [Split prism](Evidence/M4-prism.png) · [Changed retry](Evidence/M4-retry.png) · [Ward](Evidence/M4-ward.png) · [Selected logs](Evidence/M4-Mac.log.txt) · [Unfiltered frame times](Evidence/M4-Mac-frames.csv)

### What changed

- `7165785` extends the native bounded evaluator with `limit` at the ring and `heat` at the prism. ArchiveRules prioritises invalid code, then step count, then decisions across changed rows. A change of input that exposes a bad length takes priority over an earlier branch miss. The ward trains a tiny network locally with fixed initial values, zero to four hidden units and 500 updates. Its predicted score, actual plate and player choice remain separate.
- `8d6a378` connects the M3 seal to a separate interior **inside the loaded Emberfall level**. The lift creates the whole room kit before moving the pawn. One pawn and one journal carry equipment, street choices, the wisp and room drafts across the lift. This blockout uses more resident memory after entry than a streamed interior. The stage hides on return. No replacement of the binary street map or new world streaming dependency.
- `59436dd` adds individually targetable bells, movement feedback at the heat threshold, sentinel replay, a slower demonstration, the reduced-motion fade and packaged checks. Doors, floor signs, route sounds and the two working bridges use the project's primitives, ten new instanced palette materials and pitch variants of the existing festival bell. The kit reports 3,672 instances in 122 groups. Draw calls remain unmeasured. The aqueduct seal lowers on a clear. The area beyond the seal is future work.

**How to play** -- [controls](README.md). Inspect the cleared well with X, then use E to descend. X opens a room book. Straight ahead is the formal trial. Practice, previews, edits, syntax errors, deadlines and falls never assign a workshop. Watch or Sage replays a trace in the room. Successful practice opens the bridge and leaves the ring draft for the player to repair. E from a room recalls the landing, then E returns to the well at any time outside the book. Esc closes the book.

### Persistence and recovery

`BellJournal` migrates schema 1 through 2 to 3, keeping both alternating slots. Archive content revision 1 uses stable room IDs 0 town, 1 landing, 2 loops, 3 prism, 4 ring, 5 ward. Independent clear bits are 1, 2, 4 and 8. The profile holds the last stable room, source, pending destination, practice reason, first mismatch, new probe, three drafts, ward settings and motion preference. A successful trial flips a bit once. Only an explicit equip can replace the carried preset. The existing M2 street draft remains separate.

The formal test saves its input before evaluation. A failed runnable submission writes the diagnosis and pending destination together before rotation. The next launch finishes an interrupted move once. A walkable floor and capsule clearance are checked before placement, control restoration and retirement of the pending record. Failed compulsory writes keep the pawn at the ring. An unavailable workshop falls back to the landing with the missed example. Unknown save versions stay read-only. Use separate test profiles for old builds. There is no backward export from schema 3 or cross-device sync.

### Mac reproduction

Use the M0 editor build and M1 Mac packaging procedure with UE 5.8.4 and Xcode 27.3 on arm64. Keep all launches offscreen. From the repository root, with `E` set to the installed Engine directory and `P` set to the absolute project path, run

```sh
S=native/AIAtlas/Source/AIAtlas
mkdir -p native/.local
clang++ -std=c++20 -Wall -Wextra -Werror -O2 -I"$S" "$S/BellScript.cpp" "$S/ArchiveRules.cpp" native/Tools/check_archive.cpp -o native/.local/check-archive
python3 -B native/Tools/check_archive.py native/.local/check-archive
"$E/Build/BatchFiles/Mac/Build.sh" AIAtlasEditor Mac Development -Project="$P" -architecture=arm64 -WaitMutex -NoHotReloadFromIDE -MaxParallelActions=6
"$E/Build/BatchFiles/RunUAT.sh" BuildCookRun -project="$P" -nop4 -unattended -utf8output -platform=Mac -architecture=arm64 -clientconfig=Development -map=/Game/Atlas/Maps/L_Emberfall -build -cook -stage -pak -iostore -package -archive -archivedirectory="$PWD/native/Packages" -AdditionalCookerOptions="-RenderOffscreen -nullrhi -nosound -nosplash"
bash native/Tools/verify_m4_mac.sh
```

The verifier checks the signature, launches hidden Metal offscreen sessions with no audio, then checks logs, screenshots and timing continuity with Python and FFmpeg. The materials are already tracked in LFS. `Tools/prepare_archive.py` is a one-time offscreen Unreal Python authoring commandlet for missing surfaces. The game has no Python runtime dependency.

| Mode | Profile and observation |
| --- | --- |
| 1 | Fresh. Opened the seal, walked straight to the sentinel, passed twice, left for town. Only ring bit 4 set. |
| 2 | New journey. Syntax error, edit, cancellation, forced deadline and preview stayed local. Submitted a four-step trace for three steps. Exited the process while the dial was turning with destination 2 saved. |
| 3 | Same journey. Completed that move once. Cleared the two-bell row and changed counts, crossed the west bridge and failed step 4 at limit 4 on a five-step trial. The fade reached the prism and retained bit 1. |
| 4 | Same journey. Resumed at the prism, left for town and returned, cleared the threshold and crossed the other bridge. A fall retained both clears. Retried with count 2 and limit 3. Checked linear and two-hidden-unit wards, including a wrong player action, then returned to the ring. |
| 5 | Same journey. Reloaded all four clears, both bridges, chosen width, next gem pair, motion preference and corrected draft. Left for town. |
| 6 | Fresh. Injected a failed write at submission and again before mandatory travel. Blocked the workshop destination, verified landing fallback and took the exit. |
| 7 | Fresh. Walked both optional paths in both directions, rang all three clappers via Spark, watched Sage and crossed the threshold. Wrong practice answers left every mastery bit unset. |
| profile | Fresh mode 1 without screenshots, fixed time or cap. Three consecutive two-second samples at the landing. |

### Windows reproduction after the pinned verification

Use a separate worktree at this source or its evidence commit, run `git lfs pull` and `git lfs fsck`, then follow M1's Win64 Development build and cook for L_Emberfall. For the cook add `-AdditionalCookerOptions="-RenderOffscreen -nullrhi -nosound -nosplash"`. With the absolute packaged game executable in `$Game`, from the repository root in PowerShell run the following. An unsupported offscreen renderer is a reportable gap. Keep automated runs hidden.

```powershell
$Root = Join-Path $env:TEMP ("AIAtlas-M4-" + [guid]::NewGuid())
$Report = Join-Path $Root "report"
New-Item -ItemType Directory -Path $Report -Force | Out-Null
foreach ($N in 1..7) {
    $Id = if ($N -in 2..5) { "journey" } else { "test-$N" }
    $U = Join-Path $Root $Id
    $Clock = if ($N -in 3,4) { '"-ExecCmds=t.MaxFPS 60"' } else { '-UseFixedTimeStep -FPS=60' }
    $Common = '-RenderOffscreen -nosound -NoSplash -NoAnalytics -unattended -windowed -ForceRes -ResX=1920 -ResY=1080 -d3d12 -seconds=100 -AtlasRoute'
    $Options = "$Common -AtlasArchive=$N $Clock -UserDir=`"$U`""
    $Process = Start-Process -FilePath $Game -ArgumentList $Options -WindowStyle Hidden -PassThru -Wait
    if ($Process.ExitCode -ne 0) { throw "Mode $N failed" }
    Copy-Item (Join-Path $U 'Saved\Logs\AIAtlas.log') (Join-Path $Report "$N.log")
}
python -B native/Tools/verify_archive.py $Report
```

For screenshots add `-AtlasScreens` for modes 1 through 4 and copy `Saved/M4-*.png` to the report before changing profiles. Install FFmpeg for the image checks. Profile on AC with a fresh directory, mode 1 and `-AtlasProfile`, omitting Clock and screenshots. Save the log as `profile.log` and the matching `Saved/Route/*/frames.csv` as `archive.csv` in the report. Run the same verifier. Keep Windows measurements separate from Mac results.

### Mac results and remaining checks

- UE 5.8.4 on macOS 27.3.1 compiled the editor and packaged the arm64 Development game. BuildCookRun took 54.05 s. Cook returned zero errors and warnings. UBT still reports the missing engine include directory `metal_irconverter_ext`. Strict signature verification passed for the local 818 MiB app at `native/Packages/Mac/AIAtlas.app`. The previous Mac bundle is under `native/.local/M3`. The repo carries the source, art and evidence. Build the executable locally on each machine.
- The core checks matched 56 cases including 40 model scores from the trusted browser curriculum. All seven packaged modes and the profile passed. Local report `native/.local/M4Test-20261229-222317-13283`. The first cold editor capture had grey surfaces. The cooked palette rendered correctly. Initial fixed-step reload screenshots caught a HUD over an empty sky. Real-time 60 fps capped captures for modes 3 and 4 showed both rooms. A brightness-only test also rejected the dark bookshelves. The final image check requires lit detail and colour at deck height. It accepted the inspected frames and rejected both original empty captures. The five raw 1080p PNGs use 10,333,993 bytes of LFS.
- A separate 720p packaged run copied a schema 2 **test** profile from M3 into a new save directory. Modes 2 through 5 kept flags 3033, Echo revision 1 and count 4. A fifth process using `-AtlasSpellTest -AtlasRestore` verified that the older unfinished draft was still distinct from the equipped spell. Local report `native/.local/M4Upgrade-20261229-222810-15699`. The automated quit was a requested process exit during rotation. Disk failure, a missing destination and a late response were injected. Physical power loss was not tested.
- 1920 × 1080 Medium on **battery**, M5 Pro. The three warm views of the landing averaged 171.6 fps over 6.01 seconds. Game thread median 1.24 ms, GPU median 5.72 ms, frame p95 6.23 ms, maximum 12.16 ms. The full profile records a 559.05 ms hitch on frame 225 during initial settle before the lift. No other recorded interval crossed 100 ms. Swap was 3,088.69 MiB before packaged testing and 2,945.00 MiB after profiling. These short stationary windows do not establish sustained performance. Repeat on AC with the Windows comparison.
- M1 passed all ten traversal laps. M2 passed its guardrails, save restoration and 24 offline bell strikes. M3 passed the three street approaches and their new-process returns. The standalone street model passed 240 orders. An isolated Git export passed npm test, all 115 lessons across 14 regions and the web production build. The first export lacked CAMPAIGN.md and Vite's test listener was sandboxed. Repeating with the complete plan input and a permitted local listener passed. Vite retained its large-chunk warning. No tracked file outside native changed.
- Every automated game session ran offscreen. The tests use the pawn and key bindings, programmatic Slate edits and the station submission methods. A human keyboard, controller, audio playback, player comprehension and the five-person practice test remain open. This is a blockout with a prototype ward bench. Windows M4 verification is pending. No engine upgrade, paid asset or cloud resource was used.

## 2026-12-30 | M5 -- The flooded Aqueduct on Mac

Based on M4 `198c3c9` on `awakening-mac`. Rules `f299904`, playable crossing `5fa6d86`, tested source `ca63705`. [Route and controls](README.md) · [Build and test excerpts](Evidence/M5-Mac.log.txt) · [All profile frames](Evidence/M5-Mac-frames.csv).

### What carries forward

- The blue arch at the ring opens after the sentinel clear. The Aqueduct occupies another part of L_Emberfall, with the same pawn, cameras, mana pool and journal. The upper path is physical stairs and a span. The lower path has three swarm imps, a shield bearer, the relay and the cage. The water surface, rain footprint and moving targets use instanced geometry. No map or engine update.
- Arc can branch from any hit, once per distinct target, up to three. Each jump needs shared water, line of sight and a gap of at most 575 cm. An earlier version continued only from the last hit, missing a flank in the three-imp formation. That case is in the standalone tests. Rain lasts five seconds. Opening the M3 sluice permanently wets the second channel. A crank remains available without mana.
- The M2 spellbook reads the field count without changing the town rack count. The equipped revision still requires validated outputs for counts one through six. Echo locks IDs at cast time and samples each current position again at its pulse. Loss of range or clear sight interrupts a row. Combat Echo staggers. Both uses share town Echo's recovery and cost.
- Schema 4 extends the alternating saves with the wheel, completed rows and threshold. The ring clear gates these fields. Bank and vault threshold are safe return positions. Restarting clears active weather, combat and incomplete rows. A fall or defeat keeps the prepared spell and practice history. A completed second row is the courier flag. M6 can read `FArchiveSave::Courier()` to add an early warning to the first sweep. Keep the regular cue for everyone. The boss, bell recovery and homecoming remain ahead.

### Repeat on Mac

From the repository root with LFS hydrated, UE 5.8.4 and Xcode 27.3, run the following. Use the default Medium settings. The Mac script checks the app signature, creates isolated profiles, launches hidden with Metal offscreen and sound disabled, and validates the logs, captures and frame history. The materials are already tracked.

```bash
set -e
S=native/AIAtlas/Source/AIAtlas
mkdir -p native/.local
clang++ -std=c++20 -Wall -Wextra -Werror -O2 -I"$S" "$S/BellScript.cpp" native/Tools/check_aqueduct.cpp -o native/.local/check-aqueduct
native/.local/check-aqueduct
E="/Users/Shared/Epic Games/UE_5.8/Engine"
P="$PWD/native/AIAtlas/AIAtlas.uproject"
"$E/Build/BatchFiles/RunUAT.sh" BuildCookRun -project="$P" -nop4 -unattended -utf8output -platform=Mac -architecture=arm64 -clientconfig=Development -map=/Game/Atlas/Maps/L_Emberfall -build -cook -stage -pak -iostore -package -archive -archivedirectory="$PWD/native/Packages" -AdditionalCookerOptions="-RenderOffscreen -nullrhi -nosound -nosplash"
bash native/Tools/verify_m5_mac.sh
```

| Mode | Isolated profile and check |
| --- | --- |
| 1 | Start in the square. Check the seal, pass the ring and hit three wet imps in first person. A frontal Spark bounces. A dry Arc hits once. Rain joins the guard and relay. The fixed three-chime solution fails on two, the general loop equips, then opens that row. |
| 2 | Relaunch with the first row saved. Climb the dry path, aim back at the five locks, release them on the same revision and reach the vault. |
| 3 | Relaunch at the threshold. Recall to the ring, then the landing and town. Check that the rescue persisted. |
| 4 | Fresh profile. Force zero mana and suppress regeneration. Try the three spells and walk the entire upper route with full health, no attacks, no wheel and no Echo. |
| 5 | Fresh profile. Stagger the swarm, take a telegraphed defeat, respawn and simulate a fall. Verify the bank, ring clear, health and spell with no practice detour. |
| 6 | Fresh profile with the M3 drain flag set by the test. Distract the guard with a shot at the ground. Hit its unshielded back, then shock it through the second channel without Rain. |
| profile | Fresh mode 6 at real time without screenshots. Trigger the three-hit swarm sequence three times with an encounter reset between intervals. |
| 7 | Optional migration on a **copy** of the two older test slots from a completed M4 journey at home. Check all four clears, cross dry, operate the hand crank, recall and return to the well. Never point automation at a player's directory. |

### Windows reproduction after the pinned tests

Keep the M0 and M1 worktree pinned. In a separate worktree at the M5 evidence commit, run `git lfs pull` and `git lfs fsck`. Use the M1 Win64 Development instructions for L_Emberfall with `-AdditionalCookerOptions="-RenderOffscreen -nullrhi -nosound -nosplash"` for cooking. Use an AC connection and the same Medium preset. In PowerShell at the repo root, set `$Game` to the absolute packaged executable and run the following. Stop if D3D12 offscreen rendering is unavailable.

```powershell
$Root = Join-Path $env:TEMP ("AIAtlas-M5-" + [guid]::NewGuid())
$Report = Join-Path $Root "report"
New-Item -ItemType Directory -Path $Report -Force | Out-Null
$Common = '-RenderOffscreen -nosound -NoSplash -NoAnalytics -unattended -windowed -ForceRes -ResX=1920 -ResY=1080 -d3d12 -seconds=150 -AtlasRoute'
foreach ($N in ((1..6) + @("profile"))) {
    $Id = if ($N -in (1..3)) { "journey" } else { "test-$N" }
    $U = Join-Path $Root $Id
    $Extra = if ("$N" -eq "profile") { "-AtlasWater=6 -AtlasProfile" } else { "-AtlasWater=$N -UseFixedTimeStep -FPS=60" }
    $Options = "$Common $Extra -UserDir=`"$U`""
    $Process = Start-Process -FilePath $Game -ArgumentList $Options -WindowStyle Hidden -PassThru -Wait
    if ($Process.ExitCode -ne 0) { throw "Mode $N failed" }
    Copy-Item (Join-Path $U 'Saved\Logs\AIAtlas.log') (Join-Path $Report "$N.log") -ErrorAction Stop
}
Copy-Item (Join-Path $U 'Saved\Route\*\frames.csv') (Join-Path $Report 'aqueduct.csv') -ErrorAction Stop
python -B native/Tools/verify_aqueduct.py $Report
```

For captures, add `-AtlasScreens` to modes 1, 2 and 5 only and collect all `Saved/M5-*.png` in the report before validation. The optional image checks use FFmpeg. Keep raw timings, large hitches and the Windows VRAM sample separate from Mac. The save migration is a separate optional run. Add `--upgrade <mode-7-log>` to the verifier when testing it.

### Mac evidence and open work

- UE 5.8.4, Xcode 27.3, arm64 Development. Editor and game compiled. Cook reported zero errors and warnings. UBT still warns about the engine's missing `metal_irconverter_ext` directory. The first signed build passed gameplay but its log caught a fallback on M_slate. Switched those pieces to instancing-ready basalt. During repackaging the local Zen index read stalled after cook. Stopped that staging process, then repeated the command with `-skipbuild -skipcook` replacing `-build -cook`. It read all 595 entries and finished successfully in 39.50 seconds. Strict signature verification passed on the final 818 MiB `native/Packages/Mac/AIAtlas.app`. The older bundle is in `native/.local/M4`. No executables are tracked.
- Modes 1 through 6 and the real-time profile passed in `native/.local/M5Test-20261230-104533-87439`. The final logs contain no missing material usage warning. All ten captures were present. Inspected both cameras, the mismatch and the rescue. Also checked the strike circle and dry path in greyscale. Five raw 1080p captures use 9,879,584 LFS bytes. No generated browser, curriculum, planning or reference changes.
- The two-lock and five-lock traces both used revision 1. The first spent 10 mana and the second 25. Each target ID was hit once, 0.25 game seconds apart. The verifier removes the 168 cm spacing before measuring movement. In disposable copies of the first run it rejected static positions, a repeated ID, a simultaneous pulse, a missing completion and a failed save. The dry run finished without triggering an attack or spending mana.
- The migration in `native/.local/M5Upgrade-20261230-104700-87434` used copies of the M4Upgrade-20261229-222810-15699 test slots, then a new process with `-AtlasSpellTest -AtlasRestore`. It retained four Archive clears and a previously equipped Echo at revision 1, count 4, separate from its unfinished draft. No personal profile was used.
- **Battery power**, M5 Pro, 1920 × 1080 Medium. Engine initialization reported 0.92 s on the first launch of this test set and 0.61 s for the profile. Caches were not purged. Three two-second windows after a three-hit Arc averaged 164.0 fps combined. Median game time 1.13 ms, GPU 5.98 ms, wall p95 6.35 ms, maximum 12.29 ms. One 579.55 ms hitch occurred during initial settle at frame 228 before walking to the well. Cause unknown. System-wide free memory from `memory_pressure -Q` went from 63% to 64%, swap stayed at 2,822.62 MiB. Short warm samples with three swarm imps and one guard do not establish sustained AC performance.
- Standalone C++ rules passed for M2 through M5. From a separate Git export, `npm test`, `npm run validate` and `npm run build` passed including 115 lessons in 14 regions. All 25 older and damaged browser save checks passed in muted headless Chrome. The channel change from Edge was confined to the export. Vite retained its large chunk warning.
- Prior packaged checks used the same app with test profiles. M1 passed ten laps. M2 passed spell checks, distinct draft and preset recovery and 24 strikes through the non-realtime audio renderer. Its final three Echo intervals measured 0.250, 0.255 and 0.255 seconds.
- M3 passed the three street approaches and each relaunch. M4 passed seven modes including the saved rotation, failed writes, return, ward and optional practice. Their profiles also showed one initial settle hitch each, 549.54 ms at frame 222 in the market run and 563.21 ms at frame 223 in the Archive run. No measured warm interval exceeded 100 ms.
- All automation stayed offscreen. The game routes use actual movement and spell bindings, programmatic book edits and explicit test setup for specific states. The blockout still uses the prototype character and scenery. Physical controller feel, human understanding of the changed count, live audio, AC measurements and Windows M5 verification remain open. No M6 changes, engine upgrades, paid assets or cloud services.

## 2026-12-30 | M6 -- Traptrix on Mac

M5 base `b79fbda`, standalone rules `56f6565`, encounter and inn `0efb71f`, final tested source `bfc9e78`. [Play and controls](README.md) · [Selected log lines](Evidence/M6-Mac.log.txt) · [Frame samples](Evidence/M6-Mac-frames.csv).

### Encounter decisions

- After reaching the far side of the Aqueduct, use X / West under the violet arch. The encounter is a separate physical room in L_Emberfall. The same pawn, input bindings, combat components, draft and Echo travel through the lift. G / D-pad down exits the fight to the Aqueduct. The ring and town remain accessible.
- The general needs two openings before he raises the shield. A rescued courier adds 1.2 seconds and a high bell cue before the first wind-up. Everyone gets the projected arc, low ratcheting bell cues and moving bar. Take cover behind a blue column, dodge or spend Resonance during the opening wind-up. Two different actions fill one charge. Repeating one action cannot fill it. The last sweep requires a dodge followed by an aimed Spark.
- The normal shield calls two imps. The rematch calls three and mirrors the safe route. Pull the two anchors by hand or disable the swarm to shoot them. The existing water, Rain, Arc, Echo, mana and recovery rules run in the vault. The encounter needs no minimum level, special purchase or network service.
- The ward uses the same seeded trainer and eight original fixture pairs as the Archive. A matching pair is safe, including two dark gems. Exactly one lit means trap. The visible rims, spike markings and foot checks use one layout. The model cannot move traps. The Archive desk remains practice. The vault desk requires a model that matches all eight and two correct player forecasts. Training is untimed. A committed miss saves the first mismatch and returns to the bench with a fresh noisy pair. Earlier work survives. A wrong step or fall returns to the crossing with both forecasts intact.
- Schema 5 adds phase, anchors, current and missed readings, correct forecasts, bell ownership, rematch and awning repair. Earlier journals migrate with the encounter unstarted. Checkpoints restore the current beat. Hits within the opening, temporary magic, partial row traversal and charge reset. The first victory sets one durable bell and visor entitlement. Re-entering after victory starts the rematch and keeps the homecoming. A repaired awning keeps the original scorched choice recorded.
- The returned bell and visor appear at the inn counter with the ringer and, if rescued, the courier. The stall bell resumes. Nia notices that Arin’s flute is missing. Speak to Nia for the Bellwood toll stamp. The story stops at this clue.

### Repeat on Mac

Use the M5 BuildCookRun command above with the engine and project variables set from the repository root. Run the following with the resulting Development app. The screenshot checks use FFmpeg.

```bash
set -e
S=native/AIAtlas/Source/AIAtlas
mkdir -p native/.local
clang++ -std=c++20 -Wall -Wextra -Werror -O2 -I"$S" "$S/BellScript.cpp" "$S/ArchiveRules.cpp" native/Tools/check_vault.cpp -o native/.local/check-vault
native/.local/check-vault
bash native/Tools/verify_m6_mac.sh
```

For migration coverage, pass an optional first argument to the script pointing to a directory containing both AtlasBells test slots from the M5 mode 1 through 3 journey at home. The script copies the slots to a fresh profile. The Mac run used `M5Test-20261230-104533-87439-journey`. All game tests are hidden, offscreen and silent. The harness checks the app signature, route logs, 1080p captures and uncapped frame sequence.

| Mode | What the test exercised |
| --- | --- |
| 1 | Start at the threshold with a rescued courier, scorched awning and prepared Echo. Take cover, interrupt, stagger the swarm, shoot both anchors, train, forecast, walk the path and dodge in third person. Quit after winning. |
| 2 | Load victory in a new process, ride the lift, confirm the courier, repair the burnt awning, inspect the visor and ask Nia about the stamp. |
| 3 | Restart after the repair. Win a mirrored three-imp rematch in first person. Verify the one-time award stays spent. |
| 4 | Fresh profile, patched awning, no courier. Take three hits, die, retry, dodge and interrupt in first person. Pull both anchors by hand. Commit a linear ward that misses a fixture. Quit with a pending move. |
| 5 | Resume the ward return. Try a wrong player forecast, simulate a failed write and recover. Pass two new pairs. Walk onto a trap, inject a fall and pause at the crossing. Finish in first person and return to the inn. |
| 6 | Reload home with the patch and no courier. Return to the well and check the Archive still opens. |
| 7 | Optional copied M5 save. Check spell, rescue, threshold, entry and recall after the schema change. |
| profile | Separate mode 1, uncapped without readbacks. Three two-second windows each follow a two-hit Arc against the normal swarm. Reset the encounter between windows. |

### Windows reproduction after the pinned verification

Use a separate worktree on the M6 evidence commit. Run `git lfs pull` and `git lfs fsck`, then use the M1 Win64 Development build and L_Emberfall cook commands with `-AdditionalCookerOptions="-RenderOffscreen -nullrhi -nosound -nosplash"`. On AC with Medium settings and the absolute packaged executable in `$Game`, run this from the repository root.

```powershell
$Root = Join-Path $env:TEMP ("AIAtlas-M6-" + [guid]::NewGuid())
$Report = Join-Path $Root "report"
New-Item -ItemType Directory -Path $Report -Force | Out-Null
$Common = '-RenderOffscreen -nosound -NoSplash -NoAnalytics -unattended -windowed -ForceRes -ResX=1920 -ResY=1080 -d3d12 -seconds=165 -AtlasRoute'
foreach ($N in ((1..6) + @("profile"))) {
    $Id = if ($N -in (1..3)) { "rescued" } elseif ($N -in (4..6)) { "alone" } else { "profile" }
    $U = Join-Path $Root $Id
    $Extra = if ("$N" -eq "profile") { "-AtlasVault=1 -AtlasProfile" } else { "-AtlasVault=$N -UseFixedTimeStep -FPS=60" }
    $Options = "$Common $Extra -UserDir=`"$U`""
    $Process = Start-Process -FilePath $Game -ArgumentList $Options -WindowStyle Hidden -PassThru -Wait
    if ($Process.ExitCode -ne 0) { throw "Mode $N failed" }
    Copy-Item (Join-Path $U 'Saved\Logs\AIAtlas.log') (Join-Path $Report "$N.log") -ErrorAction Stop
}
Copy-Item (Join-Path $U 'Saved\Route\*\frames.csv') (Join-Path $Report 'vault.csv') -ErrorAction Stop
python -B native/Tools/verify_vault.py $Report
```

Keep the sessions hidden. Report an unsupported offscreen renderer instead of opening a game window. Optional captures use `-AtlasScreens` on 1, 2, 4 and 5. For 1, 2 and 4 use `"-ExecCmds=t.MaxFPS 60"` in place of fixed time. Collect the first copy of each M6 PNG from Saved into the report and install FFmpeg for the frame checks. Keep Windows VRAM and timing measurements separate.

### Results and limits

- UE 5.8.4, Xcode 27.3, Apple M5 Pro. The editor and arm64 Development game built. The cook reported zero errors and warnings. BuildCookRun finished in 60.28 seconds. Strict signature verification passed on the 819 MiB `native/Packages/Mac/AIAtlas.app`. The previous app is in `native/.local/M5`. UBT still reports a missing MetalShaderConverter `metal_irconverter_ext` directory.
- The initial homecoming link failure was resolved by adding the inn implementation. The first test caught a missing parent during scene creation. The boot is now built before attaching its toll stamp. All six offscreen editor checks passed after the fixes. The opening includes a position-dependent dodge marker, the bell drops into the counter window and the back of the arena is closed.
- All seven packaged modes and the uncapped profile passed in `native/.local/M6Test-20261230-120021-11594`. The two fresh journeys set up the M5 gate, approach the arch and use the normal travel, input and combat paths. Tests set the opening story flags and draft, control aim, drive the bench directly and inject a fall and write failure. The copied M5 journal was a separate migration check. No player slots were used.
- An early fixed-step run captured the sky before Metal drew the room. A second run showed that a visible HUD could satisfy the old brightness check. Modes 1, 2 and 4 now capture at a real-time 60 fps cap. All eight 1080p frames here are from the final run and use 19,008,260 bytes of Git LFS. The detail check rejects the three earlier blank captures. Inspected both cameras, the inn, forecast, anchors, floor and bell. Checked the fault in greyscale as well. The verifier rejected disposable log mutations for a repeated reward, wrong retry, missed row, camera change, missing warning, repeated pair and missed last dodge.
- AC power at 100%, Medium, 1920 × 1080, uncapped offscreen Metal. Engine initialization reported 0.62 s on the first run and 0.60 s on the profile. Three warm swarm windows totalled 6.01 seconds and averaged 146.0 fps, median game time 1.39 ms, GPU 6.64 ms, wall p95 7.41 ms and max 8.30 ms. One 591.92 ms hitch at frame 230 during initial settle preceded the encounter. Cause unknown. Free memory from `memory_pressure -Q` went from 63% to 64%. Swap stayed at 2,758.62 MiB. Short warm samples measure the normal two-imp shield, without the rematch or a sustained performance run.
- Standalone C++ checks for M2 through M6 passed, including comparison against the original browser ward scores, both fault layouts and malformed encounter states. In an isolated browser export, `npm test`, `npm run validate` and `npm run build` passed with 146 replays, 115 lessons in 14 regions and all 25 save checks in muted headless Chrome. Vite retained its large chunk warning.
- On the same packaged app M1 passed ten laps, M2 passed the offline mix with 24 strikes and reloaded a distinct draft and preset, M3 passed three approaches and three returns, and M4 passed seven modes. The first M5 attempt with NullRHI hit the simulated time limit while the paused book used wall time. All six M5 routes then passed with offscreen Metal, including the moving locks, dry path and retry. See `native/.local/M6Reg-20261230-115845-10261`, `M2Test-20261230-115847-11033` and `M6Water-20261230-120251-12570` on this Mac.
- All automated sessions stayed offscreen. M6 used silent rendering. The character and scene are still a blockout. The ratchet and inn reuse pitched bell samples and dialogue carries the missing flute clue. Physical input feel, live audio, player understanding of the safe path, actual power loss and Windows results remain unverified. The M0/M1 Windows pin is unchanged. M7 has not started.

## 2026-12-30 | M7 -- Player Build on Mac

M6 base `c20301f`. End-to-end journey and menus `5c7d24e`. Tested gameplay and tools `ee7f1c9`. [Player controls](README.md) · [Selected evidence](Evidence/M7-Mac.log.txt) · [Raw timings](Evidence/M7-Mac-frames.csv) · [Playtest sheet](PLAYTEST.md)

**Decision**  The Mac build is ready for individual playtests. The first-playable review remains open. No new players have been observed, so the 20–30 minute target, common obstacle and transfer after 24–72 hours are unknown. No production expansion decision follows from automated results.

### What the player gets

- One playable Emberfall district. The opening menu pauses the simulation. Begin at the festival, explore optional routes, descend to the Turning Archive, pass the ring, cross the Aqueduct, recover the bell and discover the toll stamp. The closing page offers continued exploration. No forced countdown, sign-in, external interpreter or server.
- The pause menu has a context-sensitive field journal, save, quit and controls. Keyboard and controller field bindings can be changed individually. Conflicts exchange actions. Analog axes, emergency Esc / Menu and book navigation stay fixed. The single-button Resonance gesture avoids a shoulder chord. Mouse and stick sensitivity, inversion, hold/toggle focus, field of view, graphics, larger dialogue, objective display, music and effects are independent. There is no camera shake or voiced dialogue. Reduced motion includes the earlier workshop and combat changes.
- Journey 01 retains the original alternating `AtlasBells` saves. Journeys 02 and 03 have independent `AtlasJourney2_` and `AtlasJourney3_` pairs. The profile picker is on the title screen. The app opens on Journey 01 each launch. The new optional `SawStamp` property defaults to false for older schema 5 saves. Failures and writes still use the journal. An incomplete short header now falls back before deserialization. Unknown schema stays read-only. A write error on quit gives a choice to stay or discard unsaved changes. Field settings live in the Atlas.Player section of GameUserSettings.ini. The slot picker never deletes a journey.
- The adventure still uses the M2 bounded Python subset. Slate supports typing and token editing. Controllers can use the starter tokens. The run uses movement and spell inputs with controlled aim and programmatic book edits. It does not measure whether an unaided player knows what to type. Dialogue is captioned. The mannequin wears modular hair, teal split cloak, brass trim, bracers and a wand. First person hides those pieces and keeps the existing hands. This is still prototype scenery and rigging.

### Assets and packaging

| Path under native | Creator and source | Use and attribution |
| --- | --- | --- |
| `AIAtlas/Content/Atlas/Player/T_Emberfall.uasset` | Original generated title painting for this project using imagegen. An ivory belfry, festival and teal-cloaked student. | Title and ending. The six concept studies remained reference only. |
| `AIAtlas/Content/Atlas/Player/S_Festival.uasset`, `S_Return.uasset` | Original instrumental festival cue created for this build with Sound. Edited from one 32 s, 48 kHz stereo take. Short fades. Return uses the plucked opening before the flute, with a brief rest. | Local game soundtrack. No external recording or paid asset. Original files remain local. |
| `AIAtlas/Source/AIAtlas/FestivalCloak.cpp`, M7 menus | Custom work using the project palette, Unreal primitives, template skeleton and built-in Slate fonts. | Existing Unreal template notices and asset register still apply. |
| `Evidence/M7-*.png` | Unedited frames from the network-disabled Mac copy. | Internal review via scoped Git LFS. |

The three player assets occupy about 6.9 MB in LFS. Reuse the Unreal assets on checkout. The one-time editor import used `Tools/import_player.py` with local files under Saved/PlayersArt. No external attribution material was supplied for the new generated art and music. Recheck asset and distribution terms before commercial use.

UE 5.8.4, Xcode 27.3, macOS 27.3.1, Apple M5 Pro. The editor build and signed arm64 Development package succeeded. Cook reported zero errors and warnings. UBT still reports the missing engine include directory `metal_irconverter_ext`. BuildCookRun took 67.16 seconds. The M6 package remains in `native/.local/M6`. The UAT build and player app are each 823 MiB. The player copy uses the engine's Sandbox.NoNet entitlements with just App Sandbox enabled. It completed the adventure locally with no client or server entitlement. This tests the app without network access while leaving the host online.

Local ZIP `native/Packages/AIAtlas-M7-ee7f1c9-Mac-arm64.zip`, 374 MiB (392,370,583 bytes), SHA-256 `3a95efd824460452b5da9e581181291a5f8e567df13864d76edf7d83aac21d7e`. Extracted into a fresh folder, verified the signature recursively and compared the executable byte for byte. The app is locally signed for development. No notarization, external distribution or independent installation test on another Mac. Binaries stay out of Git.

### Repeat on Mac

From a clean worktree use `git lfs pull` and `git lfs fsck`. The preparation script refuses to replace an existing Emberfall directory. Preserve prior app copies outside the new destinations. From the repository root run the following.

```bash
set -e
E="/Users/Shared/Epic Games/UE_5.8/Engine"
P="$PWD/native/AIAtlas/AIAtlas.uproject"
"$E/Build/BatchFiles/Mac/Build.sh" AIAtlasEditor Mac Development -Project="$P" -architecture=arm64 -WaitMutex -NoHotReloadFromIDE -MaxParallelActions=6
"$E/Build/BatchFiles/RunUAT.sh" BuildCookRun -project="$P" -nop4 -unattended -utf8output -platform=Mac -architecture=arm64 -clientconfig=Development -map=/Game/Atlas/Maps/L_Emberfall -build -cook -stage -pak -iostore -package -archive -archivedirectory="$PWD/native/Packages" -AdditionalCookerOptions="-RenderOffscreen -nullrhi -nosound -nosplash"
bash native/Tools/prepare_player_mac.sh
bash native/Tools/verify_m7_mac.sh
```

Use FFmpeg and Python 3 for the checks. `--development` on the verification script selects the UAT archive. The default selects the player copy. Every launch is hidden and offscreen. The full journey uses the non-realtime audio renderer, other modes disable sound. Test profiles use a new M7Test prefix inside the app container. Reports are in `native/.local/`. Keep both separate from personal saves.

| Mode | Expected and observed on Mac |
| --- | --- |
| 1 | A new slot, zero stage clears. Mend the awning, reach the well, speak the inscription, pass the sentinel, try a constant loop, equip Echo, rescue the courier across both moving rows, earn the threshold, fight all phases, walk three rows, collect the bell once, inspect the visor and speak to Nia. The closing page appears. The festival cue stops at the disappearance. The return cue starts at the inn. |
| 2 | A new process loads the completed story, retains the courier and Echo, and pays no reward. Hold sprint and aim before the lift. Both release on arrival. Revisit town. |
| 6 | Copy the two completed test pages. Truncate only the newest copy to four bytes. The older checkpoint restores the ending, remains writable and allows exploration. |
| 3 | A fresh profile at 720p. Navigate the journal using controller events. Mute both audio buses, use Low, reduced motion, large captions, 95 degree field of view and toggle aim. Move camera swap to B and exchange two pad actions. Verify both views and pause while moving. |
| 4 | Relaunch mode 3. Verify persisted settings. Select a new Journey 02. Reload the map and create the first independent checkpoint. |
| 5 | Independent 1080p Medium profile. Three roof circuits, three well and chamber round trips, three flooded Arc windows against three imps with the shield bearer present. Includes a seeded sluice flag in the profiling route only. No screenshots or fixed step. |

### Measurements and open checks

The final player copy passed all six modes in one uninterrupted run (`M7Test-20261230-125100-29074`). The verifier checked continuous frame numbers and 15 PNG captures. Eight original frames are in LFS (14,000,229 bytes). Both camera views, menus and journal were inspected at 720p or 1080p. Low has flatter lighting and fewer contact shadows. The split rim and spikes remain visible in greyscale. The controls and settings screens were adjusted for the shorter viewport. Test profiles use new journeys or copies of test data.

**Battery only**  Uncapped offscreen Metal, 1920 × 1080 Medium, silent, no presentation or screenshots during profiling. Each row combines three warm windows. The swarm is the Aqueduct group of three imps and one guard. Other encounters can have different GPU costs.

| Route | Frames | Seconds | Average FPS | Game median ms | GPU median ms | Frame p95 ms | Max ms | Over 100 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Roof | 13125 | 74.17 | 177.0 | 1.41 | 5.50 | 6.32 | 11.62 | 0 |
| Chamber round trips | 1267 | 7.30 | 173.5 | 1.47 | 5.72 | 6.66 | 17.16 | 0 |
| Flooded swarm | 973 | 6.01 | 161.9 | 1.46 | 5.99 | 6.82 | 7.86 | 0 |

The one frame above 100 ms in the whole recording took **598.20 ms**, frame 234 while settling on the title screen before Enter. Cause unresolved. UE reported 0.70 s for engine initialization on the first run in this set, 0.61 s on the profile. Caches were left intact. Before the suite, before profiling and afterwards, battery was 96%, 95%, 92%. System-wide free memory was 62%, 59%, 63% by `memory_pressure -Q`. Swap stayed at 2,680.38 MiB. Short warm runs meet the numerical targets. A cold boot, plugged-in Mac repeat, sustained on-screen performance and comparable Windows measurements remain open.

The UAT archive (`M7Test-20261230-124627-27314`) on battery averaged 176.9, 165.1 and 153.3 FPS respectively, with p95 frame times 6.33, 7.02 and 7.19 ms. Settle frame 222 took 575.45 ms. Engine initialization took 0.97 and 0.63 s. Editing the test wrapper during this first run caused a shell error after the game modes. The recovered reports passed the Python verifier. The player copy above used the finished wrapper from beginning to end.

### Regression and limits

- Altered copies of the reports were rejected for a second reward, a skipped trial, wrong path, absent festival playback, uncleared held input, missing pause, lost settings or missing recovery. The player copy also loaded a copy of an M6 completion without the courier. The well stayed open and rewards stayed at zero.
- On the UAT archive, `M7Reg-20261230-124930-28369` and `M2Test-20261230-124932-28412` passed ten traversal laps, all 24 spell strikes in offline audio, draft restore, three entrances with restart, seven Archive modes including interrupted travel, missing destination and failed write, six Aqueduct modes and six vault modes including reload and rematch. The standalone checks passed 66 accepted and 19 rejected spell cases, 240 street orders, Archive continuity and 40 ward scores, water and vault rules.
- Separate Git export under `native/.local/m7-web`. Browser `npm test` passed including 146 replays. `npm run validate` confirmed 115 lessons across 14 regions. `npm run build` passed with Vite's large chunk warning. All 25 opening and save checks passed using silent headless Chrome in place of Edge in the export only. The tracked browser files, curriculum, references and plans are unchanged.
- The remaining player checks need people. Verify the controller and mouse in hand, speakers, camera feel, readability and the first session using [the observation sheet](PLAYTEST.md). Actual power loss was not simulated. Use a new player to reproduce and retest the most common observed obstacle before considering more districts.

### Windows reproduction after M0 and M1

Leave the pinned checkout alone. In a separate clean worktree of `origin/awakening-mac` at or after the M7 evidence commit, use `git lfs pull` and `git lfs fsck`. Build Win64 Development for `L_Emberfall` with the M1 commands and `-AdditionalCookerOptions="-RenderOffscreen -nullrhi -nosound -nosplash"`. No asset imports are required. Keep the engine patch fixed. Run on AC. Stop and report if offscreen D3D12 is unavailable. Do not switch to foreground automation.

Set `$Game` to the full path of the packaged game executable. From the repository root, run the following PowerShell. These are new local profiles. The folder with the truncated file must be a fresh test copy.

```powershell
$ErrorActionPreference = "Stop"
$Root = Join-Path $env:TEMP ("AIAtlas-M7-" + [guid]::NewGuid())
$Report = Join-Path $Root "report"
New-Item -ItemType Directory -Path $Report -Force | Out-Null
$Common = '-RenderOffscreen -nosound -unattended -NoCrashDialog -NoSplash -NoAnalytics -windowed -ForceRes -d3d12 -seconds=320 -AtlasRoute -AtlasPlayer'
foreach ($N in (1,2,6,3,4,5)) {
    $Id = switch ($N) { 1 {"story"} 2 {"story"} 6 {"recovery"} 3 {"controls"} 4 {"controls"} 5 {"profile"} }
    $U = Join-Path $Root $Id
    if ($N -eq 6) {
        $Copy = Join-Path $U 'Saved\SaveGames'
        New-Item -ItemType Directory -Path $Copy | Out-Null
        Copy-Item (Join-Path $Root 'story\Saved\SaveGames\AtlasBells?.sav') $Copy
        $Result = Get-Content -Raw (Join-Path $Report '2.log')
        if ($Result -notmatch 'M7_PLAYER_OK mode=2 .*saves=(\d+)') { throw "No checkpoint" }
        $Torn = Join-Path $Copy ("AtlasBells" + ([int]$Matches[1] % 2) + ".sav")
        if (!(Test-Path $Torn)) { throw "Missing copied slot" }
        [IO.File]::WriteAllBytes($Torn, [byte[]](71,86,65,83))
    }
    $Size = if ($N -eq 3) { '-ResX=1280 -ResY=720' } else { '-ResX=1920 -ResY=1080' }
    $Timing = if ($N -eq 5) { '-AtlasProfile' } elseif ($N -eq 3) { '"-ExecCmds=t.MaxFPS 60"' } else { '-UseFixedTimeStep -FPS=60' }
    $Options = "$Common $Size $Timing -Journey=$N -UserDir=`"$U`""
    $Process = Start-Process -FilePath $Game -ArgumentList $Options -WindowStyle Hidden -PassThru -Wait
    if ($Process.ExitCode -ne 0) { throw "Mode $N failed" }
    $Log = Join-Path $Report "$N.log"
    Copy-Item (Join-Path $U 'Saved\Logs\AIAtlas.log') $Log
    if (!(Select-String -Path $Log -Pattern "M7_PLAYER_OK mode=$N " -Quiet)) { throw "Incomplete mode $N" }
}
Copy-Item (Join-Path $U 'Saved\Route\*\frames.csv') (Join-Path $Report 'player.csv')
python -B native/Tools/verify_player.py $Report
if ($LASTEXITCODE -ne 0) { throw "Player acceptance failed" }
```

Return the Git revision, Windows build, GPU driver, engine version, compiler, screen settings, AC status, timings including every hitch, memory and dedicated VRAM. Keep the logged test cases separate from player observations. The Windows script disables audio and omits screenshots. It does not validate the Mac audio driver, Mac signing or first launch on another machine. No merge into main.
