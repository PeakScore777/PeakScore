"use client";

import Link from "next/link";
import { useMemo, useState, type ChangeEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  FileText,
  FileVideo,
  ImagePlus,
  LockKeyhole,
  Upload,
} from "lucide-react";

const SUBJECTS = ["Matemáticas", "Lectura Crítica", "Ciencias Naturales", "Sociales y Ciudadanas", "Inglés"];
const PRICE_BANDS = ["Inicial", "Básica", "Intermedia", "Avanzada", "Especializada"];
const MATERIAL_TYPES = ["Guía de estudio", "Taller de ejercicios", "Simulacro ICFES", "Resumen", "Banco de preguntas", "Otro"];
const COURSE_STEPS = ["Archivo", "Detalles", "Capítulos", "Acceso", "Revisión"] as const;
const MATERIAL_STEPS = ["Archivo", "Detalles", "Material", "Acceso", "Revisión"] as const;

type ContentType = "course" | "material";
type AccessType = "free" | "premium";

const primaryButton =
  "group relative inline-flex min-h-12 items-center justify-center gap-2 overflow-hidden rounded-xl border border-[#1e8d49] bg-gradient-to-b from-[#2fb96b] to-[#198447] px-6 text-sm font-extrabold text-white shadow-[0_4px_0_#116b37,0_9px_22px_rgba(29,145,72,.20)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_6px_0_#116b37,0_14px_26px_rgba(29,145,72,.25)] active:translate-y-[2px] active:shadow-[0_1px_0_#116b37,0_3px_9px_rgba(29,145,72,.18)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#39a965]/25 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0";

const quietButton =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-[#dfe8df] bg-white px-5 text-sm font-bold text-[#526456] shadow-[0_2px_0_#e6ece6] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#c4d8c7] hover:bg-[#f6faf6] hover:shadow-[0_4px_12px_rgba(35,77,45,.08)] active:translate-y-[1px] active:shadow-none focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#39a965]/20";

export default function CreatorCourseWizard({
  initialType = "course",
}: {
  initialType?: ContentType;
}) {
  const [contentType, setContentType] = useState<ContentType>(initialType);
  const [step, setStep] = useState(0);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [materialFile, setMaterialFile] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [courseName, setCourseName] = useState("");
  const [chapterName, setChapterName] = useState("");
  const [materialType, setMaterialType] = useState(MATERIAL_TYPES[0]);
  const [materialFocus, setMaterialFocus] = useState("");
  const [access, setAccess] = useState<AccessType>("free");
  const [priceBand, setPriceBand] = useState(PRICE_BANDS[1]);
  const [captionsIncluded, setCaptionsIncluded] = useState(false);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);

  const steps = contentType === "course" ? COURSE_STEPS : MATERIAL_STEPS;
  const selectedFile = contentType === "course" ? videoFile : materialFile;
  const formattedSize = useMemo(() => {
    if (!selectedFile) return "";
    const mb = selectedFile.size / (1024 * 1024);
    return mb >= 1024 ? (mb / 1024).toFixed(2) + " GB" : mb.toFixed(1) + " MB";
  }, [selectedFile]);

  function changeContentType(nextType: ContentType) {
    setContentType(nextType);
    setFileError("");
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;

    if (contentType === "course" && !file.type.startsWith("video/")) {
      setFileError("Selecciona un archivo de video.");
      event.target.value = "";
      return;
    }

    if (contentType === "material" && !/\.(pdf|doc|docx|ppt|pptx|xls|xlsx)$/i.test(file.name)) {
      setFileError("Selecciona un documento válido para tu material ICFES.");
      event.target.value = "";
      return;
    }

    setFileError("");
    if (contentType === "course") setVideoFile(file);
    else setMaterialFile(file);
  }

  function handleThumbnailChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (file?.type.startsWith("image/")) setThumbnailFile(file);
  }

  const canContinue = [
    Boolean(selectedFile),
    Boolean(title.trim() && description.trim() && (contentType === "course" ? courseName.trim() : materialFocus.trim())),
    contentType === "course" ? Boolean(chapterName.trim()) : Boolean(materialType),
    access === "free" || Boolean(priceBand),
    rightsConfirmed,
  ][step];

  function nextStep() {
    if (canContinue && step < steps.length - 1) setStep((current) => current + 1);
  }

  return (
    <main className="min-h-[calc(100dvh-76px)] bg-[#f7faf7] px-4 py-7 text-[#202a23] sm:px-7 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <Link href="/profesor" className="inline-flex items-center gap-2 text-sm font-semibold text-[#607365] transition-colors hover:text-[#244e30]">
          <ArrowLeft className="h-4 w-4" /> Volver a Creator Studio
        </Link>

        <div className="mt-6">
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
            {contentType === "course" ? "Crear un curso" : "Publicar material ICFES"}
          </h1>
        </div>

        <div className="mt-7 grid grid-cols-5 gap-2" aria-label="Pasos de publicación">
          {steps.map((label, index) => (
            <button
              key={label}
              type="button"
              onClick={() => index < step && setStep(index)}
              className="min-w-0 text-left"
              aria-current={index === step ? "step" : undefined}
            >
              <span className={`mb-2 block h-1.5 rounded-full transition-colors duration-300 ${index <= step ? "bg-[#25894b]" : "bg-[#dce5dc]"}`} />
              <span className={`hidden text-[11px] font-bold sm:block ${index === step ? "text-[#236a3a]" : "text-[#879187]"}`}>{label}</span>
              <span className={`text-[10px] font-bold sm:hidden ${index === step ? "text-[#236a3a]" : "text-[#879187]"}`}>{index + 1}/5</span>
            </button>
          ))}
        </div>

        <section className="mt-5 rounded-3xl border border-[#e0e8e0] bg-white p-5 shadow-[0_12px_36px_rgba(33,65,39,.055)] sm:p-8">
          <div>
            <h2 className="text-xl font-black">{steps[step]}</h2>
          </div>

          {step === 0 && (
            <div className="mt-6 space-y-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => changeContentType("course")}
                  aria-pressed={contentType === "course"}
                  className={`rounded-2xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 ${contentType === "course" ? "border-[#4a9a60] bg-[#f0f8f0] shadow-[0_4px_14px_rgba(37,137,75,.10)] ring-2 ring-[#4a9a60]/10" : "border-[#e1e9e1] bg-white hover:bg-[#f8fbf8]"}`}
                >
                  <span className="flex items-center gap-3">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-[#e5f4e7] text-[#39804d]"><FileVideo className="h-5 w-5" /></span>
                    <span>
                      <span className="block text-sm font-extrabold">Curso en video</span>
                      <span className="mt-0.5 block text-xs text-[#78867a]">Clases organizadas por capítulos</span>
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => changeContentType("material")}
                  aria-pressed={contentType === "material"}
                  className={`rounded-2xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 ${contentType === "material" ? "border-[#4a9a60] bg-[#f0f8f0] shadow-[0_4px_14px_rgba(37,137,75,.10)] ring-2 ring-[#4a9a60]/10" : "border-[#e1e9e1] bg-white hover:bg-[#f8fbf8]"}`}
                >
                  <span className="flex items-center gap-3">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-[#e5f4e7] text-[#39804d]"><FileText className="h-5 w-5" /></span>
                    <span>
                      <span className="block text-sm font-extrabold">Material ICFES</span>
                      <span className="mt-0.5 block text-xs text-[#78867a]">Guías, talleres y simulacros</span>
                    </span>
                  </span>
                </button>
              </div>

              <label className="group flex min-h-[230px] cursor-pointer flex-col items-center justify-center rounded-[26px] border border-[#e5eee5] bg-[#f8fbf8] px-5 py-9 text-center shadow-[inset_0_1px_2px_rgba(35,75,44,.025)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#c8dfcc] hover:bg-[#f2f8f2] hover:shadow-[0_12px_26px_rgba(38,87,49,.07)]">
                <span className="flex size-14 items-center justify-center rounded-2xl bg-[#e5f4e7] text-[#33804a] transition-transform duration-200 group-hover:-translate-y-1 group-hover:scale-105">
                  <Upload className="h-7 w-7" />
                </span>
                <span className="mt-4 text-base font-extrabold">
                  {selectedFile ? "Cambiar archivo" : contentType === "course" ? "Selecciona tu video" : "Selecciona tu material"}
                </span>
                <span className="mt-1 text-xs text-[#79867b]">
                  {selectedFile ? selectedFile.name : "Haz clic para elegir un archivo de tu dispositivo"}
                </span>
                <input
                  type="file"
                  accept={contentType === "course" ? "video/*" : ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"}
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>

              {fileError && <p role="alert" className="text-xs font-semibold text-red-600">{fileError}</p>}

              {selectedFile && (
                <div className="flex items-center gap-3 rounded-xl border border-[#dce8dc] bg-[#f7fbf7] p-3">
                  {contentType === "course" ? <FileVideo className="h-6 w-6 shrink-0 text-[#398150]" /> : <FileText className="h-6 w-6 shrink-0 text-[#398150]" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{selectedFile.name}</p>
                    <p className="text-xs text-[#78867a]">{formattedSize} · Archivo seleccionado</p>
                  </div>
                  <CheckCircle2 className="h-5 w-5 text-[#25894b]" />
                </div>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="creator-content-title" className="text-xs font-bold text-[#566459]">{contentType === "course" ? "Título del curso" : "Título del material"}</label>
                <input id="creator-content-title" value={title} onChange={(event) => setTitle(event.target.value.slice(0, 100))} maxLength={100} placeholder={contentType === "course" ? "Ej. Álgebra para Saber 11" : "Ej. Guía de funciones y ecuaciones"} className="mt-2 h-12 w-full rounded-xl border border-[#d8e1d8] bg-white px-4 text-sm outline-none transition focus:border-[#4d9561] focus:ring-4 focus:ring-[#4d9561]/10" />
                <p className="mt-1 text-right text-[10px] text-[#8b958c]">{title.length}/100</p>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="creator-content-description" className="text-xs font-bold text-[#566459]">Descripción</label>
                <textarea id="creator-content-description" value={description} onChange={(event) => setDescription(event.target.value.slice(0, 5000))} maxLength={5000} rows={4} placeholder="Explica qué aprenderá el estudiante..." className="mt-2 w-full resize-y rounded-xl border border-[#d8e1d8] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#4d9561] focus:ring-4 focus:ring-[#4d9561]/10" />
              </div>
              <div>
                <label htmlFor="creator-subject" className="text-xs font-bold text-[#566459]">Materia</label>
                <select id="creator-subject" value={subject} onChange={(event) => setSubject(event.target.value)} className="mt-2 h-12 w-full rounded-xl border border-[#d8e1d8] bg-white px-3 text-sm outline-none focus:border-[#4d9561]">
                  {SUBJECTS.map((item) => <option key={item}>{item}</option>)}
                </select>
              </div>
              {contentType === "course" ? (
                <div>
                  <label htmlFor="creator-course-name" className="text-xs font-bold text-[#566459]">Nombre del curso</label>
                  <input id="creator-course-name" value={courseName} onChange={(event) => setCourseName(event.target.value)} placeholder="Ej. Preparación de Álgebra" className="mt-2 h-12 w-full rounded-xl border border-[#d8e1d8] bg-white px-4 text-sm outline-none focus:border-[#4d9561]" />
                </div>
              ) : (
                <div>
                  <label htmlFor="creator-material-type" className="text-xs font-bold text-[#566459]">Tipo de material</label>
                  <select id="creator-material-type" value={materialType} onChange={(event) => setMaterialType(event.target.value)} className="mt-2 h-12 w-full rounded-xl border border-[#d8e1d8] bg-white px-3 text-sm outline-none focus:border-[#4d9561]">
                    {MATERIAL_TYPES.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </div>
              )}
              <div className="sm:col-span-2">
                <label htmlFor="creator-thumb" className="text-xs font-bold text-[#566459]">Portada o miniatura (opcional)</label>
                <label className="mt-2 flex min-h-20 cursor-pointer items-center gap-3 rounded-xl border border-[#d8e1d8] bg-[#fbfdfb] p-4 transition hover:bg-[#f3f8f3]">
                  <ImagePlus className="h-6 w-6 text-[#54815d]" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold">{thumbnailFile?.name ?? "Seleccionar imagen de portada"}</span>
                    <span className="block text-xs text-[#829084]">Imagen que identificará tu publicación</span>
                  </span>
                  <input id="creator-thumb" type="file" accept="image/*" onChange={handleThumbnailChange} className="sr-only" />
                </label>
              </div>
            </div>
          )}

          {step === 2 && (
            contentType === "course" ? (
              <div className="mt-6 space-y-5">
                <div>
                  <label htmlFor="creator-chapter-name" className="text-xs font-bold text-[#566459]">Nombre del primer capítulo</label>
                  <input id="creator-chapter-name" value={chapterName} onChange={(event) => setChapterName(event.target.value)} placeholder="Ej. Introducción y conceptos clave" className="mt-2 h-12 w-full rounded-xl border border-[#d8e1d8] bg-white px-4 text-sm outline-none focus:border-[#4d9561]" />
                </div>
                <div className="rounded-2xl bg-[#f6faf6] p-5">
                  <h3 className="text-sm font-extrabold">Estructura del curso</h3>
                  <div className="mt-4 flex items-center gap-3 rounded-xl bg-white p-3">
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
                    <span className="mt-1 block text-xs leading-5 text-[#7d897f]">Podrás adjuntarlos como recurso del capítulo.</span>
                  </span>
                </label>
              </div>
            ) : (
              <div className="mt-6 space-y-5">
                <div>
                  <label htmlFor="creator-material-focus" className="text-xs font-bold text-[#566459]">Tema o competencia ICFES</label>
                  <input id="creator-material-focus" value={materialFocus} onChange={(event) => setMaterialFocus(event.target.value)} placeholder="Ej. Interpretación de gráficas y datos" className="mt-2 h-12 w-full rounded-xl border border-[#d8e1d8] bg-white px-4 text-sm outline-none focus:border-[#4d9561]" />
                </div>
                <div className="rounded-2xl bg-[#f6faf6] p-5">
                  <h3 className="text-sm font-extrabold">Ficha del material</h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#49644e]">{materialType}</span>
                    <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#49644e]">{subject}</span>
                  </div>
                  <p className="mt-3 text-xs text-[#758176]">{materialFile?.name || "Tu archivo aparecerá aquí"}</p>
                </div>
              </div>
            )
          )}

          {step === 3 && (
            <div className="mt-6 space-y-4">
              <button type="button" onClick={() => setAccess("free")} className={`w-full rounded-2xl border p-5 text-left transition-all duration-200 hover:-translate-y-0.5 ${access === "free" ? "border-[#4a9a60] bg-[#f0f8f0] shadow-[0_5px_16px_rgba(37,137,75,.08)] ring-2 ring-[#4a9a60]/10" : "border-[#dfe7df] hover:bg-[#fafcfa]"}`}>
                <span className="flex items-center justify-between gap-3">
                  <span className="text-base font-extrabold">Gratis</span>
                  {access === "free" && <CheckCircle2 className="h-5 w-5 text-[#25894b]" />}
                </span>
                <span className="mt-1 block text-sm text-[#758176]">Los estudiantes podrán acceder sin realizar una compra.</span>
              </button>
              <button type="button" onClick={() => setAccess("premium")} className={`w-full rounded-2xl border p-5 text-left transition-all duration-200 hover:-translate-y-0.5 ${access === "premium" ? "border-[#d38a3d] bg-[#fff7ec] shadow-[0_5px_16px_rgba(211,138,61,.10)] ring-2 ring-[#d38a3d]/10" : "border-[#dfe7df] hover:bg-[#fafcfa]"}`}>
                <span className="flex items-center justify-between gap-3">
                  <span className="text-base font-extrabold">Premium</span>
                  {access === "premium" && <CheckCircle2 className="h-5 w-5 text-[#c27b2e]" />}
                </span>
                <span className="mt-1 block text-sm text-[#758176]">Acceso mediante compra o membresía compatible.</span>
              </button>
              {access === "premium" && (
                <div className="rounded-xl border border-[#efdfcb] bg-[#fffaf3] p-4">
                  <label htmlFor="creator-price-band" className="text-xs font-bold text-[#69543d]">Banda de precio</label>
                  <select id="creator-price-band" value={priceBand} onChange={(event) => setPriceBand(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-[#e3d2bd] bg-white px-3 text-sm">
                    {PRICE_BANDS.map((band) => <option key={band}>{band}</option>)}
                  </select>
                  <p className="mt-2 text-[11px] leading-5 text-[#8c7962]">PeakScore definirá los importes de cada banda. Los cursos y materiales podrán incluirse en una membresía si cumplen sus condiciones.</p>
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
                    <p className="mt-1 text-sm text-[#748076]">{subject}{contentType === "course" ? " · " + (courseName || "Nombre del curso") : " · " + materialType}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${access === "free" ? "bg-[#e7f5e8] text-[#347047]" : "bg-[#fff0dc] text-[#956020]"}`}>{access === "free" ? "Gratis" : "Premium · " + priceBand}</span>
                </div>
                <p className="mt-4 text-sm leading-6 text-[#68756b]">{description}</p>
                <div className="mt-4 border-t border-[#e5ece5] pt-4 text-xs text-[#647166]">
                  <p className="font-bold">{contentType === "course" ? "Capítulo 1 · " + chapterName : "Tema ICFES · " + materialFocus}</p>
                  <p className="mt-1">{selectedFile?.name}</p>
                  {contentType === "course" && captionsIncluded && <p className="mt-1">Subtítulos / transcripción preparados</p>}
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#e0e8e0] p-4">
                <input type="checkbox" checked={rightsConfirmed} onChange={(event) => setRightsConfirmed(event.target.checked)} className="mt-0.5 size-4 accent-[#25894b]" />
                <span className="text-xs leading-5 text-[#68756b]">
                  Confirmo que tengo los derechos o permisos necesarios para publicar este contenido y los documentos o imágenes que contiene.
                </span>
              </label>

              <div className="rounded-xl bg-[#fff7e9] p-4 text-xs leading-5 text-[#806447]">
                <LockKeyhole className="mr-1 inline h-4 w-4" />
                La selección local está preparada. La carga segura, el procesamiento, el guardado y la publicación se habilitarán al conectar el almacenamiento y el catálogo de PeakScore.
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#e7ece7] pt-5">
            {step > 0 ? (
              <button type="button" onClick={() => setStep((current) => Math.max(0, current - 1))} className={quietButton}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Anterior
              </button>
            ) : <span />}
            {step < steps.length - 1 ? (
              <button type="button" onClick={nextStep} disabled={!canContinue} className={primaryButton}>
                <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-[-20deg] bg-white/20 transition-transform duration-700 group-hover:translate-x-[420%]" />
                <span className="relative z-10">Continuar</span>
                <ArrowRight className="relative z-10 h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            ) : (
              <button type="button" disabled className={primaryButton}>
                <Check className="h-4 w-4" /> Enviar a revisión
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
