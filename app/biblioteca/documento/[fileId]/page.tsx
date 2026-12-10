import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CreatorSharedDriveDocument from "@/components/creator/CreatorSharedDriveDocument";

export const dynamic = "force-dynamic";

export default async function SharedDriveDocumentPage({
  params,
}: {
  params: Promise<{ fileId: string }>;
}) {
  const { fileId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(fileId)) {
    notFound();
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    redirect("/login?next=" + encodeURIComponent("/biblioteca/documento/" + fileId));
  }

  // The file SELECT policy checks the document's policy and every parent folder.
  // No service-role client is used to decide whether the student can view it.
  const { data: file, error: fileError } = await supabase
    .from("creator_drive_files")
    .select("id,original_filename,mime_type,upload_status")
    .eq("id", fileId)
    .eq("upload_status", "uploaded")
    .maybeSingle();

  if (fileError || !file || file.mime_type !== "application/pdf") {
    notFound();
  }

  const { data: canDownload, error: downloadCheckError } = await supabase.rpc(
    "creator_drive_can_download",
    { p_file_id: fileId },
  );

  return (
    <CreatorSharedDriveDocument
      file={{ id: file.id, original_filename: file.original_filename }}
      canDownload={!downloadCheckError && canDownload === true}
    />
  );
}
