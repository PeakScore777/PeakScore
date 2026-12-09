import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSameOriginMutation, readFormDataWithinLimit } from "@/lib/security/request-guards";
import { inspectAndOptimizeCreatorDrivePdf } from "@/lib/pdf/inspectCreatorDrivePdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_FILE_BYTES + 64 * 1024;

function fail(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    { status, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } },
  );
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return fail("La solicitud no es válida.", 403);

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return fail("Debes iniciar sesión para subir documentos.", 401);

  const parsed = await readFormDataWithinLimit(request, MAX_REQUEST_BYTES);
  if (!parsed.ok) {
    return fail(
      parsed.reason === "too_large"
        ? "El PDF supera el tamaño máximo permitido."
        : "El archivo PDF no se pudo leer.",
      parsed.reason === "too_large" ? 413 : 400,
    );
  }

  const file = parsed.formData.get("file");
  if (!(file instanceof File) || file.size <= 0) return fail("Selecciona un PDF válido.", 400);
  if (file.size > MAX_FILE_BYTES) return fail("Cada PDF debe pesar máximo 15 MB.", 413);
  if (!file.name.toLowerCase().endsWith(".pdf")) return fail("Solo se permiten archivos PDF.", 415);
  if (file.type && file.type !== "application/pdf" && file.type !== "application/octet-stream") {
    return fail("El tipo de archivo no coincide con un PDF.", 415);
  }

  try {
    const input = new Uint8Array(await file.arrayBuffer());
    const inspected = await inspectAndOptimizeCreatorDrivePdf(input);
    const response = new NextResponse(Buffer.from(inspected.bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": "inline; filename=\"prepared.pdf\"",
        "Content-Length": String(inspected.optimizedBytes),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "X-PDF-Security-Check": "passed",
        "X-PDF-Page-Count": String(inspected.pageCount),
        "X-PDF-Optimized": inspected.optimized ? "true" : "false",
        "X-PDF-Original-Bytes": String(inspected.originalBytes),
        "X-PDF-Prepared-Bytes": String(inspected.optimizedBytes),
        "X-PDF-Savings-Bytes": String(inspected.savingsBytes),
        "X-PDF-Savings-Percent": String(inspected.savingsPercent),
        "X-PDF-Optimization-Reason": inspected.reason,
        "X-PDF-Compression-Engine": "qpdf-compress-lossless",
      },
    });
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo revisar el PDF.";
    return fail(message, 400);
  }
}
