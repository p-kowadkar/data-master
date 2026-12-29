"""Reopen the saved UE map and project collidable world bounds onto the XY plane."""
from collections import Counter
from pathlib import Path
import unreal as ue

assert ue.get_editor_subsystem(ue.LevelEditorSubsystem).load_level("/Game/Atlas/Maps/L_Emberfall")
actors = ue.get_editor_subsystem(ue.EditorActorSubsystem).get_all_level_actors()
assert sum(isinstance(a, ue.PlayerStart) for a in actors) == 1
counts = Counter()
solids = []
colors = {"Drain": "#61c9d6", "Ramp": "#85dbc4", "Stair": "#e9af52", "Roof": "#ff9857",
          "Bell": "#ffc400", "Cover": "#683f51", "LowEave": "#b64d4d", "Well": "#127285"}
for a in actors:
    if not isinstance(a, ue.StaticMeshActor):
        continue
    tags = [str(t) for t in a.get_editor_property("tags")]
    counts.update(tags)
    c = a.get_component_by_class(ue.StaticMeshComponent)
    if "Ladder" in tags:
        assert c.get_editor_property("mobility") == ue.ComponentMobility.MOVABLE
        assert c.get_collision_enabled() == ue.CollisionEnabled.NO_COLLISION
    if not a.get_actor_enable_collision() or c.get_collision_enabled() == ue.CollisionEnabled.NO_COLLISION:
        continue
    assert c.get_collision_response_to_channel(ue.CollisionChannel.ECC_PAWN).value == 2  # ECR_Block in EngineTypes.h
    assert c.get_collision_response_to_channel(ue.CollisionChannel.ECC_VISIBILITY).value == 2  # ECR_Block in EngineTypes.h
    p, e = a.get_actor_bounds(True)
    color = next((colors[t] for t in tags if t in colors), "#eee2cb" if p.z+e.z <= 20 else "#94878b")
    solids.append((p.z+e.z, f'<rect x="{p.x-e.x:.0f}" y="{p.y-e.y:.0f}" width="{2*e.x:.0f}" '
                   f'height="{2*e.y:.0f}" fill="{color}"/>'))
for t, n in dict(Well=1, Bell=6, Stair=15, LowEave=1, Ladder=15, Cover=2, Ramp=2, Roof=1, Drain=1).items():
    assert counts[t] == n, (t, counts[t])
drawing = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1910 -2600 5720 5200">',
           '<rect x="-1910" y="-2600" width="5720" height="5200" fill="#263549"/>',
           '<g stroke="#374150" stroke-width="6">']
drawing.extend(s for _, s in sorted(solids))
drawing.extend(['</g>', '<g fill="#152a38" font-family="sans-serif" font-size="104" text-anchor="middle">'])
for x, y, text in [(-1050, 0, "START"), (0, 300, "WELL"), (310, 1350, "STAIR"),
                   (1500, 865, "ROOF"), (2420, 1490, "DROP"), (2910, 1500, "BELL"),
                   (740, -890, "DRAIN"), (-410, -880, "RAMP"), (1910, -880, "RAMP"),
                   (1580, 340, "LADDER"), (385, -1540, "BRIDGES")]:
    drawing.append(f'<text x="{x}" y="{y}">{text}</text>')
drawing.extend(['</g>', '<text x="950" y="2520" text-anchor="middle" fill="white" '
                'font-family="sans-serif" font-size="90">EMBERFALL   /   Pawn collision bounds   /   +X right   /   +Y down</text>', '</svg>'])
output = Path(ue.Paths.convert_relative_path_to_full(ue.Paths.project_saved_dir())) / "Emberfall.svg"
output.write_text("\n".join(drawing) + "\n", encoding="utf-8")
ue.log(f"AIATLAS_A03_OK {len(solids)} blockers, {counts['Ladder']} movable ladder pieces. {output}")
