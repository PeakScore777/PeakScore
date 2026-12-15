import { NextResponse } from "next/server";
import { isZone, zoneIndex } from "@/lib/game/server/bank";

export const runtime = "nodejs";

const HEADERS = { "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" };

/** Índice de una zona: ids y temas de sus conceptos, sin preguntas ni respuestas. */
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "selva";
  if (!isZone(id)) return NextResponse.json({ error: "Esa zona no existe." }, { status: 404, headers: HEADERS });
  return NextResponse.json(zoneIndex(id), { headers: HEADERS });
}
