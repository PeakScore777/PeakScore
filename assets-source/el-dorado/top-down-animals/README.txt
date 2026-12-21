Top-Down Animals
12 animated pixel animals for top-down games.
Version 1.1

CONTENTS
animals/<name>/sheet.png    sprite sheet, transparent background
animals/<name>/sheet.json   frame size, pivot, rows, frame counts, fps, loop flags, speeds
animals/<name>/preview.gif  every animation in all 4 directions, 3x scale
LICENSE.txt                 what you can and cannot do with the files

ANIMALS
wolf, fox, bear, boar, deer, horse, dog, cat, rabbit, chicken, crow, frog

ANIMATIONS (each in 4 directions: down, left, right, up)
idle    12 frames, 10-12 fps, loops (chicken and crow: 6 frames, 5-6 fps)
walk    16 frames, 18-20 fps, loops (rabbit, frog: 4 frames, 8 fps; chicken, crow: 6 frames, 10 fps)
run     12 frames, 18-32 fps, loops (named "hop" for rabbit and frog, "fly" for crow; those and chicken 4-6 frames, 12-14 fps)
attack  12 frames, 16 fps, plays once (wolf and fox bite, bear swipe, boar charge)
hurt    6 frames, 14 fps, plays once (chicken and crow: 3 frames, 10 fps), white flash on the first frame
death   10 frames, 12 fps, plays once (chicken and crow: 5 frames, 8 fps), white flash on the first frame, hold the last

SHEET LAYOUT
Frame size differs per animal and is in sheet.json ("frame_width", "frame_height").
Each row is one animation in one direction, in the order listed in sheet.json and,
within each, down, left, right, up. Frames run left to right from column 0.
Read the exact row and frame count for each animation from sheet.json.
"pivot" is the feet point inside every frame: place it on the ground position.
"impact_frames" in the attack entry lists the frame where the hit lands.
"speed_px_per_frame" on walk, run, hop and fly is how far the animal moves per
animation frame at 1x, so the feet do not slide. Multiply by your scale.

SCALING
All animals share one scale, so they sit together and next to Top-Down Heroes.
Scale by whole numbers (2x, 3x, 4x) with nearest-neighbour filtering.
In Godot set texture filter to Nearest; in Unity set Filter Mode to Point and
Compression to None; in GameMaker turn off texture interpolation.
