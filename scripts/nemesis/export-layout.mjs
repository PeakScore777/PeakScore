// The room is modelled from the same plan the player collides with.
// node --import ./tests/helpers/register-nemesis.mjs scripts/nemesis/export-layout.mjs > layout.json
const m = await import(new URL("../../lib/nemesis/room-layout.ts", import.meta.url).href);
console.log(JSON.stringify({ ROOM: m.ROOM, TABLE: m.TABLE, BOARD: m.BOARD, PROPS: m.PROPS, DOORS: m.DOORS }));
