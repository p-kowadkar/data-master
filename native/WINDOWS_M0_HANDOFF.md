# Prompt for Windows Codex

Verify M0 of AI Atlas -- The Awakening on the Windows laptop while Mac development continues on M1. Keep the existing Windows checkout and browser work intact. The Mac owns the branch and binary assets. Use a new short path on a drive with space and a detached checkout. Do not follow the moving branch after checkout.

```powershell
git clone --no-checkout --branch awakening-mac https://github.com/p-kowadkar/data-master.git AIAtlas-M0
Set-Location AIAtlas-M0
git lfs install --local
git switch --detach 18c6000c2aa4e5ecbde6fdea599fb91c4cc6adf6
git rev-parse HEAD
git lfs pull
git lfs fsck
git status --short --branch
```

Stop on any command failure or revision mismatch. Read plan/KICKOFF_PROMPT.md, plan/awakening/ENGINEERING.md, plan/awakening/PRODUCTION.md and native/DEVELOPMENT_LOG.md at that revision. Use the Windows instructions starting with the host audit, then skip the clone and checkout steps in that log.

Verify available space, Windows build, GPU, VRAM, NVIDIA driver, Git LFS, compiler, SDK and Unreal 5.8.4. Build AIAtlasEditor, run the verify_m0.py commandlet, package Development Win64 and launch the archived EXE. Confirm AIATLAS_M0_OK, AutomationTool exit 0, D3D12 on the RTX 2060, L_M0 with BP_ThirdPersonGameMode_C, a camera behind the mannequin and clean shutdown. Confirm Git is clean after rebuilding. Record exact versions, commands, timings, logs, screenshot, problems and next decision under native/.local/Windows-M0/ and return a summary in chat. Distinguish untested from failed.

Do not edit shared files, commit, push, merge, change the engine patch, provision cloud resources or purchase anything. Leave M1 to the Mac. Ask Pranav for administrator authorization, accounts or license acceptance if required.
