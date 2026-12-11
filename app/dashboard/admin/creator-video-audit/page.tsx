import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { requireAdmin } from "@/lib/auth/admin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import CreatorVideoRightsAuditQueue, { type CreatorVideoAuditItem } from "@/components/admin/CreatorVideoRightsAuditQueue";

export const dynamic = "force-dynamic";

export default async function CreatorVideoAuditPage() {
  await requireAdmin();

  const { data: audits, error } = await supabaseAdmin
    .from("creator_video_human_audits")
    .select("id,content_id,owner_id,video_kind,access_type,visibility,submitted_at")
    .eq("status", "pending")
    .order("submitted_at", { ascending: true })
    .limit(100);

  const auditRows = audits ?? [];
  const contentIds = auditRows.map((item) => item.content_id);
  const ownerIds = Array.from(new Set(auditRows.map((item) => item.owner_id)));

  const [{ data: contents }, { data: profiles }, { data: assets }] = await Promise.all([
    contentIds.length
      ? supabaseAdmin.from("creator_contents").select("id,title,description,subject").in("id", contentIds)
      : Promise.resolve({ data: [] }),
    ownerIds.length
      ? supabaseAdmin.from("profiles").select("id,full_name").in("id", ownerIds)
      : Promise.resolve({ data: [] }),
    contentIds.length
      ? supabaseAdmin.from("creator_content_assets").select("content_id,object_path").in("content_id", contentIds).eq("asset_type", "course_video").eq("upload_status", "uploaded")
      : Promise.resolve({ data: [] }),
  ]);

  const contentMap = new Map((contents ?? []).map((item) => [item.id, item]));
  const profileMap = new Map((profiles ?? []).map((item) => [item.id, item]));
  const assetMap = new Map((assets ?? []).map((item) => [item.content_id, item.object_path]));

  const items: CreatorVideoAuditItem[] = (await Promise.all(auditRows.map(async (audit) => {
    const content = contentMap.get(audit.content_id);
    const objectPath = assetMap.get(audit.content_id);
    if (!content || !objectPath) return null;
    const { data: signed } = await supabaseAdmin.storage.from("creator-content").createSignedUrl(objectPath, 20 * 60);
    if (!signed?.signedUrl) return null;
    return {
      auditId: audit.id,
      contentId: audit.content_id,
      ownerName: profileMap.get(audit.owner_id)?.full_name ?? "Profesor PeakScore",
      title: content.title,
      description: content.description ?? "",
      subject: content.subject,
      videoKind: audit.video_kind,
      accessType: audit.access_type,
      visibility: audit.visibility,
      submittedAt: audit.submitted_at,
      videoUrl: signed.signedUrl,
    };
  }))).filter((item): item is CreatorVideoAuditItem => item !== null);

  return (
    <main className="min-h-screen bg-[#060B18] px-4 py-7 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <Link href="/dashboard/admin" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 transition hover:text-cyan-200">
          <ArrowLeft size={15}/> Volver a administración
        </Link>
        <header className="mt-6 flex flex-col gap-3 border-b border-white/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300/80">PEAKSCORE / DERECHOS DE AUTOR</p>
            <h1 className="mt-2 text-2xl font-black sm:text-3xl">Auditoría humana de videos</h1>
            <p className="mt-2 max-w-2xl text-xs leading-5 text-slate-400">Cada Chispa y cada video de curso gratuito o Premium aparece aquí después de publicarse. Revisa audio, música, imágenes y fragmentos.</p>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-amber-300/20 bg-amber-300/[.05] px-3 py-2 text-xs font-semibold text-amber-100">
            <ShieldCheck size={15}/> {items.length} pendientes
          </div>
        </header>
        {error ? (
          <section className="mt-7 rounded-xl border border-red-300/20 bg-red-300/[.05] p-5 text-sm text-red-100">No se pudo cargar la cola de auditoría. Revisa la migración y los permisos de la base de datos.</section>
        ) : (
          <CreatorVideoRightsAuditQueue items={items}/>
        )}
      </div>
    </main>
  );
}
