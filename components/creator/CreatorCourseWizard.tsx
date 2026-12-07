"use client";

import Link from "next/link";
import { useMemo, useState, type ChangeEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileVideo,
  ImagePlus,
  Info,
  LockKeyhole,
  Upload,
  Eye,
} from "lucide-react";

const STEPS = ["Archivo", "Detalles", "Capítulos", "Acceso", "Revisión"] as const;
const SUBJECTS = ["Matemáticas", "Lectura Crítica", "Ciencias Naturales", "Sociales y Ciudadanas", "Inglés"];
const PRICE_BANDS = ["Inicial", "Básica", "Intermedia", "Avanzada", "Especializada"];

type AccessType = "free" | "premium";

export default function CreatorCourseWizard() {
  const [step, setStep] = useState(0);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [courseName, setCourseName] = useState("");
  const [chapterName, setChapterName] = useState("");
  const [access, setAccess] = useState<AccessType>("free");
  const [priceBand, setPriceBand] = useState(PRICE_BANDS[1]);
  const [captionsIncluded, setCaptionsIncluded] = useState(false);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);

  const formattedSize = useMemo(() => {
    if (!videoFile) return "";
    const mb = videoFile.size / (1024 * 1024);
    return mb >= 1024 ? (mb / 1024).toFixed(2) + " GB" : mb.toFixed(1) + " MB";
  }, [videoFile]);

  function handleVideoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      event.target.value = "";
      return;
    }
    setVideoFile(file);
  }

  function handleThumbnailChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      event.target.value = "";
      return;
    }
    setThumbnailFile(file);
  }

  const canContinue = [
    Boolean(videoFile),
    Boolean(title.trim() && description.trim() && courseName.trim()),
    Boolean(chapterName.trim()),
    access === "free" || Boolean(priceBand),
    rightsConfirmed,
  ][step];

  function nextStep() {
    if (canContinue && step < STEPS.length - 1) setStep((current) => current + 1);
  }

  return (
    <main className="min-h-[calc(100dvh-76px)] bg-[#f7faf7] px-4 py-7 text-[#202a23] sm:px-7 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <Link href="/profesor" className="inline-flex items-center gap-2 text-sm font-semibold text-[#607365] hover:text-[#244e30]">
          <ArrowLeft className="h-4 w-4" /> Volver a Creator Studio
        </Link>

        <div className="mt-6">
          <p className="text-xs font-extrabold uppercase tracking-[.16em] text-[#63806a]">Creator Studio</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Crear un curso</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#69776c]">
            Sube una clase, organízala dentro de un curso y define cómo podrán acceder los estudiantes.
          </p>
        </div>

        <div className="mt-7 grid grid-cols-5 gap-2" aria-label="Pasos de publicación">
          {STEPS.map((label, index) => (
            <button
              key={label}
              type="button"
              onClick={() => index < step && setStep(index)}
              className="min-w-0 text-left"
              aria-current={index === step ? "step" : undefined}
            >
              <span className={`mb-2 block h-1.5 rounded-full ${index <= step ? "bg-[#25894b]" : "bg-[#dce5dc]"}`} />
              <span className={`hidden text-[11px] font-bold sm:block ${index === step ? "text-[#236a3a]" : "text-[#879187]"}`}>{label}</span>
              <span className={`text-[10px] font-bold sm:hidden ${index === step ? "text-[#236a3a]" : "text-[#879187]"}`}>{index + 1}/5</span>
            </button>
          ))}
        </div>

        <section className="mt-5 rounded-3xl border border-[#e0e8e0] bg-white p-5 shadow-sm sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#718073]">Paso {step + 1} de 5</p>
              <h2 className="mt-1 text-xl font-black">{STEPS[step]}</h2>
            </div>
            <span className="rounded-full bg-[#edf6ed] px-3 py-1 text-[11px] font-bold text-[#367149]">Borrador local</span>
          </div>

          {step === 0 && (
            <div className="mt-6 space-y-5">
              <label className="flex min-h-[210px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#cbdacb] bg-[#fbfdfb] px-5 py-8 text-center transition hover:border-[#78a984] hover:bg-[#f5faf5]">
                <span className="flex size-14 items-center justify-center rounded-2xl bg-[#e7f5e8] text-[#33804a]"><Upload className="h-7 w-7" /></span>
                <span className="mt-4 text-base font-extrabold">Selecciona el archivo de video</span>
                <span className="mt-1 text-xs text-[#79867b]">MP4, WebM o formato de video compatible con el navegador</span>
                <input type="file" accept="video/*" onChange={handleVideoChange} className="sr-only" />
              </label>
              {videoFile && (
                <div className="flex items-center gap-3 rounded-xl border border-[#dce8dc] bg-[#f7fbf7] p-3">
                  <FileVideo className="h-6 w-6 shrink-0 text-[#398150]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{videoFile.name}</p>
                    <p className="text-xs text-[#78867a]">{formattedSize} · Archivo seleccionado en este dispositivo</p>
                  </div>
                  <CheckCircle2 className="h-5 w-5 text-[#25894b]" />
                </div>
              )}
              <div className="rounded-xl bg-[#f3f7f3] p-4 text-xs leading-5 text-[#68766b]">
                <Info className="mr-1 inline h-4 w-4" />
                Igual que en los estudios de video, seleccionar el archivo y publicarlo son acciones distintas. Primero se prepara el curso; la transferencia real se conectará al servicio de almacenamiento de PeakScore.
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="creator-video-title" className="text-xs font-bold text-[#566459]">Título de la clase</label>
                <input id="creator-video-title" value={title} onChange={(event) => setTitle(event.target.value.slice(0, 100))} maxLength={100} placeholder="Ej. Cómo resolver funciones cuadráticas" className="mt-2 h-12 w-full rounded-xl border border-[#d8e1d8] bg-white px-4 text-sm outline-none focus:border-[#4d9561]" />
                <p className="mt-1 text-right text-[10px] text-[#8b958c]">{title.length}/100</p>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="creator-video-description" className="text-xs font-bold text-[#566459]">Descripción</label>
                <textarea id="creator-video-description" value={description} onChange={(event) => setDescription(event.target.value.slice(0, 5000))} maxLength={5000} rows={4} placeholder="Explica qué aprenderá el estudiante..." className="mt-2 w-full resize-y rounded-xl border border-[#d8e1d8] bg-white px-4 py-3 text-sm outline-none focus:border-[#4d9561]" />
              </div>
              <div>
                <label htmlFor="creator-subject" className="text-xs font-bold text-[#566459]">Materia</label>
                <select id="creator-subject" value={subject} onChange={(event) => setSubject(event.target.value)} className="mt-2 h-12 w-full rounded-xl border border-[#d8e1d8] bg-white px-3 text-sm outline-none focus:border-[#4d9561]">
                  {SUBJECTS.map((item) => <option key={item}>{item}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="creator-course-name" className="text-xs font-bold text-[#566459]">Nombre del curso</label>
                <input id="creator-course-name" value={courseName} onChange={(event) => setCourseName(event.target.value)} placeholder="Ej. Álgebra para Saber 11" className="mt-2 h-12 w-full rounded-xl border border-[#d8e1d8] bg-white px-4 text-sm outline-none focus:border-[#4d9561]" />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="creator-thumb" className="text-xs font-bold text-[#566459]">Miniatura del curso (opcional)</label>
                <label className="mt-2 flex min-h-20 cursor-pointer items-center gap-3 rounded-xl border border-[#d8e1d8] bg-[#fbfdfb] p-4 hover:bg-[#f3f8f3]">
                  <ImagePlus className="h-6 w-6 text-[#54815d]" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold">{thumbnailFile?.name ?? "Seleccionar miniatura"}</span>
                    <span className="block text-xs text-[#829084]">Imagen que identificará el curso en el Explorador</span>
                  </span>
                  <input id="creator-thumb" type="file" accept="image/*" onChange={handleThumbnailChange} className="sr-only" />
                </label>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="mt-6 space-y-5">
              <div>
                <label htmlFor="creator-chapter-name" className="text-xs font-bold text-[#566459]">Nombre del primer capítulo</label>
                <input id="creator-chapter-name" value={chapterName} onChange={(event) => setChapterName(event.target.value)} placeholder="Ej. Introducción y conceptos clave" className="mt-2 h-12 w-full rounded-xl border border-[#d8e1d8] bg-white px-4 text-sm outline-none focus:border-[#4d9561]" />
              </div>
              <div className="rounded-xl border border-[#e1e9e1] bg-[#f8fbf8] p-4">
                <h3 className="text-sm font-extrabold">Estructura inicial</h3>
                <p className="mt-1 text-xs leading-5 text-[#738075]">Tu curso podrá tener varios capítulos. Por ahora este asistente prepara el primer capítulo con el video seleccionado.</p>
                <div className="mt-4 flex items-center gap-3 rounded-lg bg-white p-3">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-[#e8f3e8] text-[#438152]"><FileVideo className="h-4 w-4" /></span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">{chapterName || "Nuevo capítulo"}</p>
                    <p className="truncate text-[11px] text-[#879187]">{videoFile?.name || "Sin archivo seleccionado"}</p>
                  </div>
                </div>
              </div>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#e1e9e1] p-4">
                <input type="checkbox" checked={captionsIncluded} onChange={(event) => setCaptionsIncluded(event.target.checked)} className="mt-0.5 size-4 accent-[#25894b]" />
                <span>
                  <span className="block text-sm font-bold">Tengo subtítulos o transcripción</span>
                  <span className="mt-1 block text-xs leading-5 text-[#7d897f]">Podrás adjuntarlos al conectar la publicación de contenido.</span>
                </span>
              </label>
            </div>
          )}

          {step === 3 && (
            <div className="mt-6 space-y-4">
              <button type="button" onClick={() => setAccess("free")} className={`w-full rounded-2xl border p-5 text-left transition ${access === "free" ? "border-[#4a9a60] bg-[#f0f8f0] ring-2 ring-[#4a9a60]/15" : "border-[#dfe7df] hover:bg-[#fafcfa]"}`}>
                <span className="flex items-center justify-between gap-3">
                  <span className="text-base font-extrabold">Gratis</span>
                  {access === "free" && <CheckCircle2 className="h-5 w-5 text-[#25894b]" />}
                </span>
                <span className="mt-1 block text-sm text-[#758176]">Cualquier estudiante podrá ver el curso sin comprarlo.</span>
              </button>
              <button type="button" onClick={() => setAccess("premium")} className={`w-full rounded-2xl border p-5 text-left transition ${access === "premium" ? "border-[#d38a3d] bg-[#fff7ec] ring-2 ring-[#d38a3d]/15" : "border-[#dfe7df] hover:bg-[#fafcfa]"}`}>
                <span className="flex items-center justify-between gap-3">
                  <span className="text-base font-extrabold">Premium</span>
                  {access === "premium" && <CheckCircle2 className="h-5 w-5 text-[#c27b2e]" />}
                </span>
                <span className="mt-1 block text-sm text-[#758176]">Solo estudiantes con compra o membresía compatible podrán acceder.</span>
              </button>
              {access === "premium" && (
                <div className="rounded-xl border border-[#efdfcb] bg-[#fffaf3] p-4">
                  <label htmlFor="creator-price-band" className="text-xs font-bold text-[#69543d]">Banda de precio</label>
                  <select id="creator-price-band" value={priceBand} onChange={(event) => setPriceBand(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-[#e3d2bd] bg-white px-3 text-sm">
                    {PRICE_BANDS.map((band) => <option key={band}>{band}</option>)}
                  </select>
                  <p className="mt-2 text-[11px] leading-5 text-[#8c7962]">Las bandas y sus importes definitivos serán configurados por PeakScore. La opción de membresía podrá incluir este curso si cumple sus condiciones.</p>
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="mt-6 space-y-5">
              <div className="rounded-2xl border border-[#e0e8e0] bg-[#fbfdfb] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#7a887d]">Vista previa de publicación</p>
                    <h3 className="mt-2 text-lg font-black">{title || "Tu título aparecerá aquí"}</h3>
                    <p className="mt-1 text-sm text-[#748076]">{subject} · {courseName || "Nombre del curso"}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${access === "free" ? "bg-[#e7f5e8] text-[#347047]" : "bg-[#fff0dc] text-[#956020]"}`}>{access === "free" ? "Gratis" : "Premium · " + priceBand}</span>
                </div>
                <p className="mt-4 text-sm leading-6 text-[#68756b]">{description || "La descripción del curso aparecerá aquí."}</p>
                <div className="mt-4 border-t border-[#e5ece5] pt-4 text-xs text-[#647166]">
                  <p className="font-bold">Capítulo 1 · {chapterName || "Pendiente"}</p>
                  <p className="mt-1">{videoFile?.name || "Sin archivo"}</p>
                  {captionsIncluded && <p className="mt-1">Subtítulos / transcripción: preparados</p>}
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#e0e8e0] p-4">
                <input type="checkbox" checked={rightsConfirmed} onChange={(event) => setRightsConfirmed(event.target.checked)} className="mt-0.5 size-4 accent-[#25894b]" />
                <span className="text-xs leading-5 text-[#68756b]">
                  Confirmo que tengo los derechos o permisos necesarios para publicar este material y que cuento con las autorizaciones correspondientes para las personas que aparecen en él.
                </span>
              </label>

              <Link href="/explorador/vista-previa" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#d8e4d8] bg-white px-4 text-xs font-bold text-[#3b7047] hover:bg-[#f3f8f3]">
                <Eye className="h-4 w-4" /> Ver reproductor como estudiante
              </Link>
              <div className="rounded-xl bg-[#fff7e9] p-4 text-xs leading-5 text-[#806447]">
                <LockKeyhole className="mr-1 inline h-4 w-4" />
                La selección del archivo y este flujo visual ya están preparados. La transferencia, el procesamiento, el guardado del borrador y la publicación real necesitan conectar el almacenamiento y las tablas del marketplace.
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#e7ece7] pt-5">
            <button type="button" onClick={() => setStep((current) => Math.max(0, current - 1))} disabled={step === 0} className="inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-bold text-[#627064] transition hover:bg-[#f3f7f3] disabled:cursor-not-allowed disabled:opacity-30">
              <ArrowLeft className="h-4 w-4" /> Anterior
            </button>
            {step < STEPS.length - 1 ? (
              <button type="button" onClick={nextStep} disabled={!canContinue} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#218f4b] px-5 text-sm font-extrabold text-white shadow-[0_3px_0_#176f39] transition hover:bg-[#197d40] disabled:cursor-not-allowed disabled:opacity-40">
                Continuar <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button type="button" disabled className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#218f4b] px-5 text-sm font-extrabold text-white opacity-50 shadow-[0_3px_0_#176f39] disabled:cursor-not-allowed">
                <Check className="h-4 w-4" /> Publicación pendiente de integración
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
