import { NextResponse } from "next/server";
import { getOrbyOwner } from "@/lib/auth/orby-owner";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function GET() {
  const owner = await getOrbyOwner();
  if (!owner?.user) return jsonError("Acceso reservado al administrador.", 403);

  const { data, error } = await supabaseAdmin
    .from("orby_knowledge_documents")
    .select("id,title,original_name,subject,topic,page_count,chunk_count,status,embedded_chunk_count,knowledge_profile_status,knowledge_profile_version,knowledge_pipeline_version,concept_count,ingestion_status,coverage_percent,visual_pages_total,visual_pages_reviewed,auto_review_count,next_review_at,created_at,updated_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    console.error("[Orby Knowledge] List failed.", { code: error.code });
    return jsonError("No se pudo cargar la biblioteca de Orby.", 503);
  }

  return NextResponse.json(
    { documents: data ?? [] },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
