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

async function getOwnedPdf(
  context: { params: Promise<{ fileId: string }> },
) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { file: null, error: fail(401) };

  const { fileId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(fileId)) {
    return { file: null, error: fail(404) };
  }

  const { data: file, error: fileError } = await supabase
    .from("creator_drive_files")
    .select("object_path,original_filename,mime_type,file_size_bytes")
    .eq("id", fileId)
    .eq("owner_id", user.id)
    .eq("upload_status", "uploaded")
    .maybeSingle();

  if (fileError || !file || file.mime_type !== "application/pdf") return { file: null, error: fail(404) };
  return { file, error: null };
}

export async function HEAD(
  _request: Request,
  context: { params: Promise<{ fileId: string }> },
) {
  const result = await getOwnedPdf(context);
  if (result.error || !result.file) return result.error ?? fail(404);

  return new NextResponse(null, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(result.file.file_size_bytes),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ fileId: string }> },
) {
  const result = await getOwnedPdf(context);
  if (result.error || !result.file) return result.error ?? fail(404);
  const file = result.file;

  const { data: pdfBlob, error: downloadError } = await (await createClient()).storage
    .from("creator-drive")
    .download(file.object_path);

  if (downloadError || !pdfBlob) return fail(404);

  const filename = file.original_filename.replace(/[\r\n"\\]/g, "_");
  const asciiFilename = filename.replace(/[^\x20-\x7E]/g, "_");
  const encodedFilename = encodeURIComponent(filename).replace(/['()*]/g, (character) =>
    "%" + character.charCodeAt(0).toString(16).toUpperCase(),
  );

  const rangeHeader = request.headers.get("range");
  const commonHeaders = {
    "Content-Type": "application/pdf",
    "Content-Disposition": "inline; filename=\"" + asciiFilename + "\"; filename*=UTF-8''" + encodedFilename,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Content-Security-Policy": "frame-ancestors 'self'; object-src 'none'; base-uri 'none'",
  };

  if (rangeHeader) {
    const match = /^bytes=(\\d*)-(\\d*)$/.exec(rangeHeader);
    if (!match) {
      return new NextResponse(null, {
        status: 416,
        headers: { ...commonHeaders, "Content-Range": "bytes */" + pdfBlob.size },
      });
    }
    const requestedStart = match[1] ? Number(match[1]) : null;
    const requestedEnd = match[2] ? Number(match[2]) : null;
    const start = requestedStart ?? Math.max(0, pdfBlob.size - (requestedEnd ?? 0));
    const end = requestedStart === null
      ? pdfBlob.size - 1
      : Math.min(requestedEnd ?? pdfBlob.size - 1, pdfBlob.size - 1);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || start >= pdfBlob.size) {
      return new NextResponse(null, {
        status: 416,
        headers: { ...commonHeaders, "Content-Range": "bytes */" + pdfBlob.size },
      });
    }
    const chunk = pdfBlob.slice(start, end + 1, "application/pdf");
    return new Response(chunk, {
      status: 206,
      headers: {
        ...commonHeaders,
        "Content-Length": String(chunk.size),
        "Content-Range": "bytes " + start + "-" + end + "/" + pdfBlob.size,
      },
    });
  }

  return new Response(pdfBlob, {
    status: 200,
    headers: {
      ...commonHeaders,
      "Content-Length": String(pdfBlob.size),
    },
  });;
}
