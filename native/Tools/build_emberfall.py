"""Author L_Emberfall with UnrealEditor-Cmd. Run only for a fresh map or a deliberate rebuild."""
import math
import unreal as ue

MAP = "/Game/Atlas/Maps/L_Emberfall"
level = ue.get_editor_subsystem(ue.LevelEditorSubsystem)
actors = ue.get_editor_subsystem(ue.EditorActorSubsystem)
assets = ue.get_editor_subsystem(ue.EditorAssetSubsystem)
tools = ue.AssetToolsHelpers.get_asset_tools()
palette = {
    "sand": "c9ac86", "stone": "927a6d", "cream": "ffe4b4", "umber": "623b32",
    "roof": "bf5437", "red": "e32d29", "gold": "f6a826", "ink": "213341",
    "teal": "167980", "canal": "26889a", "foam": "71ede4", "brass": "bc681f",
    "peach": "e59670", "slate": "516778", "leaf": "619153", "light": "ffc34a"
}


def material(name, hex_code):
    path = "/Game/Atlas/Blockout/M_" + name
    if assets.does_asset_exist(path):
        return assets.load_asset(path)
    mat = tools.create_asset("M_" + name, "/Game/Atlas/Blockout", ue.Material, ue.MaterialFactoryNew())
    lib = ue.MaterialEditingLibrary
    color = lib.create_material_expression(mat, ue.MaterialExpressionConstant3Vector, -400, 0)
    rgb = [(int(hex_code[i:i+2], 16) / 255) ** 2.2 for i in (0, 2, 4)]
    color.set_editor_property("constant", ue.LinearColor(*rgb, 1))
    lib.connect_material_property(color, "", ue.MaterialProperty.MP_BASE_COLOR)
    if name in ("foam", "light"):
        lib.connect_material_property(color, "", ue.MaterialProperty.MP_EMISSIVE_COLOR)
    lib.recompile_material(mat)
    assert assets.save_loaded_asset(mat, only_if_is_dirty=False)
    return mat


mats = {k: material(k, v) for k, v in palette.items()}
meshes = {k: ue.load_asset("/Engine/BasicShapes/" + k) for k in ("Cube", "Cylinder", "Cone", "Sphere")}
if assets.does_asset_exist(MAP):
    if not ue.SystemLibrary.parse_param(ue.SystemLibrary.get_command_line(), "RebuildEmberfall"):
        raise RuntimeError("Map already exists. Use -RebuildEmberfall only to replace generated actors.")
    assert level.load_level(MAP)
    for old in actors.get_all_level_actors():
        if old.actor_has_tag("AtlasBlockout"):
            assert actors.destroy_actor(old)
else:
    assert level.new_level(MAP)


def place(cls, label, xyz, rot=(0, 0, 0), tag=None):
    a = actors.spawn_actor_from_class(cls, ue.Vector(*xyz), ue.Rotator(roll=rot[0], pitch=rot[1], yaw=rot[2]))
    assert a, label
    a.set_actor_label(label)
    a.set_editor_property("tags", ["AtlasBlockout"] + ([tag] if tag else []))
    return a


def part(label, xyz, dims, col, kind="Cube", *, solid=True, rot=(0, 0, 0), tag=None):
    a = place(ue.StaticMeshActor, label, xyz, rot, tag)
    c = a.get_component_by_class(ue.StaticMeshComponent)
    if tag in ("Bell", "Ladder"):
        c.set_mobility(ue.ComponentMobility.MOVABLE)
    c.set_static_mesh(meshes[kind])
    c.set_material(0, mats[col])
    a.set_actor_scale3d(ue.Vector(*(d / 100 for d in dims)))
    if not solid:
        c.set_collision_profile_name("NoCollision")
        a.set_actor_enable_collision(False)
    return a


def trim(label, xyz, dims, col, kind="Cube", **kwargs):
    return part(label, xyz, dims, col, kind, solid=False, **kwargs)


def deck(name, x1, x2, y1, y2, top, col="sand", base=-390, tag=None):
    part(name, ((x1+x2)/2, (y1+y2)/2, (top+base)/2),
         (x2-x1, y2-y1, top-base), col, tag=tag)


place(ue.PlayerStart, "Festival start", (-1030, 0, 100))
place(ue.SkyAtmosphere, "Sky", (0, 0, 0))
sun = place(ue.DirectionalLight, "Afternoon", (0, 0, 2200), (0, -48, 35))
light = sun.get_component_by_class(ue.DirectionalLightComponent)
light.set_mobility(ue.ComponentMobility.MOVABLE)
light.set_editor_property("atmosphere_sun_light", True)
light.set_intensity(10)
sky = place(ue.SkyLight, "Ambient", (0, 0, 1600))
sky.get_component_by_class(ue.SkyLightComponent).set_mobility(ue.ComponentMobility.MOVABLE)

# Coordinates are centimetres. The roof goes east (+X), the drain returns west.
deck("Market", -1600, 3500, -550, 2100, 0)
deck("North bank", -1600, 3500, -2100, -1350, 0)
deck("West square", -1600, -800, -1350, -550, 0)
deck("East drop", 2300, 3500, -1350, -550, 0)
deck("Sluice walk", 0, 1500, -1350, -550, -240, "slate", tag="Drain")
for x, direction in [(-400, -1), (1900, 1)]:
    pitch = math.atan2(direction * 240, 800)
    part("Return ramp", (x + math.sin(pitch)*30, -950, -120-math.cos(pitch)*30),
         (math.hypot(800, 240), 800, 60), "teal", rot=(0, math.degrees(pitch), 0), tag="Ramp")
for y in (-1270, -630):
    trim("Water", (750, y, -238), (1500, 144, 3), "canal")
    for x in range(80, 1500, 180):
        trim("Current", (x, y, -235), (85, 6, 1), "foam")
for x in (330, 1160):
    deck("Canal bridge", x-155, x+155, -1360, -540, 19, "umber", -10)
    for y in (-1342, -558):
        trim("Bridge rim", (x, y, 22), (310, 17, 5), "gold")
for i in range(15):
    deck("Kitchen stair", -200+60*i, -140+60*i, 740, 1160, 24*(i+1),
         "sand" if i % 2 == 0 else "stone", -10, "Stair")
deck("Landing", 700, 1100, 740, 1160, 360, "stone", -10)
deck("Banner roof", 1100, 2050, 500, 1450, 480, "peach", -10, "Roof")
trim("Mantle edge", (1096, 950, 467), (10, 418, 25), "gold")
# At the outside of the landing the player fits below the eave but cannot climb through it.
part("Low eave", (1130, 1125, 596), (330, 150, 48), "umber", tag="LowEave")
trim("Low eave stripe", (965, 1125, 595), (4, 150, 20), "gold")
for y in (730, 1170):
    part("Firing slit", (2000, y, 597), (100, 168, 234), "stone", tag="Cover")
    part("Coping", (2000, y, 720), (110, 174, 14), "cream")
part("Sill", (2000, 950, 518), (100, 272, 76), "sand")
part("Lintel", (2000, 950, 753), (100, 620, 55), "umber")
for x in (1180, 1900):
    trim("Roof brace", (x, 494, 235), (38, 22, 470), "umber")
for z in (70, 320, 450):
    trim("Roof beam", (1575, 494, z), (950, 19, 20), "umber")
# Top is level with the terrace when deployed. The full ladder starts raised.
for x in (1500, 1640):
    trim("Ladder post", (x, 477, 245+450), (14, 20, 490), "umber", tag="Ladder")
for i in range(13):
    trim("Rung", (1570, 473, 23+i*37+450), (145, 18, 11), "gold", tag="Ladder")
trim("Banner pole", (1200, 650, 687), (12, 12, 420), "umber")
trim("Crossarm", (1200, 575, 875), (14, 170, 14), "gold")
trim("Red silk", (1200, 566, 740), (8, 144, 260), "red")
trim("Star", (1194, 566, 753), (5, 68, 68), "gold", rot=(45, 0, 0))

# The well and the belfry share the eight-point brass inlay.
part("Well", (0, 0, 48), (380, 380, 96), "stone", "Cylinder", tag="Well")
trim("Pool", (0, 0, 98), (346, 346, 4), "canal", "Cylinder")
for i in range(16):
    a = math.pi * i / 8
    trim("Curb", (174*math.cos(a), 174*math.sin(a), 107), (42, 69, 26),
         "cream" if i % 2 else "sand", rot=(0, 0, i*22.5))
for y in (-153, 153):
    part("Well post", (0, y, 213), (26, 26, 225), "umber")
    trim("Collar", (0, y, 265), (33, 33, 25), "brass")
part("Canopy", (0, 0, 325), (480, 480, 24), "roof", "Cylinder")
trim("Tiles", (0, 0, 400), (500, 500, 143), "roof", "Cone")
trim("Finial", (0, 0, 472), (50, 50, 70), "gold", "Sphere")
for y in (705, 1195):
    part("Belfry pier", (2920, y, 505), (184, 128, 1010), "cream")
    for z in (70, 475, 915):
        trim("String course", (2920, y, z), (209, 159, 58), "brass")
    trim("Belfry louvre", (2825, y, 689), (12, 76, 270), "teal")
for z, width, col in [(350, 620, "stone"), (970, 730, "umber"), (1020, 780, "gold")]:
    part("Tower beam", (2920, 950, z), (270, width, 52), col)
for s in (-1, 1):
    trim("Steeple", (2920, 950+s*186, 1250), (480, 616, 62), "roof", rot=(s*50, 0, 0))
trim("Pinnacle", (2920, 950, 1515), (65, 65, 200), "gold", "Cylinder")
trim("Axle", (2920, 950, 845), (65, 380, 55), "umber")
trim("Hanger", (2920, 950, 759), (38, 38, 146), "brass")
part("Festival bell", (2920, 950, 656), (200, 200, 182), "gold", "Cylinder", tag="Bell")
part("Bell crown", (2920, 950, 739), (199, 199, 116), "gold", "Sphere", tag="Bell")
part("Skirt", (2920, 950, 580), (239, 239, 39), "light", "Cylinder", tag="Bell")
part("Clapper", (2920, 950, 534), (70, 70, 87), "brass", "Sphere", tag="Bell")
for a in (0, 45):
    part("Seal", (2818, 950, 667), (8, 61, 61), "light", rot=(a, 0, 0), tag="Bell")

# Solid perimeter with staggered gables and contrasting market stalls.
for side in (-1, 1):
    part("City wall", (950+side*2660, 0, 578), (220, 4400, 1160), "stone")
    for i in range(8):
        x = -1280+640*i
        h = (800, 1090, 645, 975, 740)[(i+side) % 5]
        y = 2240*side
        part("Shop", (x, y, h/2-10), (640, 280, h+20), ("peach", "cream", "sand")[i % 3])
        for s in (-1, 1):
            trim("Gable", (x+s*172, y, h+101), (427, 420, 54), "roof", rot=(0, -s*32, 0))
            trim("Post", (x+s*297, 2092*side, h/2), (38, 30, h), "umber")
            for z in range(490, h-50, 290):
                trim("Shutter", (x+s*138, 2085*side, z), (126, 38, 170), "teal")
                trim("Sill", (x+s*138, 2070*side, z-80), (158, 62, 22), "umber")
        trim("Lintel", (x, 2087*side, 333), (640, 52, 38), "umber")
        trim("Door", (x, 2089*side, 137), (185, 35, 274), "umber")
        if i % 2:
            for j in range(-2, 3):
                trim("Canvas", (x+91*j, 2000*side, 298), (91, 253, 10),
                     "cream" if j % 2 else ("red" if side > 0 else "teal"), rot=(-side*16, 0, 0))
for x in (-1480, 3390):
    for y in range(-1800, 2100, 600):
        trim("Arcade", (x, y, 375), (240, 75, 750), "umber")
        trim("Cornice", (x, y, 765), (290, 610, 35), "roof")
        trim("Lantern", (x+(140 if x < 0 else -140), y, 308), (54, 54, 101), "light", "Cylinder")
for x in (-350, 2250):
    for i in range(-12, 13):
        z = 830 + i*i*1.5
        trim("Twine", (x, i*170, z), (5, 174, 6), "umber", rot=(-i, 0, 0))
        trim("Pennant", (x, i*170, z-49), (6, 103, 104), ("red", "gold", "teal")[i % 3],
             rot=(45, 0, 0))
assert level.save_current_level()
ue.log("AIATLAS_A03_SAVED " + MAP)
