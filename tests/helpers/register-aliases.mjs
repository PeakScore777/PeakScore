// Loaded with `node --import`. The test loaders transpile single TypeScript
// files into data: URLs, where "@/lib/..." and "./..." cannot be resolved. The
// text guard has no dependencies, so its specifier is mapped to the real file.
import { register } from "node:module";

register("./alias-hooks.mjs", import.meta.url);
