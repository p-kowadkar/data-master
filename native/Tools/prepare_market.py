"""Enable instanced rendering for the existing Emberfall palette. Never resave the shared map."""
import unreal as ue

assets = ue.get_editor_subsystem(ue.EditorAssetSubsystem)
palette = "brass canal cream foam gold ink leaf light peach red roof sand stone teal umber".split()
for color in palette:
    material = assets.load_asset("/Game/Atlas/Blockout/M_" + color)
    assert material, color
    prop = "used_with_instanced_static_meshes"
    if not material.get_editor_property(prop):
        material.set_editor_property(prop, True)
        ue.MaterialEditingLibrary.recompile_material(material)
        assert assets.save_loaded_asset(material, only_if_is_dirty=False), color
    assert material.get_editor_property(prop), color
ue.log(f"M3_PALETTE_OK {len(palette)}")
