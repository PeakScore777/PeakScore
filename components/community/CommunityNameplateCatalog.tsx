"use client";

import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, CirclePlay, Coins, Film, LoaderCircle, LockKeyhole, Plus, Trash2, X } from "lucide-react";

type Plate = {
  id: string; name: string; description: string; category: string;
  assetPath: string | null; previewPath: string | null; priceCoins: number;
  rarity: "common" | "rare" | "epic" | "legendary"; metadata: Record<string, unknown>; limited: boolean;
};
type CatalogResponse = {
  profile?: { coins?: number };
  catalog?: Plate[];
  inventory?: { cosmeticId: string }[];
  equipped?: { slot: string; cosmeticId: string }[];
  error?: string;
};

function StaticPlateThumbnail({ src, name }: { src: string; name: string }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (typeof IntersectionObserver === "undefined") { video.src = src; return; }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        video.src = src;
        observer.disconnect();
      }
    }, { rootMargin: "120px" });
    observer.observe(video);
    return () => observer.disconnect();
  }, [src]);
  return <video ref={ref} muted playsInline preload="none" disablePictureInPicture
    onLoadedMetadata={(event) => {
      const video = event.currentTarget;
      video.pause();
      try { video.currentTime = Math.min(0.12, Math.max(0, video.duration / 20)); } catch { /* Wait for a seekable frame. */ }
    }}
    onLoadedData={(event) => event.currentTarget.pause()}
    aria-label={"Miniatura detenida de " + name}/>;
}

export default function CommunityNameplateCatalog({ displayName, accountName, onClose }: {
  displayName: string; accountName: string; onClose: () => void;
}) {
  const [plates, setPlates] = useState<Plate[]>([]);
  const [ownedIds, setOwnedIds] = useState<string[]>([]);
  const [equippedId, setEquippedId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [coins, setCoins] = useState(0);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("0");
  const [rarity, setRarity] = useState<Plate["rarity"]>("rare");
  const [file, setFile] = useState<File | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const previewRef = useRef<HTMLVideoElement | null>(null);

  const refresh = useCallback(async (keepSelection = true) => {
    setLoading(true);
    setError("");
    try {
      const [catalogResponse, permissionResponse] = await Promise.all([
        fetch("/api/profile/cosmetics", { credentials: "same-origin", cache: "no-store" }),
        fetch("/api/community/nameplate-collection", { credentials: "same-origin", cache: "no-store" }),
      ]);
      const data = await catalogResponse.json().catch(() => null) as CatalogResponse | null;
      const permissions = await permissionResponse.json().catch(() => null) as { canManage?: boolean; error?: string } | null;
      if (!catalogResponse.ok) throw new Error(data?.error ?? "No se pudo cargar el catálogo.");
      if (!permissionResponse.ok) throw new Error(permissions?.error ?? "No se pudieron validar los permisos.");
      const list = (data?.catalog ?? []).filter((item) => item.category === "nameplate" && Boolean(item.assetPath));
      const owned = (data?.inventory ?? []).map((item) => item.cosmeticId);
      const equipped = (data?.equipped ?? []).find((item) => item.slot === "nameplate")?.cosmeticId ?? null;
      setPlates(list);
      setOwnedIds(owned);
      setEquippedId(equipped);
      setCoins(Number(data?.profile?.coins ?? 0));
      setCanManage(permissions?.canManage === true);
      setSelectedId((current) => keepSelection && current && list.some((item) => item.id === current)
        ? current : equipped && list.some((item) => item.id === equipped) ? equipped : list[0]?.id ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo cargar el catálogo.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(false); }, [refresh]);

  const selected = plates.find((item) => item.id === selectedId) ?? null;
  const owned = selected ? ownedIds.includes(selected.id) : false;
  const equipped = Boolean(selected && equippedId === selected.id);

  async function action(payload: { action: string; cosmeticId?: string; slot?: string }) {
    const response = await fetch("/api/profile/cosmetics", {
      method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => null) as { error?: string } | null;
    if (!response.ok) throw new Error(result?.error ?? "No se pudo actualizar la placa.");
  }

  async function equipSelected() {
    if (!selected || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      if (!owned) await action({ action: "purchase", cosmeticId: selected.id });
      await action({ action: "equip", cosmeticId: selected.id, slot: "nameplate" });
      await refresh();
      setNotice("Placa equipada correctamente.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo equipar la placa."); }
    finally { setBusy(false); }
  }

  async function unequip() {
    setBusy(true); setError(""); setNotice("");
    try {
      await action({ action: "unequip", slot: "nameplate" });
      await refresh();
      setNotice("Placa retirada. Tu nombre vuelve a mostrarse sin decoración.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo retirar la placa."); }
    finally { setBusy(false); }
  }

  async function publish() {
    if (!file || title.trim().length < 2 || busy) { setError("Escribe un nombre y selecciona un vídeo MP4 o WebM."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const form = new FormData();
      form.set("title", title.trim()); form.set("priceCoins", price); form.set("rarity", rarity); form.set("file", file);
      const response = await fetch("/api/community/nameplate-collection", { method: "POST", credentials: "same-origin", body: form });
      const result = await response.json().catch(() => null) as { cosmetic?: Plate; error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? "No se pudo publicar la placa.");
      const newId = result?.cosmetic?.id ?? null;
      setTitle(""); setPrice("0"); setRarity("rare"); setFile(null); setUploadOpen(false);
      await refresh(false);
      if (newId) setSelectedId(newId);
      setNotice("Placa publicada en la colección.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo publicar la placa."); }
    finally { setBusy(false); }
  }

  async function removePlate(plate: Plate) {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/community/nameplate-collection", {
        method: "DELETE", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: plate.id }),
      });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? "No se pudo retirar la placa.");
      await refresh(false);
      setNotice("Placa retirada del catálogo.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo retirar la placa."); }
    finally { setBusy(false); }
  }

  function togglePreview() {
    const video = previewRef.current;
    if (!video || !selected) return;
    if (video.paused) {
      void video.play().then(() => setPreviewPlaying(true)).catch(() => setError("No se pudo reproducir esta vista previa."));
    } else { video.pause(); setPreviewPlaying(false); }
  }

  const rarityLabel = (value: Plate["rarity"]) => value === "legendary" ? "Legendaria" : value === "epic" ? "Épica" : value === "rare" ? "Rara" : "Común";

  return createPortal(
    <div className="ps-nameplate-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className="ps-nameplate-modal" role="dialog" aria-modal="true" aria-labelledby="ps-nameplate-title">
        <header className="ps-nameplate-header">
          <div><span className="ps-nameplate-kicker">PEAKSCORE / IDENTIDAD</span><h2 id="ps-nameplate-title">Placas de identificación</h2><p>Decora tu nombre con animaciones propias.</p></div>
          <div className="ps-nameplate-header-actions">
            {canManage && <button type="button" className="ps-nameplate-add" onClick={() => setUploadOpen((value) => !value)}><Plus size={15}/>{uploadOpen ? "Cerrar carga" : "Subir placa"}</button>}
            <button type="button" className="ps-nameplate-close" aria-label="Cerrar catálogo" onClick={onClose} disabled={busy}><X size={18}/></button>
          </div>
        </header>

        {canManage && uploadOpen && <div className="ps-nameplate-upload">
          <div className="ps-nameplate-upload-title"><Film size={16}/><strong>Nueva placa animada</strong><span>Solo administración</span></div>
          <div className="ps-nameplate-upload-grid">
            <label className="ps-nameplate-field wide"><span>Nombre</span><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={36} placeholder="Ej. Zombie Grasp"/></label>
            <label className="ps-nameplate-field"><span>Precio en PeakCoins</span><input type="number" min="0" max="50000" step="25" value={price} onChange={(event) => setPrice(event.target.value)}/></label>
            <label className="ps-nameplate-field"><span>Rareza</span><select value={rarity} onChange={(event) => setRarity(event.target.value as Plate["rarity"])}><option value="common">Común</option><option value="rare">Rara</option><option value="epic">Épica</option><option value="legendary">Legendaria</option></select></label>
            <label className="ps-nameplate-file"><Film size={16}/><span>{file?.name ?? "Seleccionar MP4 / WebM"}</span><input type="file" accept="video/mp4,video/webm,.mp4,.webm" onChange={(event) => setFile(event.target.files?.[0] ?? null)}/></label>
            <button type="button" className="ps-nameplate-publish" onClick={() => void publish()} disabled={busy || !file || title.trim().length < 2}>{busy ? <LoaderCircle size={14} className="ps-nameplate-spin"/> : <Plus size={14}/>}Publicar</button>
          </div>
          <small>MP4 o WebM · máximo 8 MB · precio configurable con PeakCoins</small>
        </div>}

        <div className="ps-nameplate-layout">
          <div className="ps-nameplate-gallery">
            <div className="ps-nameplate-gallery-title"><strong>Colección</strong><span>{plates.length} {plates.length === 1 ? "placa" : "placas"}</span></div>
            {loading ? <div className="ps-nameplate-empty"><LoaderCircle size={22} className="ps-nameplate-spin"/>Cargando colección…</div> : plates.length ? (
              <div className="ps-nameplate-grid">
                {plates.map((plate) => {
                  const hasIt = ownedIds.includes(plate.id);
                  const isEquipped = equippedId === plate.id;
                  return <article key={plate.id} className={"ps-nameplate-card" + (selectedId === plate.id ? " selected" : "")}>
                    <button type="button" className="ps-nameplate-card-select" onClick={() => { setSelectedId(plate.id); setPreviewPlaying(false); setError(""); setNotice(""); }} aria-pressed={selectedId === plate.id}>
                      <span className="ps-nameplate-art"><StaticPlateThumbnail src={plate.previewPath ?? plate.assetPath ?? ""} name={plate.name}/><strong>{displayName || "Tu nombre"}</strong>
                        {isEquipped && <i><Check size={11}/> Equipada</i>}</span>
                      <span className="ps-nameplate-card-copy"><b>{plate.name}</b><small>{rarityLabel(plate.rarity)} · {hasIt ? "Desbloqueada" : plate.priceCoins === 0 ? "Gratis" : plate.priceCoins.toLocaleString("es-CO") + " PeakCoins"}</small></span>
                    </button>
                    {canManage && !hasIt && !isEquipped && <button className="ps-nameplate-delete" type="button" title="Retirar placa" aria-label={"Retirar " + plate.name} onClick={() => void removePlate(plate)} disabled={busy}><Trash2 size={13}/></button>}
                  </article>;
                })}
              </div>
            ) : <div className="ps-nameplate-empty"><Film size={25}/><strong>La colección está vacía</strong><span>Las placas que se publiquen aparecerán aquí.</span></div>}
          </div>

          <aside className="ps-nameplate-preview">
            <div className="ps-nameplate-preview-label"><span>VISTA PREVIA</span><small>{previewPlaying ? "EN MOVIMIENTO" : "DETENIDA"}</small></div>
            {selected ? <>
              <div className="ps-nameplate-stage"><video ref={previewRef} key={selected.id} src={selected.assetPath ?? undefined} muted playsInline loop preload="metadata" onPause={() => setPreviewPlaying(false)}/><strong>{displayName || "Tu nombre"}</strong></div>
              <div className="ps-nameplate-details"><b>{selected.name}</b><p>{selected.description || "Una animación para destacar tu identidad."}</p><small>{accountName ? "@" + accountName : "Perfil PeakScore"} · {rarityLabel(selected.rarity)}</small></div>
              <div className="ps-nameplate-actions">
                <button type="button" onClick={togglePreview}><CirclePlay size={15}/>{previewPlaying ? "Pausar" : "Reproducir vista previa"}</button>
                {equipped ? <button type="button" disabled><Check size={14}/>Equipada</button> :
                  <button type="button" className="primary" onClick={() => void equipSelected()} disabled={busy || (!owned && selected.priceCoins > coins)}>
                    {busy ? <LoaderCircle size={14} className="ps-nameplate-spin"/> : owned ? <Check size={14}/> : <LockKeyhole size={14}/>}
                    {owned ? "Equipar placa" : selected.priceCoins === 0 ? "Desbloquear gratis" : "Desbloquear · " + selected.priceCoins.toLocaleString("es-CO") + " PC"}
                  </button>}
              </div>
              {!owned && selected.priceCoins > coins && <small className="ps-nameplate-shortage"><Coins size={12}/>Te faltan {(selected.priceCoins - coins).toLocaleString("es-CO")} PeakCoins.</small>}
            </> : <div className="ps-nameplate-preview-empty"><Film size={27}/>Selecciona una placa para verla con tu nombre.</div>}
            <div className="ps-nameplate-wallet"><Coins size={14}/><span>Tu saldo</span><b>{coins.toLocaleString("es-CO")} PC</b></div>
            {equippedId && <button type="button" className="ps-nameplate-unequip" onClick={() => void unequip()} disabled={busy}>Retirar placa equipada</button>}
            {error && <p className="ps-nameplate-error" role="alert">{error}</p>}
            {notice && <p className="ps-nameplate-notice" role="status">{notice}</p>}
          </aside>
        </div>
        <footer className="ps-nameplate-footer"><span>Las miniaturas permanecen quietas para cuidar el rendimiento.</span><button type="button" onClick={onClose} disabled={busy}>Listo</button></footer>
      </section>
      <style>{`
        .ps-nameplate-overlay{position:fixed;z-index:1600;inset:0;display:grid;place-items:center;padding:18px;background:rgba(4,6,9,.78);backdrop-filter:blur(8px);animation:psnp-in .16s ease-out both}
        .ps-nameplate-modal{display:flex;flex-direction:column;width:min(1020px,calc(100vw - 28px));max-height:min(850px,calc(100dvh - 28px));min-height:420px;overflow:hidden;border:1px solid #363c47;border-radius:15px;background:#171a21;color:#edf0f5;box-shadow:0 26px 90px rgba(0,0,0,.55);font-family:Inter,"DM Sans",sans-serif}
        .ps-nameplate-header{display:flex;align-items:center;justify-content:space-between;gap:15px;padding:21px 24px 17px;border-bottom:1px solid #2e333d;background:linear-gradient(120deg,#202630,#171a21 64%)}
        .ps-nameplate-kicker{color:#8792a2;font-size:9px;font-weight:800;letter-spacing:.17em}.ps-nameplate-header h2{margin:7px 0 3px;color:#f5f7fa;font-size:22px;font-weight:850;letter-spacing:-.04em}.ps-nameplate-header p{margin:0;color:#929ba8;font-size:11px}
        .ps-nameplate-header-actions{display:flex;align-items:center;gap:8px}.ps-nameplate-add,.ps-nameplate-close{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:35px;padding:0 11px;border:1px solid #424a58;border-radius:8px;background:#282e39;color:#eff3f8;font-size:10px;font-weight:700;cursor:pointer}.ps-nameplate-add{border-color:#426a52;background:#20372c;color:#baf1c6}.ps-nameplate-close{width:35px;padding:0}
        .ps-nameplate-upload{margin:13px 19px 0;padding:12px 13px;border:1px solid #39414c;border-radius:9px;background:#20242c}.ps-nameplate-upload-title{display:flex;align-items:center;gap:8px;margin-bottom:10px;color:#e9edf3;font-size:11px}.ps-nameplate-upload-title svg{color:#9fd5ad}.ps-nameplate-upload-title span{margin-left:auto;color:#8b97a7;font-size:9px}
        .ps-nameplate-upload-grid{display:grid;grid-template-columns:minmax(130px,1.4fr) minmax(105px,.7fr) minmax(100px,.7fr) minmax(170px,1.2fr) auto;gap:8px;align-items:end}.ps-nameplate-field{display:grid;gap:5px;min-width:0}.ps-nameplate-field span{color:#98a2b0;font-size:9px;font-weight:700}.ps-nameplate-field input,.ps-nameplate-field select{width:100%;height:35px;min-width:0;padding:0 8px;border:1px solid #424a57;border-radius:7px;background:#151920;color:#f2f4f7;font-size:10px}
        .ps-nameplate-file{position:relative;display:flex;align-items:center;gap:7px;height:35px;min-width:0;padding:0 9px;border:1px dashed #566171;border-radius:7px;color:#d8dee8;font-size:9px;cursor:pointer;overflow:hidden}.ps-nameplate-file span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ps-nameplate-file input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.ps-nameplate-publish{display:flex;align-items:center;justify-content:center;gap:5px;height:35px;padding:0 10px;border:1px solid #438354;border-radius:7px;background:#27583a;color:#e3ffe8;font-size:9px;font-weight:750;cursor:pointer}.ps-nameplate-publish:disabled{opacity:.45;cursor:not-allowed}.ps-nameplate-upload>small{display:block;margin-top:8px;color:#7f8998;font-size:8px}
        .ps-nameplate-layout{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:14px;flex:1;min-height:0;padding:15px 19px}.ps-nameplate-gallery{display:flex;flex-direction:column;min-width:0;min-height:0}.ps-nameplate-gallery-title{display:flex;align-items:center;justify-content:space-between;margin:0 0 9px;color:#e7ebf1;font-size:11px}.ps-nameplate-gallery-title span{color:#8993a2;font-size:9px}
        .ps-nameplate-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:start;gap:10px;overflow-y:auto;min-height:0;padding:1px 4px 11px 1px;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#434b58 transparent}.ps-nameplate-card{position:relative;min-width:0;border:1px solid #343a45;border-radius:8px;background:#1d2129;overflow:hidden;transition:border-color .14s,background .14s}.ps-nameplate-card.selected{border-color:#83bd90;background:#222c27;box-shadow:0 0 0 1px rgba(131,189,144,.12)}.ps-nameplate-card-select{display:block;width:100%;padding:0;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer}
        .ps-nameplate-art{position:relative;display:grid;place-items:center;aspect-ratio:16/6;min-height:72px;overflow:hidden;background:radial-gradient(ellipse at 50% 100%,rgba(115,154,127,.22),transparent 60%),linear-gradient(120deg,#202936,#10141b)}.ps-nameplate-art video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.9;pointer-events:none}.ps-nameplate-art>strong{position:relative;z-index:2;color:#fff;font-size:16px;font-weight:850;letter-spacing:-.04em;text-shadow:0 2px 10px #000,0 0 5px #000;pointer-events:none}.ps-nameplate-art>i{position:absolute;z-index:3;top:5px;left:5px;display:inline-flex;align-items:center;gap:3px;padding:4px 5px;border:1px solid rgba(144,208,158,.5);border-radius:5px;background:rgba(15,44,28,.9);color:#c4f3cc;font-size:8px;font-style:normal;font-weight:750}
        .ps-nameplate-card-copy{display:grid;gap:3px;padding:8px 9px 9px}.ps-nameplate-card-copy b{overflow:hidden;color:#ecf0f5;font-size:10px;text-overflow:ellipsis;white-space:nowrap}.ps-nameplate-card-copy small{color:#8c97a6;font-size:8px}.ps-nameplate-delete{position:absolute;top:5px;right:5px;z-index:5;display:grid;width:24px;height:24px;place-items:center;border:1px solid rgba(255,255,255,.18);border-radius:6px;background:rgba(10,12,17,.86);color:#f5b6b6;cursor:pointer}
        .ps-nameplate-preview{display:flex;flex-direction:column;min-width:0;padding:12px;border:1px solid #353c48;border-radius:9px;background:linear-gradient(160deg,#202630,#171a20 62%)}.ps-nameplate-preview-label{display:flex;justify-content:space-between;gap:8px;color:#9ba5b4;font-size:8px;font-weight:800;letter-spacing:.1em}.ps-nameplate-preview-label small{color:#9ed6ab;font-size:8px}
        .ps-nameplate-stage{position:relative;display:grid;place-items:center;min-height:108px;margin:11px 0;overflow:hidden;border:1px solid #424b58;border-radius:8px;background:radial-gradient(ellipse at center,rgba(114,165,132,.2),transparent 68%),#11151b}.ps-nameplate-stage video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.95}.ps-nameplate-stage strong{position:relative;z-index:2;color:#fff;font-size:22px;font-weight:900;letter-spacing:-.04em;text-shadow:0 3px 12px #000,0 0 5px #000}
        .ps-nameplate-details b{color:#f2f4f7;font-size:13px}.ps-nameplate-details p{margin:5px 0;color:#a1aab7;font-size:9px;line-height:1.4}.ps-nameplate-details small{color:#7f8998;font-size:8px}.ps-nameplate-actions{display:grid;gap:6px;margin-top:11px}.ps-nameplate-actions button{display:flex;align-items:center;justify-content:center;gap:6px;min-height:34px;padding:0 8px;border:1px solid #454d5a;border-radius:7px;background:#282d36;color:#eef1f6;font-size:9px;font-weight:750;cursor:pointer}.ps-nameplate-actions .primary{border-color:#427c52;background:#285439;color:#e6ffeb}.ps-nameplate-actions button:disabled{opacity:.5;cursor:not-allowed}.ps-nameplate-shortage{display:flex;align-items:center;gap:4px;margin-top:6px;color:#f0c58f;font-size:8px}
        .ps-nameplate-wallet{display:flex;align-items:center;gap:6px;margin-top:auto;padding-top:12px;color:#9da7b5;font-size:9px}.ps-nameplate-wallet svg{color:#e9bc69}.ps-nameplate-wallet b{margin-left:auto;color:#f4d99d;font-size:10px}.ps-nameplate-unequip{margin-top:7px;min-height:30px;border:1px solid #4c3e41;border-radius:7px;background:#2d2427;color:#e6b8bd;font-size:9px;cursor:pointer}.ps-nameplate-error,.ps-nameplate-notice{margin:8px 0 0;padding:7px 8px;border-radius:6px;font-size:8px;line-height:1.4}.ps-nameplate-error{border:1px solid #694047;background:#331e23;color:#ffb9c1}.ps-nameplate-notice{border:1px solid #315a40;background:#1c3023;color:#b6e9c1}
        .ps-nameplate-empty{display:flex;flex-direction:column;flex:1;align-items:center;justify-content:center;gap:8px;min-height:170px;color:#8b95a4;font-size:10px}.ps-nameplate-empty strong{color:#dbe0e8}.ps-nameplate-empty span{font-size:9px}.ps-nameplate-preview-empty{display:grid;flex:1;place-items:center;align-content:center;gap:8px;color:#8792a1;font-size:9px;text-align:center}.ps-nameplate-footer{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 19px;border-top:1px solid #30353f;background:#14171d}.ps-nameplate-footer span{color:#7e8998;font-size:8px}.ps-nameplate-footer button{min-width:78px;min-height:31px;border:1px solid #454d5a;border-radius:7px;background:#292e37;color:#edf0f5;font-size:9px;font-weight:750;cursor:pointer}.ps-nameplate-spin{animation:psnp-spin .9s linear infinite}@keyframes psnp-spin{to{transform:rotate(360deg)}}@keyframes psnp-in{from{opacity:0}to{opacity:1}}
        @media(max-width:760px){.ps-nameplate-overlay{padding:6px}.ps-nameplate-modal{width:100%;max-height:calc(100dvh - 12px);min-height:0}.ps-nameplate-layout{grid-template-columns:1fr;overflow-y:auto}.ps-nameplate-preview{min-height:290px}.ps-nameplate-upload-grid{grid-template-columns:1fr 1fr}.ps-nameplate-field.wide,.ps-nameplate-file{grid-column:1/-1}.ps-nameplate-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(prefers-reduced-motion:reduce){.ps-nameplate-overlay,.ps-nameplate-spin{animation:none!important}}
      `}</style>
    </div>,
    document.body,
  );
}
