import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CreatorSharedDriveFolder from "@/components/creator/CreatorSharedDriveFolder";

export const dynamic = "force-dynamic";

export default async function SharedTeacherFolderPage({
  params,
}: {
  params: Promise<{ folderId: string }>;
}) {
  const { folderId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(folderId)) notFound();

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login?next=" + encodeURIComponent("/biblioteca/" + folderId));

  const { data: folder, error: folderError } = await supabase
    .from("creator_drive_folders")
    .select("id,parent_id,name,color")
    .eq("id", folderId)
    .maybeSingle();

  // RLS hides any folder that the current student is not allowed to access.
  if (folderError || !folder) notFound();

  const [{ data: children, error: childrenError }, { data: files, error: filesError }] = await Promise.all([
    supabase.from("creator_drive_folders")
      .select("id,parent_id,name,color")
      .eq("parent_id", folderId)
      .order("name", { ascending: true }),
    supabase.from("creator_drive_files")
      .select("id,original_filename,file_size_bytes,created_at")
      .eq("folder_id", folderId)
      .eq("upload_status", "uploaded")
      .order("created_at", { ascending: false }),
  ]);

  if (childrenError || filesError) notFound();

  const fileIds = (files ?? []).map((file) => file.id);
  const { data: downloadableIds, error: downloadCheckError } = fileIds.length
    ? await supabase.rpc("creator_drive_downloadable_files", { p_file_ids: fileIds })
    : { data: [], error: null };
  const allowedDownloads = new Set(downloadCheckError ? [] : (downloadableIds ?? []) as string[]);

  return (
    <CreatorSharedDriveFolder
      folder={folder}
      childrenFolders={children ?? []}
      files={(files ?? []).map((file) => ({ ...file, canDownload: allowedDownloads.has(file.id) }))}
    />
  );
}
