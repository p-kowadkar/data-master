"""One-time import of the original title painting and two festival mixes from Saved/PlayersArt."""
from pathlib import Path
import unreal as ue

root = Path(ue.Paths.convert_relative_path_to_full(ue.Paths.project_saved_dir())) / "PlayersArt"
assets = ue.get_editor_subsystem(ue.EditorAssetSubsystem)
for file in ("T_Emberfall.png", "S_Festival.wav", "S_Return.wav"):
    path = "/Game/Atlas/Player/" + Path(file).stem
    if not assets.does_asset_exist(path):
        task = ue.AssetImportTask()
        for k, v in dict(filename=str(root/file), destination_path="/Game/Atlas/Player",
                         automated=True, save=True, replace_existing=False).items():
            task.set_editor_property(k,v)
        ue.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    obj = ue.load_asset(path)
    assert obj, file
    if isinstance(obj, ue.Texture2D):
        obj.set_editor_property("compression_settings", ue.TextureCompressionSettings.TC_EDITOR_ICON)
        obj.set_editor_property("mip_gen_settings", ue.TextureMipGenSettings.TMGS_NO_MIPMAPS)
        obj.set_editor_property("never_stream", True)
    else:
        assert isinstance(obj, ue.SoundWave)
        obj.set_editor_property("looping", True)
    assert assets.save_loaded_asset(obj, only_if_is_dirty=False)
    ue.log("M7_IMPORT_OK " + path)
