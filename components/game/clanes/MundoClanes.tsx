"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { WorldMap } from "@/lib/game/world/map";
import { worldRegionKey, worldTerrainAtGlobalTile, T, TILE, CELL, MAP_W, MAP_H, type WorldMap, type WorldChunkPosition } from "@/lib/game/world/map";
import { hash2, noise2 } from "@/lib/game/world/pixel";
import { bakeGround, type ArtSet, type Sprite } from "@/lib/game/world/art";
import styles from "@/components/game/clanes/clanes.module.css";
import { ETAPAS, H as FH, W as FW, drawFortaleza, loadFortalezaAssets } from "@/components/game/clanes/fortaleza";

type Fortaleza = {
  id: string; nombre: string; etiqueta: string; color: string; nivel: number;
  etapa: number; honor_total: number; x: number; y: number; region: string;
  chunk_x?: number; chunk_y?: number;
};
type Zona = { id: string; x: number; y: number; r: number; nombre: string };
type RenderObject = { x: number; y: number; sprite: Sprite };
type RenderChunk = {
  col: number;
  row: number;
  map: WorldMap;
  mini: HTMLCanvasElement;
  zones: Zona[];
  ground?: HTMLCanvasElement;
  objects?: RenderObject[];
};
type RenderWorld = {
  chunks: Map<string, RenderChunk>;
  chunkW: number;
  chunkH: number;
  artSet: ArtSet;
  regiones: string[];
};
type Selection =
  | { kind: "clan"; f: Fortaleza }
  | { kind: "zona"; z: Zona; chunkX: number; chunkY: number; key: string };

const MAX_WORLD_CHUNK = 1_000_000;
const CLAN_CACHE_LIMIT = 12;
const CLAN_MAX_OBJECTS = 210;
const CLAN_MAP_W = MAP_W;
const CLAN_MAP_H = MAP_H;
const CLAN_CW = (CLAN_MAP_W * TILE) / CELL;
const CLAN_CH = (CLAN_MAP_H * TILE) / CELL;
const clanChunkCache = new Map<string, RenderChunk>();
const MAX_CACHED_CHUNKS = 144;
const CHUNK_KEEP_RADIUS = 10;
const REGION: Record<string, string> = {
  aldea: "Aldea Guatavita", pradera: "Pradera del Colibrí", laguna: "Laguna de Iraca",
  ruinas: "Ruinas del Sol", rio: "Río Funza", bosque: "Bosque de la Niebla",
  cueva: "Cueva de los Huesos", templo: "Templo del Jaguar", paramo: "Páramo de Sumapaz",
  desierto: "Desierto de la Tatacoa", cementerio: "Cementerio Olvidado", puerto: "Puerto del Río",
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
  [T.STONE]: [145, 145, 133],
  [T.SWAMP]: [79, 111, 100],
  [T.FIELD]: [155, 119, 76],
  [T.BRIDGE_H]: [125, 96, 68],
  [T.BRIDGE_V]: [125, 96, 68],
  [T.PARAMO]: [163, 164, 119],
  [T.DESERT]: [193, 143, 94],
};

function bakeAtlasChunk(map: WorldMap, col: number, row: number, includeStoryLandmarks = false) {
  const canvas = document.createElement("canvas");
  canvas.width = map.w;
  canvas.height = map.h;
  const context = canvas.getContext("2d");
  if (!context) return bakeMinimap(map);

  const originX = col * map.w - 44;
  const originY = row * map.h - 58;
  const terrain = new Uint8Array(map.ground.length);
  const remote = col !== 0 || row !== 0;
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      const index = y * map.w + x;
      let type = map.ground[index] as number;
      // Los cuatro pasillos de salida existen en el mundo jugable, pero
      // el atlas no dibuja sus franjas de acceso artificiales en cada chunk.
      const midX = Math.floor(map.w / 2);
      const midY = Math.floor(map.h / 2);
      const landing =
        ((x >= midX - 2 && x <= midX + 2) && (y < 9 || y >= map.h - 9)) ||
        ((y >= midY - 2 && y <= midY + 2) && (x < 9 || x >= map.w - 9));
      if (remote && landing) {
        type = worldTerrainAtGlobalTile(originX + x, originY + y);
      }
      terrain[index] = type;
    }
  }

  const waterAt = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= map.w || y >= map.h) {
      const outside = worldTerrainAtGlobalTile(originX + x, originY + y);
      return outside === T.WATER || outside === T.DEEP;
    }
    const type = terrain[y * map.w + x];
    return type === T.WATER || type === T.DEEP;
  };
  const image = context.createImageData(map.w, map.h);
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      const index = y * map.w + x;
      let type = terrain[index];
      const water = type === T.WATER || type === T.DEEP;
      const nearWater = waterAt(x - 1, y) || waterAt(x + 1, y) || waterAt(x, y - 1) || waterAt(x, y + 1);
      const nearLand = !waterAt(x - 1, y) || !waterAt(x + 1, y) || !waterAt(x, y - 1) || !waterAt(x, y + 1);
      if (water && nearLand) type = T.WATER;
      else if (!water && nearWater && type !== T.STONE) type = T.SAND;

      const base = ATLAS_PALETTE[type] ?? ATLAS_PALETTE[T.GRASS];
      const globalX = originX + x;
      const globalY = originY + y;
      const texture = (hash2(globalX, globalY, 20261252) - 0.5) * 13;
      const wave = water ? Math.sin(globalX * 0.055 + globalY * 0.028) * 3 : 0;
      const offset = (index * 4);
      image.data[offset] = Math.max(0, Math.min(255, base[0] + texture + wave));
      image.data[offset + 1] = Math.max(0, Math.min(255, base[1] + texture + wave));
      image.data[offset + 2] = Math.max(0, Math.min(255, base[2] + texture + wave));
      image.data[offset + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);

  // Solo se dibujan landmarks cuando una vista los solicita expresamente.
  if (includeStoryLandmarks && !remote) {
    for (const object of map.objects) {
      if (object.kind !== "casa" && object.kind !== "templo" && object.kind !== "cueva") continue;
      context.fillStyle = object.kind === "templo" ? "#e9d18c" : "#f0e1b9";
      context.fillRect(Math.round(object.x / 32), Math.round(object.y / 32) - 1, 2, 2);
    }
  }
  return canvas;
}


const CLAN_WORLD_SEED = 20261222;
function clanTerrainAtGlobalTile(globalX: number, globalY: number): number {
  const seed = CLAN_WORLD_SEED;
  const continental = noise2(globalX / 520, globalY / 470, seed) * 0.62
    + noise2(globalX / 170, globalY / 155, seed + 1) * 0.28
    + noise2(globalX / 54, globalY / 48, seed + 2) * 0.1;
  const shaped = 0.54 + (continental - 0.5) * 0.72
    + (noise2(globalX / 83, globalY / 91, seed + 3) - 0.5) * 0.11;
  if (shaped < 0.455) return T.DEEP;
  if (shaped < 0.49) return T.WATER;
  if (shaped < 0.535) return T.SAND;
  const heat = noise2(globalX / 580, globalY / 510, seed + 4);
  const moisture = noise2(globalX / 310, globalY / 280, seed + 5);
  const relief = noise2(globalX / 120, globalY / 105, seed + 6);
  if (relief > 0.77) return T.STONE;
  if (heat < 0.26) return T.PARAMO;
  if (heat > 0.68 && moisture < 0.46) return T.DESERT;
  if (moisture > 0.7 && heat > 0.45) return T.FOREST;
  if (moisture > 0.68) return T.SWAMP;
  if (moisture > 0.51) return T.MEADOW;
  return T.GRASS;
}
const CLAN_BIOMES: { id:string; name:string; terrain:number }[] = [
  {id:"pradera",name:"Llanuras de Aural",terrain:T.GRASS},
  {id:"bosque",name:"Bosque de Eldoria",terrain:T.FOREST},
  {id:"paramo",name:"Tierras Altas de Nival",terrain:T.PARAMO},
  {id:"desierto",name:"Mar de Dunas",terrain:T.DESERT},
  {id:"laguna",name:"Lagos de Esmeralda",terrain:T.WATER},
  {id:"rio",name:"Río de las Coronas",terrain:T.SAND},
];
const CLAN_REGION_NAMES: Record<string,string> = {
  aldea:"Valle de los Fundadores",pradera:"Llanuras de Aural",laguna:"Lagos de Esmeralda",
  ruinas:"Ruinas de Kair",rio:"Río de las Coronas",bosque:"Bosque de Eldoria",
  cueva:"Cavernas de Obsidiana",templo:"Santuario del Alba",paramo:"Tierras Altas de Nival",
  desierto:"Mar de Dunas",cementerio:"Campos del Ocaso",puerto:"Costa de los Navegantes",
  campamento:"Marca de Hierro",torre:"Cumbres del Vigía",
};
function buildClanChunk(col:number,row:number): RenderChunk {
  const key=chunkKey(col,row);
  const cached=clanChunkCache.get(key);
  if(cached){clanChunkCache.delete(key);clanChunkCache.set(key,cached);return cached;}
  const w=CLAN_MAP_W,h=CLAN_MAP_H,originX=col*w-44,originY=row*h-58;
  const ground=new Uint8Array(w*h),solid=new Uint8Array(CLAN_CW*CLAN_CH);
  const objects:WorldMap["objects"]=[];
  const counts=new Map<number,number>();
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const t=clanTerrainAtGlobalTile(originX+x,originY+y);
    ground[y*w+x]=t;counts.set(t,(counts.get(t)??0)+1);
  }
  for(let y=3;y<h-3&&objects.length<CLAN_MAX_OBJECTS;y+=3)for(let x=3;x<w-3&&objects.length<CLAN_MAX_OBJECTS;x+=3){
    const t=ground[y*w+x],roll=hash2(originX+x,originY+y,CLAN_WORLD_SEED+10);
    const variant=Math.floor(hash2(originX+x,originY+y,CLAN_WORLD_SEED+11)*4);
    if(t===T.WATER||t===T.DEEP||t===T.PATH)continue;
    const add=(kind:WorldMap["objects"][number]["kind"],v=0)=>objects.push({
      id:"clan-"+col+"-"+row+"-"+kind+"-"+objects.length,kind,x:x*TILE,y:y*TILE,v
    });
    if(t===T.FOREST&&roll<0.2)add("arbol",1+variant%2);
    else if(t===T.DESERT&&roll<0.07)add("cactus",variant%3);
    else if(t===T.PARAMO&&roll<0.16)add("frailejon",variant%3);
    else if(t===T.SWAMP&&roll<0.11)add("junco",variant%2);
    else if(roll<0.016)add("roca",variant%3);
    else if(roll<0.023)add("arbusto",variant%3);
  }
  for(let y=0;y<CLAN_CH;y++)for(let x=0;x<CLAN_CW;x++){
    const t=ground[Math.floor(y*CELL/TILE)*w+Math.floor(x*CELL/TILE)];
    if(t===T.WATER||t===T.DEEP)solid[y*CLAN_CW+x]=1;
  }
  const top=[...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,3);
  const zones:Zona[]=top.map(([terrain],i)=>{
    const info=CLAN_BIOMES.find(b=>b.terrain===terrain);
    return info?{id:info.id,x:w*TILE*(0.28+0.22*i),y:h*TILE*(0.32+0.16*i),r:Math.min(w,h)*TILE*0.25,nombre:info.name}:null;
  }).filter((z):z is Zona=>Boolean(z));
  const map={w,h,ground,solid,cw:CLAN_CW,ch:CLAN_CH,objects,pois:[],spawns:[],npcs:[],zones:[],seed:hash2(col,row,CLAN_WORLD_SEED)*0xffffffff>>>0,start:{x:w*TILE/2,y:h*TILE/2}} as WorldMap;
  const chunk:RenderChunk={col,row,map,mini:bakeAtlasChunk(map,col,row),zones};
  clanChunkCache.set(key,chunk);
  while(clanChunkCache.size>CLAN_CACHE_LIMIT)clanChunkCache.delete(clanChunkCache.keys().next().value??"");
  return chunk;
}

function makeChunk(world: RenderWorld, col: number, row: number): RenderChunk {
  const chunk = buildClanChunk(col, row);
  chunk.zones = chunk.zones.filter((z) => world.regiones.includes(z.id));
  return chunk;
}
function buildChunkDetail(world: RenderWorld, chunk: RenderChunk) {
  if (chunk.ground && chunk.objects) return;
  chunk.ground = bakeGround(chunk.map).canvas;
  const objects: RenderObject[] = [];
  for (const o of chunk.map.objects) {
    const sprite = world.artSet.get(o.kind, o.v, 0, o.ref);
    if (sprite) objects.push({ x: o.x, y: o.y, sprite });
  }
  chunk.objects = objects.sort((a, b) => a.y - b.y);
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
  const explored = useMemo(() => new Set(exploradas), [exploradas]);
  const mine = fortalezas.find((f) => f.id === propio);

  useEffect(() => {
    let alive = true;
    setMapReady(false);
    setLoadProgress(4);
    setLoadStage("Generando continentes y costas");
    void Promise.all([import("@/lib/game/world/art"), import("@/lib/game/world/map")]).then(([a, m]) => {
      const center = buildClanChunk(0, 0);
      const map = center.map;
      setLoadProgress(36);
      setLoadStage("Preparando la cartografía regional");
      const next: RenderWorld = {
        chunks: new Map(),
        chunkW: map.w * m.TILE,
        chunkH: map.h * m.TILE,
        artSet: a.buildArt(),
        regiones,
      };
      next.chunks.set(chunkKey(0, 0), center);
      if (alive) {
        setLoadProgress(46);
        setLoadStage("Precargando territorios cercanos");
        const initial = [[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]] as const;
        let done = 0;
        for (const [cx,cy] of initial) {
          if (cx !== 0 || cy !== 0) next.chunks.set(chunkKey(cx,cy),makeChunk(next,cx,cy));
          done++;
          setLoadProgress(46 + Math.round(done/initial.length*36));
        }
        setLoadStage("Esperando recursos cartográficos");
        setWorld(next);
      }
    }).catch(() => {
      if (alive) setWorld(null);
    });
    return () => { alive = false; };
  }, [regiones]);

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
        setLoadProgress(94);
        setLoadStage("Verificando fortalezas y emblemas");
      }
    }).catch(() => {
      if (alive) {
        setThumbs(new Map());
        setLoadProgress(94);
        setLoadStage("Mapa listo; algunas insignias se cargarán al acercarte");
      }
    });
    return () => { alive = false; };
  }, [fortalezas]);

  useEffect(() => {
    const el = wrap.current;
    if (!world || !el || cam.current.fitted) return;
    const x = chunkCoordinate(mine ?? { chunk_x: 0, chunk_y: 0 } as Fortaleza, "x");
    const y = chunkCoordinate(mine ?? { chunk_x: 0, chunk_y: 0 } as Fortaleza, "y");
    cam.current = {
      x: x * world.chunkW + (mine?.x ?? world.chunkW * 0.48),
      y: y * world.chunkH + (mine?.y ?? world.chunkH * 0.52),
      z: 0.92,
      fitted: true,
    };
  }, [world, mine]);

  useEffect(() => {
    const c = canvas.current;
    const el = wrap.current;
    if (!c || !el || !world) return;
    let raf = 0;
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
        else if (distance > 0 && chunk.ground) {
          chunk.ground = undefined;
          chunk.objects = undefined;
        }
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
          chunk = makeChunk(world, col, row);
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

      for (const chunk of visible) {
        const originX = chunk.col * world.chunkW;
        const originY = chunk.row * world.chunkH;
        const wantsDetail = false;
        const image = chunk.mini;
        const px = sx(originX);
        const py = sy(originY);
        g.drawImage(image, px, py, world.chunkW * z, world.chunkH * z);

        // Los nombres de región aparecen solo en la escala de atlas;
        // al acercarse, manda el arte pixel-art del terreno.
        if (!(chunk.col === 0 && chunk.row === 0) && z >= 0.035 && z < 0.16 && chunk.zones.length) {
          const region = chunk.zones[0];
          const labelX = px + region.x * z;
          const labelY = py + region.y * z;
          g.save();
          g.globalAlpha = Math.min(1, (z - 0.025) / 0.025) * 0.92;
          g.font = "700 10px Georgia, serif";
          g.textAlign = "center";
          g.textBaseline = "middle";
          const labelWidth = Math.min(150, Math.max(72, world.chunkW * z - 18));
          g.fillStyle = "rgba(13, 35, 47, 0.62)";
          g.beginPath();
          g.roundRect(labelX - labelWidth / 2, labelY - 10, labelWidth, 20, 6);
          g.fill();
          g.strokeStyle = "rgba(222, 205, 157, 0.5)";
          g.lineWidth = 1;
          g.stroke();
          g.fillStyle = "#f0e4bd";
          g.fillText(region.nombre, labelX, labelY + 0.5, labelWidth - 10);
          g.restore();
        }

        const clanItems = fortalezas.filter((f) =>
          chunkCoordinate(f, "x") === chunk.col && chunkCoordinate(f, "y") === chunk.row,
        );
        for (const f of clanItems) {
          const img = thumbs.get(f.id);
          if (!img) continue;
          const dx = px + f.x * z;
          const dy = py + f.y * z;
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
            g.fillText(f.id === propio ? "NIVEL " + f.nivel : f.etiqueta, dx, dy - img.height * z / 2 - 14);
          }
        }
      }

      const requiredChunks = ["0:0", "1:0", "-1:0", "0:1", "0:-1", "1:1", "-1:1", "1:-1", "-1:-1"];
      const initialTerrainReady = requiredChunks.every((key) => world.chunks.has(key));
      const nearbyFortresses = fortalezas.filter((fortress) => {
        const dx = Math.abs(chunkCoordinate(fortress, "x"));
        const dy = Math.abs(chunkCoordinate(fortress, "y"));
        return Math.max(dx, dy) <= 1;
      });
      const allFortressThumbnailsReady = nearbyFortresses.every((fortress) => thumbs.has(fortress.id));
      if (!mapReady && initialTerrainReady && allFortressThumbnailsReady) {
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
    const clampZoom = (z: number) => Math.max(0.018, Math.min(2.3, z));
    const clampCamera = () => {
      const limitX = MAX_WORLD_CHUNK * world.chunkW;
      const limitY = MAX_WORLD_CHUNK * world.chunkH;
      cam.current.x = Math.max(-limitX, Math.min(limitX, cam.current.x));
      cam.current.y = Math.max(-limitY, Math.min(limitY, cam.current.y));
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
      const chunk = world.chunks.get(chunkId) ?? makeChunk(world, chunkX, chunkY);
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

  const zoom = (factor: number) => { cam.current.z = Math.max(0.018, Math.min(2.3, cam.current.z * factor)); };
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
    cam.current = {
      x: chunkX * world.chunkW + world.chunkW / 2,
      y: chunkY * world.chunkH + world.chunkH / 2,
      z: Math.min(wrap.current.clientWidth / (world.chunkW * 7), wrap.current.clientHeight / (world.chunkH * 7)),
      fitted: true,
    };
    setSel(null);
  };
  const rivales = fortalezas.filter((f) => f.id !== propio).sort((a, b) => Math.abs(a.nivel - (mine?.nivel ?? 1)) - Math.abs(b.nivel - (mine?.nivel ?? 1)));

  return (
    <section className={styles.mundo}>
      <div ref={wrap} className={styles.mundoMapa} data-map-ready={mapReady ? "true" : "false"} role="application" aria-label="Mundo de clanes procedural. Arrastra para explorar territorios sin bordes, usa la rueda para acercar y selecciona regiones o fortalezas.">
        <canvas ref={canvas} className={styles.mundoCanvas} />
        {!mapReady && (
          <div className={styles.mundoLoadOverlay} role="status" aria-live="polite" aria-label="Preparando el mapa de clanes">
            <div aria-hidden="true" className={styles.mundoLoadGrid} />
            <section className={styles.mundoLoadCard}>
              <p className={styles.mundoLoadBrand}>PEAKSCORE</p>
              <div className={styles.mundoLoadFrame}>
                <h2>ATLAS DE CLANES</h2>
                <p>GENERANDO EL NUEVO MUNDO</p>
              </div>
              <div className={styles.mundoLoadMeta}><span>{loadStage}</span><b>{loadProgress}%</b></div>
              <div className={styles.mundoLoadTrack}><span style={{ width: loadProgress + "%" }} /></div>
              <p className={styles.mundoLoadFoot}>CONTINENTES · REGIONES · FORTALEZAS</p>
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
