import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function fail(status: number) {
  return new NextResponse("No se pudo abrir el documento.", {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
    },
  });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ fileId: string }> },
) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail(401);

  const { fileId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(fileId)) {
    return fail(404);
  }

  const { data: file, error: fileError } = await supabase
    .from("creator_drive_files")
    .select("object_path,original_filename,mime_type,file_size_bytes")
    .eq("id", fileId)
    .eq("owner_id", user.id)
    .eq("upload_status", "uploaded")
    .maybeSingle();

  if (fileError || !file || file.mime_type !== "application/pdf") return fail(404);

  const { data: pdfBlob, error: downloadError } = await supabase.storage
    .from("creator-drive")
    .download(file.object_path);

  if (downloadError || !pdfBlob) return fail(404);

  const filename = file.original_filename.replace(/[\r\n"\\]/g, "_");
  const asciiFilename = filename.replace(/[^\x20-\x7E]/g, "_");
  const encodedFilename = encodeURIComponent(filename).replace(/['()*]/g, (character) =>
    "%" + character.charCodeAt(0).toString(16).toUpperCase(),
  );

  return new Response(pdfBlob, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": "inline; filename=\"" + asciiFilename + "\"; filename*=UTF-8''" + encodedFilename,
      "Content-Length": String(file.file_size_bytes),
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Content-Security-Policy": "frame-ancestors 'self'; object-src 'none'; base-uri 'none'",
    },
  });
}
