extends Node2D
## Starter Village example: paints a summer half and a winter half with Godot's terrain tool
## (TileMapLayer.set_cells_terrain_connect) and places a few buildings, trees and props.
## Terrain set 0: 0 Grass, 1 Dirt, 2 Path, 3 Sand, 4 Snow, 5 Water, 6 Ice.

const T := {"grass": 0, "dirt": 1, "path": 2, "sand": 3, "snow": 4, "water": 5, "ice": 6}
@export var size_folder := "16x16"      # "32x32" / "48x48" with the matching village_ground_*.tres
@onready var ground: TileMapLayer = $Ground

func _ready() -> void:
	# areas that reach the map edge are painted one cell past it, so the edge cells get full tiles
	paint_rect(Rect2i(-1, -1, 42, 26), "grass")
	paint_rect(Rect2i(21, -1, 20, 26), "snow")        # winter half (snow meets grass along x = 21)
	paint_rect(Rect2i(3, 14, 9, 6), "water")          # summer pond
	paint_rect(Rect2i(26, 14, 9, 6), "ice")           # frozen pond
	paint_rect(Rect2i(-1, 9, 42, 2), "path")          # road through both halves
	paint_rect(Rect2i(14, 2, 5, 5), "dirt")           # garden patch
	paint_rect(Rect2i(31, 2, 5, 4), "dirt")           # cleared yard in the snow
	place("buildings/house_small_red.png", Vector2(5, 7))
	place("buildings/shop_bakery.png", Vector2(10, 7))
	place("buildings/winter/house_small_blue_winter.png", Vector2(25, 7))
	place("buildings/winter/shop_potions_winter.png", Vector2(37, 7))
	place("nature/tree_oak.png", Vector2(2, 4))
	place("nature/tree_apple.png", Vector2(16, 14))
	place("nature/winter/tree_pine_snow.png", Vector2(23, 15))
	place("nature/winter/tree_oak_snow.png", Vector2(37, 16))
	place("props/winter/snowman.png", Vector2(31, 13))
	place("props/winter/sled.png", Vector2(28, 22))

func paint_rect(r: Rect2i, terrain: String) -> void:
	var cells: Array[Vector2i] = []
	for y in range(r.position.y, r.end.y):
		for x in range(r.position.x, r.end.x):
			cells.append(Vector2i(x, y))
	# false = treat empty neighbours as constraints: with Match Corners terrain sets the default (true)
	# leaves the outer ring of a freshly painted area empty in Godot 4.3. The editor's terrain tools already do this.
	ground.set_cells_terrain_connect(cells, 0, T[terrain], false)

## pos = the cell under the sprite's bottom centre
func place(path: String, cell: Vector2) -> void:
	var s := Sprite2D.new()
	s.texture = load("res://village/%s/%s" % [size_folder, path])
	s.centered = false
	var ts := ground.tile_set.tile_size
	s.position = Vector2(cell.x * ts.x - s.texture.get_width() / 2.0 + ts.x / 2.0, (cell.y + 1) * ts.y - s.texture.get_height())
	s.position = s.position.round()
	add_child(s)
