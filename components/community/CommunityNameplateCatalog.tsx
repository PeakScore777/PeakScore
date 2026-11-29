"use client";

import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Film, LoaderCircle, LockKeyhole, Plus, Trash2, X } from "lucide-react";

type Plate = {
  id: string; name: string; description: string; category: string;
  assetPath: string | null; previewPath: string | null; priceCoins: number;
  rarity: "common" | "rare" | "epic" | "legendary";
  metadata: Record<string, unknown>; limited: boolean;
};
type CatalogPayload = {
  profile?: { coins?: number }; catalog?: Plate[];
  inventory?: { cosmeticId: string }[];
  equipped?: { slot: string; cosmeticId: string }[];
  error?: string;
};

function NameplateVideoPreview({ src, title }: { src: string; title: string }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [near, setNear] = useState(false);
  const [failed, setFailed] = useState(false);
  const isVideo = /\.(mp4|webm)(?:[?#].*)?$/i.test(src);

  useEffect(() => {
    if (!isVideo) return;
    const video = ref.current;
    if (!video) return;
    if (typeof IntersectionObserver === "undefined") { video.setAttribute("src", src); return; }
    const observer = new IntersectionObserver((entries) => setNear(entries.some((entry) => entry.isIntersecting)), { rootMargin: "120px 0px", threshold: 0.01 });
    observer.observe(video);
    return () => observer.disconnect();
  }, [isVideo, src]);

  if (!isVideo) {
    return <>
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        aria-label={"Miniatura de " + title}
        onError={() => setFailed(true)}
      />
      {failed && <span className="ps-community-nameplate-video-error" role="status">No se pudo cargar la miniatura</span>}
    </>;
  }

  return <>
    <video ref={ref} src={near ? src : undefined} muted playsInline preload={near ? "metadata" : "none"} disablePictureInPicture
      onLoadedMetadata={(event) => {
        const video = event.currentTarget;
        video.pause();
        if (Number.isFinite(video.duration) && video.duration > 0.08) {
          try { video.currentTime = 0.08; } catch { /* Wait for a seekable frame. */ }
        }
      }}
      onLoadedData={(event) => { setFailed(false); event.currentTarget.pause(); }}
      onError={() => setFailed(true)}
      aria-label={"Miniatura estática de " + title}/>
    {failed && <span className="ps-community-nameplate-video-error" role="status">No se pudo cargar la miniatura</span>}
  </>;
}

export default function CommunityNameplateCatalog({ displayName, accountName, onClose }: {
  displayName: string; accountName: string; onClose: () => void;
}) {
  const [plates, setPlates] = useState<Plate[]>([]);
  const [ownedIds, setOwnedIds] = useState<string[]>([]);
  const [equippedId, setEquippedId] = useState<string | null>(null);
  const [coins, setCoins] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadPrice, setUploadPrice] = useState("0");
  const [uploadRarity, setUploadRarity] = useState<Plate["rarity"]>("rare");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refresh = useCallback(async (preserveSelection = true) => {
    setLoading(true); setError("");
    try {
      const [catalogResponse, permissionsResponse] = await Promise.all([
        fetch("/api/profile/cosmetics", { credentials: "same-origin", cache: "no-store" }),
        fetch("/api/community/nameplate-collection", { credentials: "same-origin", cache: "no-store" }),
      ]);
      const catalog = await catalogResponse.json().catch(() => null) as CatalogPayload | null;
      const permissions = await permissionsResponse.json().catch(() => null) as { canManage?: boolean; error?: string } | null;
      if (!catalogResponse.ok) throw new Error(catalog?.error ?? "No se pudo cargar la colección de placas.");
      if (!permissionsResponse.ok) throw new Error(permissions?.error ?? "No se pudieron comprobar los permisos.");
      const nextPlates = (catalog?.catalog ?? []).filter((item) => item.category === "nameplate" && Boolean(item.assetPath));
      const nextOwned = (catalog?.inventory ?? []).map((item) => item.cosmeticId);
      const nextEquipped = (catalog?.equipped ?? []).find((item) => item.slot === "nameplate")?.cosmeticId ?? null;
      setPlates(nextPlates); setOwnedIds(nextOwned); setEquippedId(nextEquipped);
      setCoins(Number(catalog?.profile?.coins ?? 0)); setCanManage(permissions?.canManage === true);
      setSelectedId((current) => preserveSelection && current && nextPlates.some((item) => item.id === current)
        ? current : nextEquipped && nextPlates.some((item) => item.id === nextEquipped)
          ? nextEquipped : nextPlates[0]?.id ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo cargar la colección.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(false); }, [refresh]);

  async function sendAction(payload: { action: string; cosmeticId?: string; slot?: string }) {
    const response = await fetch("/api/profile/cosmetics", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => null) as { error?: string } | null;
    if (!response.ok) throw new Error(result?.error ?? "No se pudo actualizar la placa.");
  }

  async function equipPlate(plate: Plate) {
    if (busy || applyingId || equippedId === plate.id) return;
    setApplyingId(plate.id); setBusy(true); setError(""); setNotice("");
    try {
      if (!ownedIds.includes(plate.id)) {
        if (plate.priceCoins > coins) {
          setSelectedId(plate.id);
          setNotice("Te faltan " + (plate.priceCoins - coins).toLocaleString("es-CO") + " PeakCoins para desbloquearla.");
          return;
        }
        await sendAction({ action: "purchase", cosmeticId: plate.id });
      }
      await sendAction({ action: "equip", cosmeticId: plate.id, slot: "nameplate" });
      setEquippedId(plate.id);
      setOwnedIds((current) => current.includes(plate.id) ? current : [...current, plate.id]);
      await refresh();
      setNotice("Placa equipada en tu perfil.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo equipar la placa.");
    } finally { setApplyingId(null); setBusy(false); }
  }

  async function publishPlate() {
    if (!uploadFile || uploadTitle.trim().length < 2 || busy) {
      setError("Escribe un nombre y selecciona un vídeo MP4 o WebM.");
      return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      const form = new FormData();
      form.set("title", uploadTitle.trim()); form.set("priceCoins", uploadPrice);
      form.set("rarity", uploadRarity); form.set("file", uploadFile);
      const response = await fetch("/api/community/nameplate-collection", {
        method: "POST", credentials: "same-origin", body: form,
      });
      const result = await response.json().catch(() => null) as { cosmetic?: Plate; error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? "No se pudo publicar la placa.");
      const createdId = result?.cosmetic?.id ?? null;
      setUploadTitle(""); setUploadPrice("0"); setUploadRarity("rare");
      setUploadFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setUploadOpen(false);
      await refresh(false);
      if (createdId) setSelectedId(createdId);
      setNotice("Placa publicada en la colección.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo publicar la placa.");
    } finally { setBusy(false); }
  }

  async function removeCatalogPlate(plate: Plate) {
    if (busy || !canManage) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/community/nameplate-collection", {
        method: "DELETE", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: plate.id }),
      });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? "No se pudo retirar la placa.");
      await refresh(false);
      setNotice("Placa retirada de la colección.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo retirar la placa.");
    } finally { setBusy(false); }
  }

  async function deleteEquippedPlate() {
    if (!equippedId || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await sendAction({ action: "unequip", slot: "nameplate" });
      setEquippedId(null);
      setNotice("Placa eliminada de tu perfil.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo eliminar la placa.");
    } finally { setBusy(false); }
  }

  const closeCatalog = () => { if (!busy) onClose(); };
  const rarityLabel = (rarity: Plate["rarity"]) => rarity === "legendary"
    ? "Legendaria" : rarity === "epic" ? "Épica" : rarity === "rare" ? "Rara" : "Común";

  return createPortal(
    <div className="ps-community-avatar-picker-overlay ps-community-poster-collection-overlay ps-community-nameplate-collection-overlay"
      onPointerDown={(event) => { if (event.target === event.currentTarget && !busy) closeCatalog(); }}>
      <section className="ps-community-avatar-picker-modal ps-community-poster-collection-modal ps-community-nameplate-collection-modal"
        role="dialog" aria-modal="true" aria-labelledby="ps-community-nameplate-collection-title">
        <header className="ps-community-poster-collection-header">
          <div><h2 id="ps-community-nameplate-collection-title">Elegir placa de identificación</h2></div>
          <div className="ps-community-poster-header-actions">
            {canManage && <button type="button" className="ps-community-poster-add-trigger"
              onClick={() => setUploadOpen((current) => !current)} aria-expanded={uploadOpen}>
              <Plus size={16}/>{uploadOpen ? "Cerrar carga" : "Subir placa"}
            </button>}
            <button type="button" disabled={busy} onClick={closeCatalog} aria-label="Cerrar colección"><X size={20}/></button>
          </div>
        </header>

        {canManage && uploadOpen && (
          <div className="ps-community-poster-admin-panel ps-community-nameplate-admin-panel">
            <div className="ps-community-poster-admin-fields">
              <input type="text" value={uploadTitle} maxLength={36}
                onChange={(event) => setUploadTitle(event.target.value)}
                placeholder="Nombre de la placa" aria-label="Nombre de la placa" disabled={busy}/>
              <input type="number" min="0" max="50000" step="25" value={uploadPrice}
                onChange={(event) => setUploadPrice(event.target.value)}
                placeholder="PeakCoins" aria-label="Precio en PeakCoins" disabled={busy}/>
              <select value={uploadRarity} onChange={(event) => setUploadRarity(event.target.value as Plate["rarity"])}
                disabled={busy} aria-label="Rareza">
                <option value="common">Común</option><option value="rare">Rara</option>
                <option value="epic">Épica</option><option value="legendary">Legendaria</option>
              </select>
              <input ref={fileInputRef} type="file" accept="video/mp4,video/webm,.mp4,.webm" hidden
                onChange={(event) => setUploadFile(event.target.files?.[0] ?? null)}/>
              <button type="button" className="ps-community-poster-file-button"
                onClick={() => fileInputRef.current?.click()} disabled={busy}>
                <Film size={16}/>{uploadFile?.name ?? "Elegir vídeo"}
              </button>
              <button type="button" className="ps-community-poster-publish-button"
                onClick={() => void publishPlate()} disabled={busy || !uploadFile || uploadTitle.trim().length < 2}>
                {busy ? <LoaderCircle size={15} className="animate-spin"/> : <Plus size={16}/>}Publicar
              </button>
            </div>
            <small className="ps-community-poster-admin-hint">MP4 o WebM · máximo 8 MB · precio en PeakCoins</small>
          </div>
        )}

        {error && <p className="ps-community-poster-error ps-community-nameplate-feedback" role="alert">{error}</p>}
        {notice && <p className="ps-community-nameplate-notice" role="status">{notice}</p>}

        {loading ? (
          <div className="ps-community-poster-collection-empty" role="status">
            <LoaderCircle size={24} className="animate-spin"/><strong>Cargando placas…</strong>
          </div>
        ) : plates.length ? (
          <div className="ps-community-poster-grid ps-community-nameplate-grid">
            {plates.map((plate) => {
              const owned = ownedIds.includes(plate.id);
              const equipped = equippedId === plate.id;
              const selected = selectedId === plate.id;
              const locked = !owned && !equipped;
              return (
                <article key={plate.id} className="ps-community-poster-card ps-community-nameplate-card">
                  <button type="button"
                    className={"ps-community-poster-tile ps-community-nameplate-tile" + (selected ? " is-selected" : "")}
                    onClick={() => {
                      setSelectedId(plate.id); setError(""); setNotice("");
                      if (owned || plate.priceCoins === 0) void equipPlate(plate);
                    }}
                    disabled={busy || Boolean(applyingId)}
                    aria-label={(equipped ? "Placa equipada " : owned ? "Equipar placa " : "Seleccionar placa ") + plate.name + " para " + displayName + (accountName ? ", cuenta @" + accountName : "")}
                    aria-pressed={selected}>
                    <NameplateVideoPreview src={plate.previewPath ?? plate.assetPath ?? ""} title={plate.name}/>
                    <span className="ps-community-nameplate-tile-name">{plate.name}</span>
                    {equipped && <span className="ps-community-nameplate-equipped"><Check size={13}/>Equipada</span>}
                    {applyingId === plate.id && <span className="ps-community-poster-applying">
                      <LoaderCircle size={17} className="animate-spin"/>Aplicando…
                    </span>}
                  </button>
                  {locked && selected && (
                    <button type="button" className="ps-community-nameplate-unlock"
                      onClick={() => void equipPlate(plate)} disabled={busy || plate.priceCoins > coins}>
                      {plate.priceCoins > coins
                        ? "Faltan " + (plate.priceCoins - coins).toLocaleString("es-CO") + " PC"
                        : <><LockKeyhole size={13}/>Desbloquear · {plate.priceCoins.toLocaleString("es-CO")} PC</>}
                    </button>
                  )}
                  {canManage && !owned && !equipped && (
                    <button type="button" className="ps-community-poster-remove ps-community-nameplate-remove"
                      onClick={() => void removeCatalogPlate(plate)} disabled={busy || Boolean(applyingId)}
                      aria-label={"Retirar " + plate.name + " de la colección"} title="Retirar placa de la colección">
                      <Trash2 size={15}/>
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="ps-community-poster-collection-empty" role="status">
            <Film size={30}/><strong>La colección está vacía</strong>
            <p>{canManage ? "Pulsa «Subir placa» para publicar la primera animación." : "Todavía no hay placas publicadas. Vuelve cuando el administrador agregue diseños."}</p>
          </div>
        )}

        <footer className="ps-community-nameplate-footer">
          <button type="button" className="ps-community-nameplate-delete"
            onClick={() => void deleteEquippedPlate()} disabled={!equippedId || busy}
            aria-label="Eliminar la placa equipada de tu perfil">
            {busy && equippedId ? <LoaderCircle size={15} className="animate-spin"/> : <Trash2 size={14}/>}
            Delete
          </button>
          <button type="button" className="ps-community-poster-back" disabled={busy} onClick={closeCatalog}>Volver</button>
        </footer>
      </section>

      <style>{`
        .ps-community-nameplate-collection-modal{
          width:min(600px,calc(100vw - 32px))!important;max-width:600px!important;
          max-height:min(90vh,900px)!important;min-height:0!important;
        }
        .ps-community-nameplate-collection-modal>.ps-community-nameplate-grid{
          flex:1 1 auto!important;min-height:0!important;max-height:none!important;
          grid-template-columns:repeat(2,minmax(0,1fr))!important;align-content:start!important;
          gap:12px!important;margin:0!important;padding:0 15px 16px!important;
          overflow-y:auto!important;overscroll-behavior:contain!important;
          scrollbar-width:thin!important;scrollbar-color:#454a56 transparent!important;
        }
        .ps-community-nameplate-tile{aspect-ratio:16/9!important;}
        .ps-community-nameplate-tile video,
        .ps-community-nameplate-tile img{
          position:absolute!important;z-index:1!important;inset:0!important;display:block!important;
          width:100%!important;height:100%!important;object-fit:cover!important;
          object-position:center!important;background:#090a0d!important;opacity:1!important;
          pointer-events:none!important;
        }
        .ps-community-nameplate-video-error{
          position:absolute!important;z-index:2!important;inset:0!important;display:grid!important;
          place-items:center!important;background:rgb(15 18 24 / 92%)!important;
          color:#f0c2c2!important;font-size:11px!important;
        }
        .ps-community-nameplate-tile-name{
          position:absolute!important;z-index:2!important;right:0!important;bottom:0!important;left:0!important;
          padding:18px 9px 7px!important;background:linear-gradient(180deg,transparent,rgba(0,0,0,.76))!important;
          color:#f3f4f6!important;font-size:10px!important;font-weight:750!important;text-align:left!important;
          opacity:0!important;transition:opacity .14s ease!important;
        }
        .ps-community-nameplate-tile:hover .ps-community-nameplate-tile-name,
        .ps-community-nameplate-tile:focus-visible .ps-community-nameplate-tile-name,
        .ps-community-nameplate-tile.is-selected .ps-community-nameplate-tile-name{opacity:1!important;}
        .ps-community-nameplate-tile.is-selected{outline:2px solid #8e9cff!important;outline-offset:1px!important;}
        .ps-community-nameplate-equipped{
          position:absolute!important;z-index:3!important;top:7px!important;left:7px!important;
          display:inline-flex!important;align-items:center!important;gap:5px!important;
          padding:5px 7px!important;border:1px solid rgba(144,208,158,.5)!important;
          border-radius:6px!important;background:rgba(15,44,28,.9)!important;color:#c4f3cc!important;
          font-size:9px!important;font-weight:750!important;
        }
        .ps-community-nameplate-unlock{
          position:absolute!important;z-index:4!important;right:8px!important;bottom:8px!important;
          display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:5px!important;
          min-height:29px!important;padding:0 9px!important;border:1px solid #4d885e!important;
          border-radius:7px!important;background:rgba(25,67,41,.96)!important;color:#e5ffea!important;
          font-size:9px!important;font-weight:750!important;cursor:pointer!important;
          box-shadow:0 3px 12px rgba(0,0,0,.28)!important;
        }
        .ps-community-nameplate-unlock:disabled{opacity:.55!important;cursor:not-allowed!important;}
        .ps-community-nameplate-card{overflow:visible!important;}
        .ps-community-nameplate-remove{opacity:0!important;}
        .ps-community-nameplate-card:hover .ps-community-nameplate-remove,
        .ps-community-nameplate-remove:focus-visible{opacity:1!important;}
        .ps-community-nameplate-admin-panel .ps-community-poster-admin-fields{
          grid-template-columns:minmax(0,1fr) 90px 110px minmax(0,auto) auto!important;
        }
        .ps-community-nameplate-admin-panel select{
          min-width:0!important;height:36px!important;padding:0 8px!important;
          border:1px solid #3d4656!important;border-radius:7px!important;
          background:#202630!important;color:#e6eaf1!important;font-size:10px!important;
        }
        .ps-community-nameplate-feedback,.ps-community-nameplate-notice{
          flex:0 0 auto!important;margin:0 20px 10px!important;padding:8px 10px!important;
          border-radius:7px!important;font-size:10px!important;
        }
        .ps-community-nameplate-notice{
          border:1px solid #315a40!important;background:rgb(28 48 35 / 82%)!important;color:#b6e9c1!important;
        }
        .ps-community-nameplate-footer{
          display:flex!important;flex:0 0 auto!important;align-items:center!important;
          justify-content:space-between!important;gap:10px!important;min-height:52px!important;
          padding:10px 20px!important;border-top:1px solid #30333b!important;background:#15161b!important;
        }
        .ps-community-nameplate-footer>.ps-community-nameplate-delete,
        .ps-community-nameplate-footer>.ps-community-poster-back{
          display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:7px!important;
          min-width:84px!important;min-height:34px!important;padding:0 13px!important;
          border:1px solid #454954!important;border-radius:8px!important;background:#2b2d31!important;
          color:#e4e6eb!important;font-size:11px!important;font-weight:700!important;cursor:pointer!important;
        }
        .ps-community-nameplate-footer>.ps-community-nameplate-delete{
          border-color:rgb(237 119 125 / 34%)!important;background:rgb(127 29 29 / 18%)!important;color:#ffb5ba!important;
        }
        .ps-community-nameplate-footer>.ps-community-nameplate-delete:disabled,
        .ps-community-nameplate-footer>.ps-community-poster-back:disabled{opacity:.4!important;cursor:not-allowed!important;}
        .ps-community-nameplate-footer>.ps-community-poster-back:hover:not(:disabled){
          border-color:#687cf2!important;background:#343844!important;
        }
        @media(max-width:520px){
          .ps-community-nameplate-collection-modal>.ps-community-nameplate-grid{padding:0 10px 13px!important;gap:9px!important;}
          .ps-community-nameplate-admin-panel .ps-community-poster-admin-fields{grid-template-columns:1fr 1fr!important;}
          .ps-community-nameplate-admin-panel input[type=text]{grid-column:1/-1!important;}
          .ps-community-nameplate-tile-name,.ps-community-nameplate-remove{opacity:1!important;}
        }
      `}</style>
    </div>,
    document.body,
  );
}
