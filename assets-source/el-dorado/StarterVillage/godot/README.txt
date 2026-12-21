GODOT 4 TILESETS (new in v2.2, Godot 4.3+)

SETUP
1. Copy the pack's size folder(s) you use (16x16 / 32x32 / 48x48) and this godot/ folder into res://village/
   so the paths read res://village/16x16/tilesets/ground_tileset.png and res://village/godot/village_ground_16.tres.
2. Project Settings > Rendering > Textures > Default Texture Filter = Nearest (crisp pixels).

FILES
  village_ground_16.tres / _32 / _48   ground + winter + water TileSet with TERRAIN autotiling (3 atlas sources:
                                       0 ground_tileset.png, 1 winter_tileset.png, 2 water_tileset_animated.png;
                                       the water tiles are animated, 4 frames, 0.2 s each)
  village_interior_16.tres / _32 / _48 interior floors, rugs, wall tops (16x16 cells) + the 5 tall wall pieces (16x32)
  example_village.tscn + .gd           paints a summer half and a winter half with the terrain tool and places
                                       houses, snowy houses, trees, a snowman and a sled (open it and press F6)

TERRAIN (terrain set 0, mode Match Corners)
  0 Grass   1 Dirt   2 Path (cobblestone)   3 Sand   4 Snow   5 Water   6 Ice
  Transition tiles exist for these pairs: Grass-Dirt, Path-Grass, Grass-Sand, Grass-Water,
  Snow-Dirt, Path-Snow, Snow-Grass, Snow-Ice. Two different terrains per area edge give clean edges;
  three terrains meeting at one corner (for example grass, dirt and sand) have no tile, keep a cell between them.
  Corner terrains need areas at least 2 cells wide: a 1-cell-wide strip has no matching corner tiles.
  At the edge of the map, paint an area one cell past the edge (or keep the camera inside): the last cell
  next to empty space otherwise shows the transition to the terrain that was there before.
  Paint: TileMapLayer > TileMap panel > Terrains tab > terrain set 0 > pick a terrain > rectangle or path tool.
  From code: $Ground.set_cells_terrain_connect(cells, 0, 4, false)   # 4 = Snow
  Pass false as the 4th argument: with the default (true) Godot 4.3 leaves the outer ring of a freshly painted
  area empty in a Match Corners terrain set. The editor's terrain tools are not affected.
  Plain variants (grass_0-3, snow_0-3, ...) are picked at random; snow_sparkle and the ice cracks are rarer
  (probability 0.25 / 0.1). Farmland, cliffs, bridges, the ice hole, snow tracks, the stone and grass tuft in the
  snow are normal tiles (no terrain): place them by hand.
