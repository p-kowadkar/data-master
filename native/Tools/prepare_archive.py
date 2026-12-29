"""Original instanced surfaces for the Turning Archive. Use with UnrealEditor-Cmd."""
import unreal as ue

assets = ue.get_editor_subsystem(ue.EditorAssetSubsystem)
tools = ue.AssetToolsHelpers.get_asset_tools()
lib = ue.MaterialEditingLibrary
palette = {
    "midnight": ("101835", 0.06), "sapphire": ("183a77", 0.08),
    "lapis": ("2458ac", 0.14), "linen": ("ffe5bc", 0.07),
    "iris": ("994ffc", 0.62), "lilac": ("e6a5ff", 2.2),
    "sun": ("ffae3d", 2.4), "sparkle": ("5beeff", 2.5),
    "bronze": ("c77e36", 0.16), "vellum": ("ffcc74", 0.38),
}
for name, (color, glow) in palette.items():
    folder = "/Game/Atlas/Blockout"
    path = folder + "/M_" + name
    if assets.does_asset_exist(path):
        assert assets.load_asset(path).get_editor_property("used_with_instanced_static_meshes")
        continue
    mat = tools.create_asset("M_" + name, folder, ue.Material, ue.MaterialFactoryNew())
    mat.set_editor_property("used_with_instanced_static_meshes", True)
    rgb = [(int(color[i:i+2], 16) / 255) ** 2.2 for i in (0, 2, 4)]
    for index, (gain, slot) in enumerate([(1, ue.MaterialProperty.MP_BASE_COLOR),
                                           (glow, ue.MaterialProperty.MP_EMISSIVE_COLOR)]):
        node = lib.create_material_expression(mat, ue.MaterialExpressionConstant3Vector, -360, index * 200)
        node.set_editor_property("constant", ue.LinearColor(*(v*gain for v in rgb), 1))
        assert lib.connect_material_property(node, "", slot)
    lib.recompile_material(mat)
    assert assets.save_loaded_asset(mat, only_if_is_dirty=False)
ue.log("M4_PALETTE_OK")
