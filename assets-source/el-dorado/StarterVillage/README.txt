Starter Village - Top-Down RPG Pixel Art Pack [16x16]  (FREE)  -  version 2.2
=============================================================================

NEW in v2.1.1
  * CATALOG.html: open it in a browser from the unzipped folder to search and preview every sprite (animations play), click one to copy its file path.

by TheTogi

348 assets, 159 animations (768 frames). Everything you need for the first village of a top-down RPG -
outside AND inside.

NEW IN v2.2 - "Winter" update + bug fixes
  NEW         winter set (16x16 / 32x32 / 48x48):
              tilesets/winter_tileset.png (80 tiles): snow ground, snowy cobblestone, ice, ice cracks, an ice hole,
              sled tracks, a stone and a grass tuft in the snow, and 16-tile corner sets snow<->dirt,
              path<->snow, snow<->grass, ice<->snowy shore (same corner order as ground_tileset.png)
              nature/winter/: snow-covered oak, large oak, small oak, apple tree, 3 pines, 2 bushes
              buildings/winter/: roof snow for 15 buildings (all houses, 3 shops, inn, chapel, barn, well,
              night versions) - <name>_roof_snow.png is a layer that sits exactly over the summer building,
              <name>_winter.png is the finished winter building
              props/winter/: snowman, icicles (16 px and 32 px, hang them under an eave), snow drift (small and
              large), sled, snowy lamp post
              tiled/winter.tsx
  NEW         godot/: Godot 4 TileSets with TERRAIN autotiling for ground + winter + water (animated) in 3 tile
              sizes, an interior TileSet, and an example scene that paints a summer + winter village (godot/README.txt)
  FIXES       hero_idle_up / hero_walk_up / hero_attack_up (+ hero_sheet rows 4-6, char_hero_walk.gif): the back
              view looked like the front; redrawn with hair locks over the neck, cape folds and the sword on the hip
              butterfly_blue / butterfly_pink: both had the same shape in two colours; now blue has round wings and
              pink is a swallowtail with pointed wings and tails (both 8x8, 2 frames, as before)
              Same file names, sizes, frame counts, fps and tile indices - your maps keep working.
              The v2.1 versions of every changed sprite are in legacy_v2_1/ (same folders and names).

NEW IN v2.1 - "Garden & Yard" update + bug fixes
  NEW (+10 props, 16x16 / 32x32 / 48x48, props/ folder)
              beehive (straw skep), birdhouse on a post, water trough, wheelbarrow, milk churn,
              flower planter box, wash tub, picnic basket, stepping stones, rose arch (32x32)
  FIXES       chimney_smoke and fireflies redrawn: solid pixels only (no see-through haze),
              smoke puffs drift and grow as they rise, fireflies pulse bright / dim / off
              fisherman_fish_left / right: the fishing line is a solid unbroken line (it was dotted
              and see-through)
              ground_tileset.png: two small checkerboard spots in the dirt texture (dirt_0-3 and the
              grass/path transition tiles that share it) replaced by solid pebbles; the rendered
              example map is patched the same way
              Same file names, sizes, frame counts, fps and tile indices - your maps keep working.
              The v2.0 versions of every changed sprite are in legacy_v2_0/ (same folders and names).

NEW IN v2 - "VILLAGE LIFE" UPDATE (+134 assets, +72 animations, +352 frames)
  INTERIORS   oak / walnut / flagstone floors, 5 interior wall styles (plaster, wallpaper, brick,
              window, shelf) as 16x32 tiles and 16x16 halves, wall-top tile, 2 rugs (9-slice)
              20 furniture pieces: single & double beds, round & long tables, chairs (4 directions),
              stool, bookshelf, wardrobe, dresser, kitchen counter, barrel rack, food crate,
              fern & flowering plants, painting, wooden staircase up; cellar stairs floor tile
              animated: fireplace (6f), iron stove (4f), candle (4f), pendulum wall clock (8f),
              opening door (4f, plays once - loop: false in metadata.json)
  BUILDINGS   two-storey inn / tavern (day + night-lit), stone chapel with bell tower (day + night),
              red barn with hay loft, animated windmill (8f), animated town fountain (6f)
  FARMING     tilled + watered soil tiles, 7 crops x 4 growth stages (wheat, carrot, cabbage,
              pumpkin, tomato, corn, sunflower), 7 produce icons, crops_growth_sheet.png
  ANIMALS     cow, sheep, pig, dog (idle + walk, left/right; dog also sits) and duck (idle, walk, swim)
  VILLAGERS   innkeeper (serving tray), priestess (holy book), fisherman (fishing rod),
              bard (lute) - idle + walk in 4 directions each, plus an action each:
              bard plays the lute, fisherman casts and waits for a bite, priestess prays,
              innkeeper waves
  AMBIENT     fireflies, falling leaves, laundry line in the wind, town flag (all animated)
  TILED       interior_farm.tsx, interior_walls_16x32.tsx, furniture_collection.tsx,
              animated tilesets for fireplace / stove / candle / clock / door,
              example map tavern_interior.tmx (floor, rug and furniture layers)

INCLUDED SINCE v1.0
  TILESETS    ground_tileset.png: grass, dirt, cobblestone, sand, farmland + 16-tile corner sets
              (grass<->dirt, path<->grass, grass<->sand), cliffs with stairs, bridge & dock
              water_tileset_animated.png: water + 15 shoreline tiles, 4 frames
  BUILDINGS   6 houses, bakery / potion shop / smithy, well, 3 market stalls, animated forge
  NATURE      trees (oak, apple, autumn, blossom, pine), bushes, rocks, flowers, reeds, lily pads...
  PROPS       fences & gate, signpost, notice board, barrels, crates, sacks, hay, cart, scarecrow...
  ANIMATIONS  campfire, lamp post, chest opening, chimney smoke
  CHARACTERS  hero, guard, blacksmith, merchant, villager, elder, farmer, child
              (idle + walk in 4 directions, sword attack for hero & guard)
  ANIMALS     chickens, cat, butterflies

FOLDERS
  16x16 / 32x32 / 48x48   the same assets at 1x / 2x / 3x (nearest-neighbour)
    tilesets/  buildings/  nature/  props/  animations/  characters/  animals/
    interior/  farming/crops/  farming/produce_icons/     (interior + farming are new in v2)
    tiled/     Tiled tilesets + example maps starter_village.tmx and tavern_interior.tmx
    example_maps/  rendered example maps
  gifs/        animated previews        showcase/   screenshots
  legacy_v1_0/ the original v1.0 versions of every sprite redrawn or fixed in v2
  legacy_v2_0/ the v2.0 versions of every sprite fixed in v2.1
  legacy_v2_1/ the v2.1 versions of every sprite fixed in v2.2
  godot/       Godot 4 TileSets with terrain + example scene (new in v2.2)
  metadata.json   size, frame count, fps and loop flag for every asset
  tile_names.json name -> tile index for every tileset

Characters use 24x32 frames; <name>_sheet.png holds the idle / walk (/ attack) rows.
The 4 villager actions (bard_play_down, fisherman_fish_left/right, priestess_pray_down,
innkeeper_wave_down) are separate strips next to the sheet. The fishing strips use 48x32
frames for the rod and line: the fisherman stands in the left 24px of fish_right and in
the right 24px of fish_left, so his feet line up exactly with his normal 24x32 frames.
Animated sheets are horizontal strips - every frame size and frame count is listed in
metadata.json.
Scale only with nearest-neighbour filtering. See CHANGELOG.txt for version history.

More in the same style: Pixel Monster Pack, Dungeon Tileset, Combat VFX, RPG Icons, RPG UI Kit,
Weather FX - https://thetogi.itch.io

Made by TheTogi with custom procedural code written with AI (LLM) assistance.
No AI image generators were used.
