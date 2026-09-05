# Manus branch browser verification

- The Vite preview at http://127.0.0.1:5173 loaded successfully.
- The map displayed the AI Atlas title, five destinations, player identity as The Wayfinder, Mira Venn’s mission prompt, expedition log, route, and uncharted roads.
- Clicking the mission prompt opened the Attention Observatory chamber without a page reload.
- The chamber showed the five depth stops, 0/5 chamber progress, Mira Venn’s NPC card, source-grounded Attention prose, the in-world problem statement, field note, and the Descend one level action.
- The visual hierarchy and responsive layout were readable in the browser screenshot.

The L3 switch changed the chamber to the variance-based scaled dot-product explanation and displayed the equation. The L5 switch displayed the source-grounded PyTorch implementation and the Enter the Forge Trial action. The chamber remains readable at the tested viewport, with the five-stop dial and NPC context intact.

The Forge modal opened correctly with the code editor, trial inputs, numeric test panel, hint action, and run button. The first corrected submission used `sqrt(d_k)` but the gate reported no positive scale expression; this exposed a parser bug in the gate’s whitespace/comment extraction, not a UI failure. The parser is being corrected to trim before comment removal.

After the parser fix, the preview reloaded cleanly and the mission prompt again entered the Attention Observatory. The campaign state remained isolated to the Manus branch preview and the chamber rendered normally.

The corrected gate passed end to end in the browser: the submission with `sqrt(d_k)` produced a green “SIGNAL STABILIZED” result, numeric attention weights, a `✓ Trial Cleared` state, and chamber progress of 1/5. The UI now visibly marks L5 as cleared and keeps the gate result in the campaign state.

Closing the gate and returning to the map showed the full payoff: “Signal restored · Road open,” an “Observatory repaired” banner, The Wayfinder’s updated status, and the Attention dossier’s cleared-trial state with the Transformer Block road open. Browser persistence and the visible world-state transition are working in the preview.
