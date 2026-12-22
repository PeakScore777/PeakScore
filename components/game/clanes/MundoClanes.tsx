"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { worldRegionKey, T, TILE, type WorldMap, type WorldChunkPosition } from "@/lib/game/world/map";
import { hash2 } from "@/lib/game/world/pixel";
import {
  buildClanAtlasChunk,
  buildClanWorldChunk,
  CLAN_ATLAS_SAMPLE_STEP,
  clanChunkIntersectsContinent,
  clanContinentCenterForChunk,
  clanTerrainAtGlobalTile,
  CLAN_CITY_CENTER_X,
  CLAN_CITY_CENTER_Y,
  CLAN_WORLD_SIZE_METERS,
  CLAN_WORLD_SIZE_TILES,
  CLAN_WORLD_HALF_TILES,
  CLAN_WORLD_SEED,
} from "@/lib/game/world/clan-map";

import styles from "@/components/game/clanes/clanes.module.css";
import { ETAPAS, H as FH, W as FW, drawFortaleza, loadFortalezaAssets } from "@/components/game/clanes/fortaleza";

type Fortaleza = {
  id: string; nombre: string; etiqueta: string; color: string; nivel: number;
  etapa: number; honor_total: number; x: number; y: number; region: string;
  chunk_x?: number; chunk_y?: number;
};
type Zona = { id: string; x: number; y: number; r: number; nombre: string };
type RenderChunk = {
  col: number;
  row: number;
  map: Pick<WorldMap, "w" | "h" | "ground" | "zones">;
  mini: HTMLCanvasElement;
  zones: Zona[];
  detail?: { map: WorldMap; ground: HTMLCanvasElement };
};
type WorldArtModule = typeof import("@/lib/game/world/art");
type WorldArtSet = ReturnType<WorldArtModule["buildArt"]>;
type RenderWorld = {
  chunks: Map<string, RenderChunk>;
  chunkW: number;
  chunkH: number;
  regiones: string[];
};
type Selection =
  | { kind: "clan"; f: Fortaleza }
  | { kind: "zona"; z: Zona; chunkX: number; chunkY: number; key: string };

const MAX_WORLD_CHUNK = 1_000_000;
const CLAN_CACHE_LIMIT = 12;
const clanChunkCache = new Map<string, RenderChunk>();
const MAX_CACHED_CHUNKS = 224;
const CHUNK_KEEP_RADIUS = 10;
const DETAIL_CACHE_LIMIT = 12;
const DETAIL_GROUND_ZOOM = 0.16;
const DETAIL_SPRITE_ZOOM = 0.45;
const REGION_LABEL_STRIDE = 3;
const REGION_LABEL_OFFSET = 1;
const REGION_LABEL_SUFFIXES = ["del Alba", "del Ocaso", "del Viento", "de las Cumbres", "del Norte", "del Sur", "del Este", "del Oeste"];
const REGION: Record<string, string> = {
  aldea: "Aldea Guatavita", pradera: "Llanuras Centrales", laguna: "Laguna de Iraca",
  ruinas: "Ruinas del Sol", rio: "Riberas de las Coronas", bosque: "Selva de Eldoria",
  cueva: "Cueva de los Huesos", templo: "Templo del Jaguar", paramo: "Cordillera de Nival",
  desierto: "Desierto Carmesí", cementerio: "Cementerio Olvidado", puerto: "Puerto del Río",
  campamento: "Campamento Orco", torre: "Torre del Astrónomo",
};
const chunkKey = (col: number, row: number) => col + ":" + row;
const safeChunk = (n: number) => Math.max(-MAX_WORLD_CHUNK, Math.min(MAX_WORLD_CHUNK, Math.trunc(n)));
const chunkCoordinate = (f: Fortaleza, axis: "x" | "y") => safeChunk(axis === "x" ? f.chunk_x ?? 0 : f.chunk_y ?? 0);
const ATLAS_PALETTE: Record<number, [number, number, number]> = {
  [T.GRASS]: [122, 145, 105],
  [T.MEADOW]: [157, 165, 119],
  [T.FOREST]: [61, 94, 74],
  [T.PATH]: [169, 135, 91],
  [T.SAND]: [218, 196, 151],
  [T.WATER]: [61, 125, 151],
  [T.DEEP]: [30, 73, 101],
  [T.STONE]: [196, 208, 218],
  [T.SWAMP]: [79, 111, 100],
  [T.FIELD]: [155, 119, 76],
  [T.BRIDGE_H]: [125, 96, 68],
  [T.BRIDGE_V]: [125, 96, 68],
  [T.PARAMO]: [155, 174, 165],
  [T.DESERT]: [193, 143, 94],
};

function bakeAtlasChunk(map: Pick<WorldMap, "w" | "h" | "ground">, col: number, row: number) {
  const pixelScale = CLAN_ATLAS_SAMPLE_STEP;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(map.w / pixelScale);
  canvas.height = Math.ceil(map.h / pixelScale);
  const context = canvas.getContext("2d");
  if (!context) return canvas;

  const originX = col * map.w - 44;
  const originY = row * map.h - 58;
  const terrain = map.ground;
  const waterAt = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) {
      const outside = clanTerrainAtGlobalTile(
        originX + x * pixelScale,
        originY + y * pixelScale,
      );
      return outside === T.WATER || outside === T.DEEP;
    }
    const type = terrain[(y * pixelScale) * map.w + x * pixelScale];
    return type === T.WATER || type === T.DEEP;
  };

  const image = context.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const sourceIndex = (y * pixelScale) * map.w + x * pixelScale;
      let type = terrain[sourceIndex];
      const water = type === T.WATER || type === T.DEEP;
      const nearWater =
        waterAt(x - 1, y) || waterAt(x + 1, y) ||
        waterAt(x, y - 1) || waterAt(x, y + 1);
      const nearLand =
        !waterAt(x - 1, y) || !waterAt(x + 1, y) ||
        !waterAt(x, y - 1) || !waterAt(x, y + 1);
      if (water && nearLand) type = T.WATER;
      else if (!water && nearWater && type !== T.STONE) type = T.SAND;

      const base = ATLAS_PALETTE[type] ?? ATLAS_PALETTE[T.GRASS];
      const globalX = originX + x * pixelScale;
      const globalY = originY + y * pixelScale;
      const texture = (hash2(globalX, globalY, 20261252) - 0.5) * 13;
      const wave = water ? Math.sin(globalX * 0.055 + globalY * 0.028) * 3 : 0;
      const offset = (y * canvas.width + x) * 4;
      image.data[offset] = Math.max(0, Math.min(255, base[0] + texture + wave));
      image.data[offset + 1] = Math.max(0, Math.min(255, base[1] + texture + wave));
      image.data[offset + 2] = Math.max(0, Math.min(255, base[2] + texture + wave));
      image.data[offset + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}


function buildClanChunk(col: number, row: number): RenderChunk {
  const key = chunkKey(col, row);
  const cached = clanChunkCache.get(key);
  if (cached) {
    clanChunkCache.delete(key);
    clanChunkCache.set(key, cached);
    return cached;
  }

  const map = buildClanAtlasChunk(col, row);
  const chunk: RenderChunk = {
    col,
    row,
    map,
    mini: bakeAtlasChunk(map, col, row),
    zones: map.zones.map((zone) => ({
      id: zone.id,
      x: zone.x,
      y: zone.y,
      r: zone.r,
      nombre: zone.nombre,
    })),
  };
  clanChunkCache.set(key, chunk);
  while (clanChunkCache.size > CLAN_CACHE_LIMIT) {
    const oldest = clanChunkCache.keys().next().value;
    if (oldest === undefined) break;
    clanChunkCache.delete(oldest);
  }
  return chunk;
}

export default function MundoClanes({ fortalezas, propio, regiones, exploradas, puedeAtacar, guerraViva, onExplorar, onAtacar, onFundar }: {
  fortalezas: Fortaleza[];
  propio: string | null;
  regiones: string[];
  exploradas: string[];
  puedeAtacar: boolean;
  guerraViva: boolean;
  onExplorar: (region: string) => Promise<void>;
  onAtacar: (f: Fortaleza) => void;
  onFundar: (position: WorldChunkPosition & { region: string }) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [world, setWorld] = useState<RenderWorld | null>(null);
  const [thumbs, setThumbs] = useState<Map<string, HTMLCanvasElement>>(new Map());
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadStage, setLoadStage] = useState("Inicializando el atlas");
  const [mapReady, setMapReady] = useState(false);
  const [sel, setSel] = useState<Selection | null>(null);
  const [busy, setBusy] = useState(false);
  const [showList, setShowList] = useState(false);
  const cam = useRef({ x: 0, y: 0, z: 0.7, fitted: false });
  const detailArtModule = useRef<WorldArtModule | null>(null);
  const detailArtSet = useRef<WorldArtSet | null>(null);
  const detailPending = useRef(new Set<string>());
  const detailQueue = useRef(new Map<string, RenderChunk>());
  const detailPump = useRef(false);
  const detailLru = useRef(new Map<string, RenderChunk>());
  const explored = useMemo(() => new Set(exploradas), [exploradas]);
  const mine = fortalezas.find((f) => f.id === propio);

  useEffect(() => {
    let alive = true;
    setMapReady(false);
    setLoadProgress(4);
    setLoadStage("Generando la isla de " + (CLAN_WORLD_SIZE_METERS / 1_000) + " km × " + (CLAN_WORLD_SIZE_METERS / 1_000) + " km");
    const anchorX = mine ? chunkCoordinate(mine, "x") : 0;
    const anchorY = mine ? chunkCoordinate(mine, "y") : 0;

    void (async () => {
      if (!alive) return;
      const center = buildClanChunk(anchorX, anchorY);
      const map = center.map;
      const next: RenderWorld = {
        chunks: new Map(),
        chunkW: map.w * TILE,
        chunkH: map.h * TILE,
        regiones,
      };
      next.chunks.set(chunkKey(anchorX, anchorY), center);
      setLoadProgress(36);
      setLoadStage("Calculando los límites del mapa de 5 km");

      const islandCenter = clanContinentCenterForChunk(anchorX, anchorY);
      const worldExtent = CLAN_WORLD_SIZE_TILES * TILE;
      const viewportWidth = wrap.current?.clientWidth ?? window.innerWidth;
      const viewportHeight = wrap.current?.clientHeight ?? window.innerHeight;
      const fit = Math.max(0.008, Math.min(0.12,
        next.chunkW > 0 && next.chunkH > 0
          ? Math.min(
              viewportWidth / (worldExtent * 1.10),
              viewportHeight / (worldExtent * 1.10),
            )
          : 0.008,
      ));
      const viewCenterX = (islandCenter.tileX + 44.5) * TILE;
      const viewCenterY = (islandCenter.tileY + 58.5) * TILE;
      const viewCenterCol = Math.floor(viewCenterX / next.chunkW);
      const viewCenterRow = Math.floor(viewCenterY / next.chunkH);
      const halfCols = Math.ceil((viewportWidth / fit / 2) / next.chunkW);
      const halfRows = Math.ceil((viewportHeight / fit / 2) / next.chunkH);
      const offsets: { col: number; row: number }[] = [];
      for (let row = viewCenterRow - halfRows; row <= viewCenterRow + halfRows; row++) {
        for (let col = viewCenterCol - halfCols; col <= viewCenterCol + halfCols; col++) {
          offsets.push({ col, row });
        }
      }

      const islandOffsets = offsets.filter(({ col, row }) =>
        clanChunkIntersectsContinent(col, row, islandCenter),
      );
      // El chunk central siempre entra, incluso en pantallas muy pequeñas.
      if (!islandOffsets.some(({ col, row }) => col === viewCenterCol && row === viewCenterRow)) {
        islandOffsets.push({ col: viewCenterCol, row: viewCenterRow });
      }
      islandOffsets.sort((a, b) =>
        Math.hypot(a.col - viewCenterCol, a.row - viewCenterRow) -
        Math.hypot(b.col - viewCenterCol, b.row - viewCenterRow),
      );
      setLoadProgress(50);
      setLoadStage("Preparando la isla, los biomas y la costa");
      for (let i = 0; i < islandOffsets.length; i++) {
        if (!alive) return;
        const { col, row } = islandOffsets[i];
        const key = chunkKey(col, row);
        // Actualiza antes de calcular el sector; el anillo de océano lejano
        // queda como fondo y se genera bajo demanda si el jugador navega allí.
        setLoadProgress(50 + Math.round(((i + 1) / islandOffsets.length) * 45));
        setLoadStage("Cartografiando sector " + (i + 1) + " de " + islandOffsets.length);
        await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
        if (!alive) return;
        if (!next.chunks.has(key)) next.chunks.set(key, buildClanChunk(col, row));
      }
      if (!alive) return;
      setLoadStage("Verificando ríos, lagos, regiones y fortalezas");
      setWorld(next);
    })().catch((error: unknown) => {
      console.error("[Clanes] No se pudo preparar el atlas:", error);
      if (alive) {
        const reason = error instanceof Error ? error.message : String(error);
        setLoadStage("Error al preparar el atlas: " + reason.slice(0, 84));
        setWorld(null);
      }
    });

    return () => {
      alive = false;
    };
  }, [regiones, mine?.id, mine?.chunk_x, mine?.chunk_y]);

  useEffect(() => {
    let alive = true;
    void loadFortalezaAssets().then((a) => {
      const out = new Map<string, HTMLCanvasElement>();
      for (const f of fortalezas) {
        const scale = 1.5;
        const c = document.createElement("canvas");
        c.width = Math.round(FW * scale);
        c.height = Math.round(FH * scale);
        const g = c.getContext("2d")!;
        g.imageSmoothingEnabled = false;
        g.scale(scale, scale);
        const lv = Math.min(5, Math.ceil(f.nivel / 8));
        const niveles = Object.fromEntries(["murallas", "torres", "porton", "salon", "cuartel", "herreria", "biblioteca", "establos", "almacen", "jardines", "estandartes", "vigia"].map((k) => [k, lv]));
        drawFortaleza(g, a, { etapa: f.etapa, color: f.color, estandarte: "franjas", emblema: "sol", niveles }, 0, true);
        out.set(f.id, c);
      }
      if (alive) {
        setThumbs(out);
      }
    }).catch(() => {
      if (alive) {
        setThumbs(new Map());
      }
    });
    return () => { alive = false; };
  }, [fortalezas]);

  useEffect(() => {
    const el = wrap.current;
    if (!world || !el || cam.current.fitted) return;
    const chunkX = mine ? chunkCoordinate(mine, "x") : 0;
    const chunkY = mine ? chunkCoordinate(mine, "y") : 0;
    const continent = clanContinentCenterForChunk(chunkX, chunkY);
    const worldExtent = CLAN_WORLD_SIZE_TILES * TILE;
    const fit = Math.min(
      el.clientWidth / (worldExtent * 1.10),
      el.clientHeight / (worldExtent * 1.10),
    );
    cam.current = {
      x: (continent.tileX + 44.5) * TILE,
      y: (continent.tileY + 58.5) * TILE,
      z: Math.max(0.008, Math.min(0.12, fit)),
      fitted: true,
    };
  }, [world, mine]);

  useEffect(() => {
    const c = canvas.current;
    const el = wrap.current;
    if (!c || !el || !world) return;
    let raf = 0;
    const pumpDetailedChunks = () => {
      if (detailPump.current || detailQueue.current.size === 0) return;
      detailPump.current = true;
      window.setTimeout(() => {
        void (async () => {
          while (detailQueue.current.size > 0) {
            const entry = detailQueue.current.entries().next().value as [string, RenderChunk] | undefined;
            if (!entry) break;
            const [key, chunk] = entry;
            detailQueue.current.delete(key);
            try {
              const artModule = detailArtModule.current ?? await import("@/lib/game/world/art");
              detailArtModule.current = artModule;
              if (!detailArtSet.current) detailArtSet.current = artModule.buildArt();
              const map = buildClanWorldChunk(chunk.col, chunk.row);
              const baked = artModule.bakeGround(map);

              // Nieve visible también en el zoom de calle, sin cambiar el arte
              // base de El Dorado para sus otros mundos.
              const snow = baked.canvas.getContext("2d");
              if (snow) {
                const tilePixels = TILE * artModule.GROUND_SCALE;
                const originX = chunk.col * map.w - 44;
                const originY = chunk.row * map.h - 58;
                snow.save();
                snow.globalCompositeOperation = "screen";
                for (let ty = 0; ty < map.h; ty++) {
                  for (let tx = 0; tx < map.w; tx++) {
                    const terrain = map.ground[ty * map.w + tx];
                    if (terrain !== T.STONE && terrain !== T.PARAMO) continue;
                    const globalX = originX + tx;
                    const globalY = originY + ty;
                    const alpineDistance = Math.sqrt(
                      ((globalX - (CLAN_CITY_CENTER_X + 190)) / 188) ** 2 +
                      ((globalY - (CLAN_CITY_CENTER_Y - 170)) / 185) ** 2,
                    );
                    if (alpineDistance > 1.12) continue;
                    if (
                      terrain === T.STONE ||
                      hash2(globalX, globalY, CLAN_WORLD_SEED + 92) < 0.22
                    ) {
                      snow.fillStyle = terrain === T.STONE
                        ? "rgba(222, 235, 244, 0.42)"
                        : "rgba(210, 226, 237, 0.22)";
                      snow.fillRect(tx * tilePixels, ty * tilePixels, tilePixels, tilePixels);
                    }
                  }
                }
                snow.restore();
              }

              chunk.detail = { map, ground: baked.canvas };
              detailLru.current.delete(key);
              detailLru.current.set(key, chunk);
              while (detailLru.current.size > DETAIL_CACHE_LIMIT) {
                const oldestKey = detailLru.current.keys().next().value;
                if (oldestKey === undefined) break;
                const oldest = detailLru.current.get(oldestKey);
                if (oldest) oldest.detail = undefined;
                detailLru.current.delete(oldestKey);
              }
            } catch (error) {
              console.error("[Clanes] No se pudo cargar el detalle del sector:", chunk.col, chunk.row, error);
            } finally {
              detailPending.current.delete(key);
            }
            // Solo se hornea un sector por tarea; el navegador puede pintar
            // la cámara y responder al zoom antes de preparar el siguiente.
            await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
          }
        })().finally(() => {
          detailPump.current = false;
          if (detailQueue.current.size > 0) pumpDetailedChunks();
        });
      }, 0);
    };

    const requestDetailedChunk = (chunk: RenderChunk) => {
      const key = chunkKey(chunk.col, chunk.row);
      if (chunk.detail) {
        detailLru.current.delete(key);
        detailLru.current.set(key, chunk);
        return;
      }
      if (detailPending.current.has(key)) return;
      detailPending.current.add(key);
      detailQueue.current.set(key, chunk);
      pumpDetailedChunks();
    };

    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = el.clientWidth;
      const H = el.clientHeight;
      if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
      }
      const g = c.getContext("2d")!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.imageSmoothingEnabled = false;
      const { x, y, z } = cam.current;
      const sx = (wx: number) => (wx - x) * z + W / 2;
      const sy = (wy: number) => (wy - y) * z + H / 2;
      const left = x - W / (2 * z);
      const right = x + W / (2 * z);
      const top = y - H / (2 * z);
      const bottom = y + H / (2 * z);
      const firstCol = safeChunk(Math.floor(left / world.chunkW));
      const lastCol = safeChunk(Math.floor(right / world.chunkW));
      const firstRow = safeChunk(Math.floor(top / world.chunkH));
      const lastRow = safeChunk(Math.floor(bottom / world.chunkH));
      const focusCol = safeChunk(Math.floor(x / world.chunkW));
      const focusRow = safeChunk(Math.floor(y / world.chunkH));
      const focusKey = chunkKey(focusCol, focusRow);

      // Evicción por distancia: no se retiene memoria para todo lo que el jugador visitó.
      for (const [key, chunk] of world.chunks) {
        const distance = Math.max(Math.abs(chunk.col - focusCol), Math.abs(chunk.row - focusRow));
        if (distance > CHUNK_KEEP_RADIUS) world.chunks.delete(key);
      }

      const sea = g.createLinearGradient(0, 0, W, H);
      sea.addColorStop(0, "#214e68");
      sea.addColorStop(0.52, "#173f5b");
      sea.addColorStop(1, "#102f4a");
      g.fillStyle = sea;
      g.fillRect(0, 0, W, H);
      const visible: RenderChunk[] = [];
      const request = (col: number, row: number) => {
        const key = chunkKey(col, row);
        let chunk = world.chunks.get(key);
        if (!chunk) {
          chunk = buildClanChunk(col, row);
          world.chunks.set(key, chunk);
        }
        if (chunk) visible.push(chunk);
      };
      // El chunk actual va primero para que nunca desaparezca la aldea bajo la cámara.
      request(focusCol, focusRow);
      for (let row = firstRow; row <= lastRow; row++) {
        for (let col = firstCol; col <= lastCol; col++) {
          if (col === focusCol && row === focusRow) continue;
          request(col, row);
        }
      }

      const cityCenter = clanContinentCenterForChunk(focusCol, focusRow);
      const objectItems: { y: number; draw: () => void }[] = [];
      const fortressItems: (() => void)[] = [];

      for (const chunk of visible) {
        const originX = chunk.col * world.chunkW;
        const originY = chunk.row * world.chunkH;
        const px = sx(originX);
        const py = sy(originY);
        const insideCity = clanChunkIntersectsContinent(chunk.col, chunk.row, cityCenter);
        if (z >= DETAIL_GROUND_ZOOM && insideCity && !chunk.detail) {
          requestDetailedChunk(chunk);
        }

        // Vista lejana: atlas. Zoom cercano: terreno baked con el renderer de El Dorado.
        const detailed = z >= DETAIL_GROUND_ZOOM ? chunk.detail : undefined;
        if (detailed) {
          g.drawImage(detailed.ground, px, py, world.chunkW * z, world.chunkH * z);
        } else {
          g.drawImage(chunk.mini, px, py, world.chunkW * z, world.chunkH * z);
        }

        // Los nombres pertenecen a la vista estratégica; cerca mandan los sprites.
        const labelChunkX = Math.floor((chunk.col - REGION_LABEL_OFFSET) / REGION_LABEL_STRIDE) * REGION_LABEL_STRIDE + REGION_LABEL_OFFSET;
        const labelChunkY = Math.floor((chunk.row - REGION_LABEL_OFFSET) / REGION_LABEL_STRIDE) * REGION_LABEL_STRIDE + REGION_LABEL_OFFSET;
        if (z < DETAIL_GROUND_ZOOM && chunk.col === labelChunkX && chunk.row === labelChunkY && chunk.zones.length) {
          const region = chunk.zones[0];
          const macroX = Math.floor((chunk.col - REGION_LABEL_OFFSET) / REGION_LABEL_STRIDE);
          const macroY = Math.floor((chunk.row - REGION_LABEL_OFFSET) / REGION_LABEL_STRIDE);
          const suffixIndex = Math.floor(hash2(macroX, macroY, CLAN_WORLD_SEED + 71) * REGION_LABEL_SUFFIXES.length);
          const label = region.nombre + " " + REGION_LABEL_SUFFIXES[suffixIndex];
          const labelX = px + region.x * z;
          const labelY = py + region.y * z;
          g.save();
          g.globalAlpha = Math.min(1, (z - 0.012) / 0.01) * 0.92;
          g.font = "700 9px Georgia, serif";
          g.textAlign = "center";
          g.textBaseline = "middle";
          const labelWidth = Math.min(180, Math.max(92, world.chunkW * z * 1.35));
          g.fillStyle = "rgba(13, 35, 47, 0.66)";
          g.beginPath();
          g.roundRect(labelX - labelWidth / 2, labelY - 10, labelWidth, 20, 6);
          g.fill();
          g.strokeStyle = "rgba(222, 205, 157, 0.5)";
          g.lineWidth = 1;
          g.stroke();
          g.fillStyle = "#f0e4bd";
          g.fillText(label, labelX, labelY + 0.5, labelWidth - 10);
          g.restore();
        }

        if (detailed && z < DETAIL_SPRITE_ZOOM) {
          // Nivel intermedio: copas de árboles como manchas, igual que el mapa de El Dorado.
          for (const object of detailed.map.objects) {
            if (object.kind !== "arbol" && object.kind !== "palma") continue;
            g.fillStyle = object.v === 3 ? "#2a3048" : object.v === 1 || object.v === 2 ? "#163a20" : "#235a26";
            g.beginPath();
            g.arc(px + object.x * z, py + (object.y - 30) * z, Math.max(2, 22 * z), 0, Math.PI * 2);
            g.fill();
          }
        } else if (detailed && z >= DETAIL_SPRITE_ZOOM && detailArtModule.current && detailArtSet.current) {
          // Nivel cercano: sprites reales de árboles, rocas, arbustos y construcciones.
          const artModule = detailArtModule.current;
          const artSet = detailArtSet.current;
          for (const object of detailed.map.objects) {
            const variety = Math.floor(hash2(object.x, object.y, 5) * 3);
            const frame = object.kind === "arbol" ? variety : 0;
            const sprite = artSet.get(
              object.kind,
              object.v,
              frame,
              object.kind === "deco" || object.kind === "barco" ? object.ref : undefined,
            );
            if (!sprite) continue;
            objectItems.push({
              y: originY + object.y,
              draw: () => {
                g.save();
                g.translate(px, py);
                g.scale(z, z);
                if (object.kind !== "junco" && object.kind !== "hongos" && object.kind !== "cultivo") {
                  const shadow = artSet.shadow(Math.min(sprite.canvas.width * 0.8, 120));
                  g.drawImage(shadow, object.x - shadow.width / 2, object.y - shadow.height / 2 - 1);
                }
                artModule.drawSprite(g, sprite, object.x, object.y);
                g.restore();
              },
            });
          }
        }

        const clanItems = fortalezas.filter((fortress) =>
          chunkCoordinate(fortress, "x") === chunk.col && chunkCoordinate(fortress, "y") === chunk.row,
        );
        for (const fortress of clanItems) {
          const img = thumbs.get(fortress.id);
          if (!img) continue;
          const dx = px + fortress.x * z;
          const dy = py + fortress.y * z;
          fortressItems.push(() => {
            g.save();
            g.shadowColor = "#10160c99";
            g.shadowBlur = 16 * z;
            g.shadowOffsetY = 8 * z;
            g.drawImage(img, dx - img.width * z / 2, dy - img.height * z / 2, img.width * z, img.height * z);
            g.restore();
            if (z > 0.55) {
              g.fillStyle = "#171912e8";
              g.beginPath();
              g.roundRect(dx - 36, dy - img.height * z / 2 - 27, 72, 19, 9);
              g.fill();
              g.fillStyle = "#fff";
              g.font = "700 10px system-ui, sans-serif";
              g.textAlign = "center";
              g.fillText(fortress.id === propio ? "NIVEL " + fortress.nivel : fortress.etiqueta, dx, dy - img.height * z / 2 - 14);
            }
          });
        }
      }

      objectItems.sort((a, b) => a.y - b.y);
      for (const item of objectItems) item.draw();
      for (const drawFortress of fortressItems) drawFortress();

      // La lista visible se construye y pinta en este mismo frame.
      // No esperamos que las insignias ni chunks fuera de pantalla desbloqueen el atlas.
      const initialTerrainReady = visible.length > 0 &&
        visible.every((chunk) =>
          chunk.mini.width === Math.ceil(chunk.map.w / CLAN_ATLAS_SAMPLE_STEP) &&
          chunk.mini.height === Math.ceil(chunk.map.h / CLAN_ATLAS_SAMPLE_STEP),
        );
      if (!mapReady && initialTerrainReady) {
        setLoadProgress(100);
        setLoadStage("Atlas listo");
        setMapReady(true);
      }

      // Límite superior de memoria cuando se hace un barrido rápido por el mapa.
      if (world.chunks.size > MAX_CACHED_CHUNKS) {
        const keep = [...world.chunks.entries()]
          .sort((a, b) =>
            Math.max(Math.abs(a[1].col - focusCol), Math.abs(a[1].row - focusRow)) -
            Math.max(Math.abs(b[1].col - focusCol), Math.abs(b[1].row - focusRow)),
          )
          .slice(0, MAX_CACHED_CHUNKS);
        world.chunks.clear();
        for (const [key, chunk] of keep) world.chunks.set(key, chunk);
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [world, thumbs, fortalezas, propio, mapReady, mapReady ? "ready" : "loading"]);

  useEffect(() => {
    const el = wrap.current;
    if (!el || !world) return;
    const pts = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let pinching = false;
    const clampZoom = (z: number) => Math.max(0.008, Math.min(2.3, z));
    const clampCamera = () => {
      const halfWorld = CLAN_WORLD_HALF_TILES * TILE;
      const centerX = (CLAN_CITY_CENTER_X + 44.5) * TILE;
      const centerY = (CLAN_CITY_CENTER_Y + 58.5) * TILE;
      const halfViewX = el.clientWidth / (2 * cam.current.z);
      const halfViewY = el.clientHeight / (2 * cam.current.z);
      const minX = centerX - halfWorld + halfViewX;
      const maxX = centerX + halfWorld - halfViewX;
      const minY = centerY - halfWorld + halfViewY;
      const maxY = centerY + halfWorld - halfViewY;
      cam.current.x = minX > maxX ? centerX : Math.max(minX, Math.min(maxX, cam.current.x));
      cam.current.y = minY > maxY ? centerY : Math.max(minY, Math.min(maxY, cam.current.y));
    };
    const toWorld = (px: number, py: number) => {
      const r = el.getBoundingClientRect();
      const { x, y, z } = cam.current;
      return { x: (px - r.left - r.width / 2) / z + x, y: (py - r.top - r.height / 2) / z + y };
    };
    const isUi = (e: Event) => Boolean((e.target as HTMLElement | null)?.closest("button, [role=dialog]"));
    const down = (e: PointerEvent) => {
      if (isUi(e)) return;
      el.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = 0;
    };
    const move = (e: PointerEvent) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d0 = Math.hypot(a.x - b.x, a.y - b.y);
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const [a2, b2] = [...pts.values()];
        const d1 = Math.hypot(a2.x - b2.x, a2.y - b2.y);
        if (d0 > 0) cam.current.z = clampZoom(cam.current.z * d1 / d0);
        clampCamera();
        pinching = true;
        moved = 99;
        return;
      }
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      moved += Math.abs(dx) + Math.abs(dy);
      cam.current.x -= dx / cam.current.z;
      cam.current.y -= dy / cam.current.z;
      clampCamera();
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    const up = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pinching) { if (pts.size === 0) pinching = false; return; }
      if (moved > 8) return;
      const w = toWorld(e.clientX, e.clientY);
      const chunkX = safeChunk(Math.floor(w.x / world.chunkW));
      const chunkY = safeChunk(Math.floor(w.y / world.chunkH));
      const localX = w.x - chunkX * world.chunkW;
      const localY = w.y - chunkY * world.chunkH;
      const chunkId = chunkKey(chunkX, chunkY);
      const chunk = world.chunks.get(chunkId) ?? buildClanChunk(chunkX, chunkY);
      world.chunks.set(chunkId, chunk);

      const hit = [...fortalezas].reverse().find((f) =>
        chunkCoordinate(f, "x") === chunkX &&
        chunkCoordinate(f, "y") === chunkY &&
        Math.abs(localX - f.x) < (thumbs.get(f.id)?.width ?? 720) / 2 &&
        Math.abs(localY - f.y) < (thumbs.get(f.id)?.height ?? 450) / 2,
      );
      if (hit) { setSel({ kind: "clan", f: hit }); return; }

      const zone = chunk.zones.find((z) => Math.hypot(localX - z.x, localY - z.y) < z.r);
      if (zone) {
        setSel({ kind: "zona", z: zone, chunkX, chunkY, key: worldRegionKey(chunkX, chunkY, zone.id) });
      } else setSel(null);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      cam.current.z = clampZoom(cam.current.z * (e.deltaY < 0 ? 1.16 : 1 / 1.16));
      clampCamera();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
    };
  }, [world, fortalezas, thumbs]);

  const zoom = (factor: number) => {
    cam.current.z = Math.max(0.008, Math.min(2.3, cam.current.z * factor));
    const el = wrap.current;
    if (!el) return;
    const halfWorld = CLAN_WORLD_HALF_TILES * TILE;
    const centerX = (CLAN_CITY_CENTER_X + 44.5) * TILE;
    const centerY = (CLAN_CITY_CENTER_Y + 58.5) * TILE;
    const halfViewX = el.clientWidth / (2 * cam.current.z);
    const halfViewY = el.clientHeight / (2 * cam.current.z);
    const minX = centerX - halfWorld + halfViewX;
    const maxX = centerX + halfWorld - halfViewX;
    const minY = centerY - halfWorld + halfViewY;
    const maxY = centerY + halfWorld - halfViewY;
    cam.current.x = minX > maxX ? centerX : Math.max(minX, Math.min(maxX, cam.current.x));
    cam.current.y = minY > maxY ? centerY : Math.max(minY, Math.min(maxY, cam.current.y));
  };
  const irA = (f: Fortaleza) => {
    if (!world) return;
    cam.current = {
      ...cam.current,
      x: chunkCoordinate(f, "x") * world.chunkW + f.x,
      y: chunkCoordinate(f, "y") * world.chunkH + f.y,
      z: Math.max(cam.current.z, 0.92),
      fitted: true,
    };
    setSel({ kind: "clan", f });
  };
  const verArea = () => {
    if (!world || !wrap.current) return;
    const chunkX = mine ? chunkCoordinate(mine, "x") : 0;
    const chunkY = mine ? chunkCoordinate(mine, "y") : 0;
    const continent = clanContinentCenterForChunk(chunkX, chunkY);
    const worldExtent = CLAN_WORLD_SIZE_TILES * TILE;
    const fit = Math.min(
      wrap.current.clientWidth / (worldExtent * 1.10),
      wrap.current.clientHeight / (worldExtent * 1.10),
    );
    cam.current = {
      x: (continent.tileX + 44.5) * TILE,
      y: (continent.tileY + 58.5) * TILE,
      z: Math.max(0.008, Math.min(0.12, fit)),
      fitted: true,
    };
    setSel(null);
  };
  const rivales = fortalezas.filter((f) => f.id !== propio).sort((a, b) => Math.abs(a.nivel - (mine?.nivel ?? 1)) - Math.abs(b.nivel - (mine?.nivel ?? 1)));

  return (
    <section className={styles.mundo}>
      <div ref={wrap} className={styles.mundoMapa} data-map-ready={mapReady ? "true" : "false"} role="application" aria-label="Isla de clanes de 5 kilómetros por 5 kilómetros. Arrastra para explorar biomas, ríos, lagos y fortalezas; usa la rueda para acercar.">
        <canvas ref={canvas} className={styles.mundoCanvas} />
        {!mapReady && (
          <div className={styles.mundoLoadOverlay} role="status" aria-live="polite" aria-label="Preparando el mapa de clanes">
            <div aria-hidden="true" className={styles.mundoLoadGrid} />
            <section className={styles.mundoLoadCard}>
              <p className={styles.mundoLoadBrand}>PEAKSCORE</p>
              <div className={styles.mundoLoadFrame}>
                <h2>ISLA DE CLANES</h2>
                <p>5 KM × 5 KM · UNA SOLA ISLA</p>
              </div>
              <div className={styles.mundoLoadMeta}><span>{loadStage}</span><b>{loadProgress}%</b></div>
              <div className={styles.mundoLoadTrack}><span style={{ width: loadProgress + "%" }} /></div>
              <p className={styles.mundoLoadFoot}>ISLA 5 KM × 5 KM · BIOMAS · RÍOS · FORTALEZAS</p>
            </section>
          </div>
        )}
        <div className={styles.mundoZoom}>
          <button type="button" aria-label="Acercar" onClick={() => zoom(1.3)}>+</button>
          <button type="button" aria-label="Alejar" onClick={() => zoom(1 / 1.3)}>−</button>
          <button type="button" aria-label="Ver área cercana" onClick={verArea}>Área</button>
          {mine && <button type="button" aria-label="Centrar cámara en mi fortaleza" onClick={() => irA(mine)}>Fortaleza</button>}
          <button type="button" aria-expanded={showList} onClick={() => setShowList((v) => !v)}>Clanes</button>
        </div>
        {sel?.kind === "clan" && (
          <div className={styles.mundoFicha} role="dialog" aria-label={sel.f.nombre}>
            <button type="button" className={styles.mundoCerrar} aria-label="Cerrar" onClick={() => setSel(null)}>×</button>
            <h3><span className={styles.mundoNivel} style={{ background: sel.f.color }}>{sel.f.nivel}</span> {sel.f.nombre} <small>[{sel.f.etiqueta}]</small></h3>
            <p>{ETAPAS[sel.f.etapa - 1]} · nivel {sel.f.nivel} de 40 · {sel.f.honor_total} de honor · {REGION[sel.f.region] ?? sel.f.region}</p>
            <p className={styles.meta}>Territorio: {chunkCoordinate(sel.f, "x")}, {chunkCoordinate(sel.f, "y")}</p>
            {sel.f.id === propio ? (
              <p className={styles.meta}>Esta es tu fortaleza.</p>
            ) : puedeAtacar ? (
              <button type="button" className={styles.btnDanger} disabled={guerraViva} onClick={() => onAtacar(sel.f)}>
                {guerraViva ? "Ya tienes una guerra en curso" : "Declarar guerra (12 h)"}
              </button>
            ) : (
              <p className={styles.meta}>{propio ? "Solo el líder o un colíder pueden declarar la guerra." : "Funda o únete a un clan para atacar."}</p>
            )}
          </div>
        )}
        {sel?.kind === "zona" && (
          <div className={styles.mundoFicha} role="dialog" aria-label={sel.z.nombre}>
            <button type="button" className={styles.mundoCerrar} aria-label="Cerrar" onClick={() => setSel(null)}>×</button>
            <h3>{sel.z.nombre}</h3>
            <p className={styles.meta}>Territorio {sel.chunkX}, {sel.chunkY} · {sel.key}</p>
            <p>{explored.has(sel.key) || explored.has(sel.z.id) ? "Ya exploraste esta región. Puedes volver a buscar fortalezas." : "Territorio sin explorar. Descubre sus caminos, asentamientos y fortalezas."}</p>
            <button type="button" className={styles.btnGold} disabled={busy} onClick={async () => {
              setBusy(true);
              try { await onExplorar(sel.key); } finally { setBusy(false); }
            }}>
              {busy ? "Explorando…" : explored.has(sel.key) || explored.has(sel.z.id) ? "Volver a explorar" : "Explorar región"}
            </button>
            {!propio && <button type="button" className={styles.btnSmall} onClick={() => onFundar({ x: sel.chunkX, y: sel.chunkY, region: sel.z.id })}>Fundar mi clan aquí · 250 PeakCoins</button>}
          </div>
        )}
      </div>
      {showList && <aside className={styles.mundoLista}>
        <header className={styles.mundoListaHead}>
          <h2>Clanes descubiertos</h2>
          <button type="button" aria-label="Cerrar lista de clanes" onClick={() => setShowList(false)}>×</button>
        </header>
        {!propio && <p>Explora una región y pulsa «Fundar mi clan aquí» para elegir dónde empezar.</p>}
        {rivales.length ? (
          <ul>
            {rivales.map((f) => (
              <li key={f.id}>
                <button type="button" onClick={() => irA(f)}>
                  <span className={styles.mundoNivel} style={{ background: f.color }}>{f.nivel}</span>
                  <span><b>{f.nombre}</b><small>{ETAPAS[f.etapa - 1]} · {f.honor_total} honor</small></span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>Aún no hay clanes descubiertos. Explora nuevos territorios para encontrar rivales.</p>
        )}
      </aside>}
      <div className={styles.mundoEstado}>
        <span className={styles.mundoEstadoDot} />
        <div>
          <b>{mine?.nombre ?? "Tu aldea"}</b>
          <small>{mine ? `Chunk ${chunkCoordinate(mine, "x")}, ${chunkCoordinate(mine, "y")} · nivel ${mine.nivel}` : "Mundo procedural · coordenadas globales"}</small>
        </div>
      </div>
    </section>
  );
}
