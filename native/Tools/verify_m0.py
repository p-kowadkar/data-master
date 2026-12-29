"""Run inside UnrealEditor with -run=pythonscript. Leaves the test level unchanged."""

import unreal as ue


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def template_class(suffix):
    name = "BP_ThirdPerson" + suffix
    path = f"/Game/ThirdPerson/Blueprints/{name}.{name}_C"
    cls = ue.load_class(None, path)
    require(cls, f"Missing Blueprint class {path}")
    obj = ue.get_default_object(cls)
    require(isinstance(obj, getattr(ue, "AIAtlas" + suffix)), f"Wrong native parent for {name}")
    return cls


level = ue.get_editor_subsystem(ue.LevelEditorSubsystem)
require(level.load_level("/Game/Atlas/Maps/L_M0"), "Could not load L_M0")
actors = ue.get_editor_subsystem(ue.EditorActorSubsystem).get_all_level_actors()
starts = [actor for actor in actors if isinstance(actor, ue.PlayerStart)]
require(len(starts) == 1, f"Expected one PlayerStart, found {len(starts)}")
require(any(isinstance(actor, ue.StaticMeshActor) and actor.get_actor_enable_collision()
            for actor in actors), "Missing collidable test floor")

mode = ue.get_default_object(template_class("GameMode"))
pawn = template_class("Character")
controller = template_class("PlayerController")
require(mode.get_editor_property("default_pawn_class") == pawn, "Unexpected default pawn")
require(mode.get_editor_property("player_controller_class") == controller, "Unexpected controller")
require(ue.get_default_object(pawn).get_editor_property("mesh").get_skeletal_mesh_asset(),
        "The pawn has no skeletal mesh")
ue.log("AIATLAS_M0_OK L_M0, PlayerStart, floor, game mode, controller, character and mesh")
