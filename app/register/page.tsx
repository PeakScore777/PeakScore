"use client";

import Image from "next/image";
import Link from "next/link";
import TypewriterLoader from "@/components/TypewriterLoader";
import SignupExampleReviews from "@/components/SignupExampleReviews";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowRight,
  BookOpen,
  Brain,
  CalendarDays,
  Check,
  ChevronLeft,
  Clock3,
  GraduationCap,
  Heart,
  Camera,
  MapPin,
  MessageCircle,
  School,
  Search,
  Sparkles,
  Target,
  Trophy,
  Users,
  PlayCircle,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

type Persona = "student" | "parent" | "professor" | "other";
type SignupOnboarding = {
  persona: Persona | "";
  referralSource: string;
  displayName: string;
  currentNeed: string;
  examDate: string;
  examDateType: string;
  dailyMinutes: number;
  targetScore: number;
  concern: string;
  learningGoal: string;
  goalDetail: string;
  educationLevel: string;
  schoolGrade: "sexto" | "septimo" | "octavo" | "noveno" | "decimo" | "undecimo" | "graduado" | "otro";
  icfesExperience:
    | "principiante"
    | "simulacros"
    | "presentado_una_vez"
    | "presentado_varias_veces";
  mathConfidence: "baja" | "media" | "alta" | "no_seguro";
  areaFocus: string;
  careerOrArea: string;
};
type StepId =
  | "persona"
  | "referral"
  | "name"
  | "need"
  | "examDate"
  | "dailyTime"
  | "timeTip"
  | "targetScore"
  | "targetPreview"
  | "concern"
  | "goal"
  | "educationLevel"
  | "grade"
  | "experience"
  | "mathConfidence"
  | "areaFocus"
  | "career"
  | "building"
  | "summary";

const STORAGE_KEY = "peakscore_signup_onboarding_v2";
const STEP_KEY = "peakscore_signup_step_v3";
const LEGACY_STEP_KEY = "peakscore_signup_step_v2";

const EMPTY_ONBOARDING: SignupOnboarding = {
  persona: "",
  referralSource: "",
  displayName: "",
  currentNeed: "",
  examDate: "",
  examDateType: "",
  dailyMinutes: 30,
  targetScore: 350,
  concern: "",
  learningGoal: "",
  goalDetail: "",
  educationLevel: "",
  schoolGrade: "undecimo",
  icfesExperience: "principiante",
  mathConfidence: "no_seguro",
  areaFocus: "",
  careerOrArea: "",
};

function normalizeDailyMinutes(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return 30;
  return Math.min(600, Math.max(5, Math.trunc(parsed)));
}

function getStepOrder(persona: Persona | "", educationLevel = ""): StepId[] {
  const common: StepId[] = ["persona", "referral", "name", "need"];
  const gradeStep: StepId[] =
    educationLevel === "secondary" || educationLevel === "middle" ? ["grade"] : [];

  if (persona === "professor") {
    return [...common, "timeTip", "concern", "goal", "educationLevel", "career", "building", "summary"];
  }
  if (persona === "parent") {
    return [...common, "dailyTime", "timeTip", "concern", "goal", "educationLevel", ...gradeStep, "areaFocus", "career", "building", "summary"];
  }
  if (persona === "other") {
    return [...common, "goal", "building", "summary"];
  }
  return [
    ...common, "examDate", "targetScore", "dailyTime", "timeTip", "concern", "goal",
    "targetPreview", "educationLevel", ...gradeStep, "experience", "mathConfidence",
    "areaFocus", "career", "building", "summary",
  ];
}

function getLegacyStepOrder(persona: Persona | ""): StepId[] {
  const common: StepId[] = ["persona", "referral", "name", "need"];
  if (persona === "professor") {
    return [...common, "timeTip", "concern", "goal", "educationLevel", "career", "building", "summary"];
  }
  if (persona === "parent") {
    return [...common, "dailyTime", "timeTip", "concern", "goal", "educationLevel", "grade", "areaFocus", "career", "building", "summary"];
  }
  if (persona === "other") {
    return [...common, "goal", "building", "summary"];
  }
  return [
    ...common, "examDate", "targetScore", "dailyTime", "timeTip", "concern", "goal",
    "targetPreview", "educationLevel", "grade", "experience", "mathConfidence",
    "areaFocus", "career", "building", "summary",
  ];
}

const ACCENTS: Record<StepId, string> = {
  persona: "#f0521c",
  referral: "#d72d91",
  name: "#6736db",
  need: "#3155d9",
  examDate: "#159bc6",
  dailyTime: "#f0521c",
  timeTip: "#159d70",
  targetScore: "#159d70",
  targetPreview: "#247fc8",
  concern: "#7138dc",
  goal: "#247fc8",
  educationLevel: "#169f79",
  grade: "#bb7b38",
  experience: "#247fc8",
  mathConfidence: "#d72d91",
  areaFocus: "#247fc8",
  career: "#d72d91",
  building: "#6736db",
  summary: "#159d70",
};

const PERSONAS: Array<{
  id: Persona;
  title: string;
  description: string;
  image: string;
}> = [
  {
    id: "student",
    title: "Un estudiante",
    description: "Me preparo para el Saber 11",
    image: "/images/onbording/roles/estudiante-global.webp",
  },
  {
    id: "parent",
    title: "Un padre",
    description: "Acompaño a mi hijo en sus estudios",
    image: "/images/onbording/roles/padre-corazon.webp",
  },
  {
    id: "professor",
    title: "Un profesor",
    description: "Enseño y preparo estudiantes",
    image: "/images/onbording/roles/profesor-tablero.webp",
  },
  {
    id: "other",
    title: "Algo más",
    description: "Quiero conocer PeakScore",
    image: "/images/onbording/roles/otro-descubrir.webp",
  },
];

const REFERRAL_OPTIONS: Array<{ label: string; value: string; image: string; large?: boolean }> = [
  { label: "Amigos o familiares", value: "friends", image: "/images/onbording/roles/padre-corazon.webp" },
  { label: "Profesor o colegio", value: "school", image: "/images/onbording/roles/profesor-o-colegio.webp", large: true },
  { label: "Instagram", value: "instagram", image: "/images/onbording/roles/instagram.webp" },
  { label: "Google u otro buscador", value: "search", image: "/images/onbording/roles/google-otro-buscador.webp" },
  { label: "TikTok", value: "tiktok", image: "/images/onbording/roles/tiktok.webp" },
  { label: "Facebook", value: "facebook", image: "/images/onbording/roles/facebook.webp" },
  { label: "ChatGPT u otra IA", value: "ai", image: "/images/onbording/roles/chatgpt-otra-ia.webp" },
  { label: "YouTube", value: "youtube", image: "/images/onbording/roles/youtube.webp" },
  { label: "En otro lugar", value: "other", image: "/images/onbording/roles/otro-lugar.webp", large: true },
];

const STUDENT_NEEDS = [
  ["icfes_soon", "Tengo el ICFES/Saber 11 pronto"],
  ["improve_score", "Quiero subir mi puntaje"],
  ["weak_areas", "Necesito reforzar algunas áreas"],
  ["start_preparing", "Quiero empezar desde cero"],
] as const;

const PARENT_NEEDS = [
  ["icfes_soon", "Ayudarle a prepararse para Saber 11"],
  ["improve_score", "Conocer y mejorar su puntaje"],
  ["weak_areas", "Reforzar las materias que más le cuestan"],
  ["study_plan", "Crear una rutina de estudio"],
] as const;

const PROFESSOR_NEEDS = [
  ["prepare_students", "Organizar la preparación para Saber 11"],
  ["identify_gaps", "Identificar qué necesita cada estudiante"],
  ["practice_tests", "Crear actividades y simulacros"],
  ["track_progress", "Medir el progreso de mis grupos"],
] as const;

const CONCERNS = [
  ["exam_stress", "Los simulacros o exámenes me ponen nervioso."],
  ["question_style", "Me cuesta entender las preguntas tipo ICFES."],
  ["start", "No sé por dónde empezar a estudiar."],
  ["weak_subjects", "Tengo vacíos en una o varias áreas."],
  ["time", "Siento que no me alcanza el tiempo."],
  ["consistency", "Me cuesta mantener un hábito de estudio."],
] as const;

const PARENT_CONCERNS = [
  ["exam_stress", "Los simulacros o el ICFES le generan estrés."],
  ["pace", "El ritmo de preparación va demasiado rápido o demasiado lento."],
  ["study_time", "Dedica mucho tiempo a estudiar y no sabe qué priorizar."],
  ["start", "No sabe por dónde empezar a prepararse."],
  ["topics", "Siente que tiene demasiados temas por aprender."],
  ["score", "Necesita mejorar sus resultados de Saber 11."],
] as const;

const PROFESSOR_CONCERNS = [
  ["exam_stress", "A mis estudiantes les estresan los simulacros."],
  ["pace", "No todos avanzan al mismo ritmo."],
  ["study_time", "Dedican demasiado tiempo sin identificar prioridades."],
  ["start", "No saben por dónde empezar a reforzar."],
  ["topics", "Tienen demasiados temas por aprender."],
  ["score", "Necesitan mejorar sus resultados de Saber 11."],
] as const;

const GOALS = [
  ["improve_score", "Subir mi puntaje global de Saber 11"],
  ["university", "Alcanzar el puntaje para la universidad que quiero"],
  ["master_areas", "Dominar las áreas que más me cuestan"],
  ["practice", "Entrenar con simulacros y preguntas tipo ICFES"],
  ["routine", "Crear un hábito de estudio constante"],
] as const;

const CAREERS = [
  "Medicina",
  "Enfermería",
  "Derecho",
  "Informática",
  "Ingeniería",
  "Negocios",
  "Economía",
  "Contabilidad",
  "Psicología",
  "Biología",
  "Química",
  "Farmacia",
  "Educación",
  "Arquitectura",
  "Aún no lo decido",
];
const ICFES_AREAS = [
  "Matemáticas",
  "Lectura Crítica",
  "Ciencias Naturales",
  "Sociales y Ciudadanas",
  "Inglés",
  "Todas las áreas",
];
const PARENT_GOALS = [
  ["child_score", "Mejorar su puntaje en Saber 11"],
  ["child_areas", "Dominar las áreas que necesita reforzar"],
  ["child_confidence", "Presentar el examen con más confianza"],
  ["child_routine", "Desarrollar constancia y autonomía al estudiar"],
] as const;
const PROFESSOR_GOALS = [
  ["class_simulations", "Crear simulacros tipo ICFES para mis grupos"],
  ["class_routes", "Diseñar rutas de estudio por áreas"],
  ["class_gaps", "Identificar vacíos por competencia"],
  ["class_progress", "Hacer seguimiento al progreso de mis estudiantes"],
] as const;

function ChoiceCard({
  label,
  description,
  Icon,
  accent,
  onClick,
  selected = false,
  compact = false,
}: {
  label: string;
  description?: string;
  Icon?: LucideIcon;
  accent: string;
  onClick: () => void;
  selected?: boolean;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={[
        "group flex w-full items-center gap-3 rounded-[14px] border bg-[#1b1b1d] text-left transition",
        "hover:border-white/25 hover:bg-[#222225] active:scale-[.99]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70",
        selected ? "border-white/60 bg-[#242427]" : "border-white/[0.12]",
        compact ? "min-h-[72px] px-3 py-3" : "min-h-[58px] px-4 py-3",
      ].join(" ")}
      style={selected ? { boxShadow: "inset 3px 0 0 " + accent } : undefined}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-bold leading-5 text-white sm:text-[14px]">
          {label}
        </span>
        {description && (
          <span className="mt-0.5 block text-[11px] leading-4 text-zinc-400 sm:text-[12px]">
            {description}
          </span>
        )}
      </span>
      {selected && <Check size={17} className="shrink-0 text-white" />}
    </button>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const [answers, setAnswers] = useState<SignupOnboarding>(EMPTY_ONBOARDING);
  const [stepIndex, setStepIndex] = useState(0);
  const [customDate, setCustomDate] = useState("");
  const [customMinutes, setCustomMinutes] = useState("60");
  const [animatedDailyMinutes, setAnimatedDailyMinutes] = useState(30);
  const [timeTipProgress, setTimeTipProgress] = useState(0);
  const [customScore, setCustomScore] = useState("400");
  const [customCareer, setCustomCareer] = useState("");
  const [buildProgress, setBuildProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const activeSteps = useMemo(() => getStepOrder(answers.persona, answers.educationLevel), [answers.persona, answers.educationLevel]);

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const previousHtmlOverflow = html.style.overflow;
    const previousBodyOverflow = body.style.overflow;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";

    return () => {
      html.style.overflow = previousHtmlOverflow;
      body.style.overflow = previousBodyOverflow;
    };
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const startsFresh = new URLSearchParams(window.location.search).get("fresh") === "1";

      if (startsFresh) {
        try {
          window.sessionStorage.removeItem(STORAGE_KEY);
          window.sessionStorage.removeItem(STEP_KEY);
          window.sessionStorage.removeItem(LEGACY_STEP_KEY);
          window.sessionStorage.removeItem("peakscore_signup_complete_v2");
        } catch {
          // El registro nuevo también puede comenzar sin sessionStorage.
        }

        // Consumimos el parámetro para que una recarga no borre el progreso recién iniciado.
        window.history.replaceState(window.history.state, "", window.location.pathname);
        setAnswers(EMPTY_ONBOARDING);
        setStepIndex(0);
        setBuildProgress(0);
        setReady(true);
        return;
      }

      try {
        const saved = window.sessionStorage.getItem(STORAGE_KEY);
        const savedStep = window.sessionStorage.getItem(STEP_KEY);
        const legacySavedStep = window.sessionStorage.getItem(LEGACY_STEP_KEY);
        let restoredAnswers = EMPTY_ONBOARDING;
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<SignupOnboarding>;
          restoredAnswers = {
            ...EMPTY_ONBOARDING,
            ...parsed,
            dailyMinutes: normalizeDailyMinutes(parsed.dailyMinutes),
          };
          setAnswers(restoredAnswers);
        }
        const stepToRestore = savedStep ?? legacySavedStep;
        if (stepToRestore !== null) {
          const parsedStep = Number(stepToRestore);
          const restoredSteps = getStepOrder(restoredAnswers.persona, restoredAnswers.educationLevel);
          let migratedStep = parsedStep;

          if (savedStep === null && legacySavedStep !== null) {
            const previousStep = getLegacyStepOrder(restoredAnswers.persona)[parsedStep];
            if (previousStep === "grade" && !restoredSteps.includes("grade")) {
              const educationIndex = restoredSteps.indexOf("educationLevel");
              migratedStep = educationIndex >= 0 ? educationIndex + 1 : 0;
            } else if (previousStep) {
              const mappedIndex = restoredSteps.indexOf(previousStep);
              migratedStep = mappedIndex >= 0 ? mappedIndex : parsedStep;
            }
          }

          if (Number.isInteger(migratedStep) && migratedStep >= 0 && migratedStep < restoredSteps.length) {
            setStepIndex(migratedStep);
          }
        }
      } catch {
        // El flujo puede continuar aunque el navegador no permita sessionStorage.
      }
      setReady(true);
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
      window.sessionStorage.setItem(STEP_KEY, String(stepIndex));
    } catch {
      // Persistencia de sesión opcional: no bloquea el registro.
    }
  }, [answers, stepIndex, ready]);

  useEffect(() => {
    if (activeSteps[stepIndex] !== "timeTip") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear the previous step's transient progress when leaving the tip step.
      setTimeTipProgress(0);
      return;
    }

    const targetMinutes = normalizeDailyMinutes(answers.dailyMinutes);
    const startMinutes = 0;
    const duration = 2200;
    let startedAt = 0;
    let frame = 0;

    // eslint-disable-next-line react-hooks/set-state-in-effect -- restart the visible count when the registration step changes.
    setAnimatedDailyMinutes(startMinutes);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset progress before the new animation begins.
    setTimeTipProgress(0);

    const animate = (timestamp: number) => {
      if (!startedAt) startedAt = timestamp;
      const rawProgress = Math.min(1, (timestamp - startedAt) / duration);
      const easedProgress = 1 - Math.pow(1 - rawProgress, 3);

      setTimeTipProgress(easedProgress);
      setAnimatedDailyMinutes(
        Math.round(startMinutes + (targetMinutes - startMinutes) * easedProgress),
      );

      if (rawProgress < 1) frame = window.requestAnimationFrame(animate);
    };

    frame = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frame);
  }, [stepIndex, activeSteps, answers.dailyMinutes]);

  useEffect(() => {
    if (activeSteps[stepIndex] !== "building") return;
    const progressTimer = window.setInterval(() => {
      setBuildProgress((current) => Math.min(100, current + 20));
    }, 300);
    const finishTimer = window.setTimeout(() => {
      setStepIndex(activeSteps.indexOf("summary"));
    }, 1900);
    return () => {
      window.clearInterval(progressTimer);
      window.clearTimeout(finishTimer);
    };
  }, [stepIndex, activeSteps]);

  const step = activeSteps[Math.min(stepIndex, activeSteps.length - 1)] ?? "persona";
  const accent = ACCENTS[step];
  const progress = step === "summary" ? 100 : Math.min(99, Math.round((stepIndex / (activeSteps.length - 2)) * 100));
  const isParent = answers.persona === "parent";
  const isProfessor = answers.persona === "professor";
  const isStudent = answers.persona === "student";
  const isOther = answers.persona === "other";

  const heading = useMemo(() => {
    switch (step) {
      case "persona":
        return "¿Qué te describe mejor?";
      case "referral":
        return "¿Dónde conociste PeakScore?";
      case "name":
        return "¿Cómo quieres que te llamemos?";
      case "need":
        return isParent
          ? "¿Qué es lo que más necesita tu hijo ahora mismo?"
          : isProfessor
            ? "¿Qué quieres lograr con tus estudiantes?"
            : isOther
              ? "¿Qué te gustaría encontrar en PeakScore?"
              : "¿Qué es lo que más necesitas ahora mismo?";
      case "examDate":
        return isParent
          ? "¿Cuándo presentará el ICFES tu hijo?"
          : isProfessor
            ? "¿Cuándo es el próximo Saber 11 de tus estudiantes?"
            : "¿Cuándo es tu examen Saber 11?";
      case "dailyTime":
        return isProfessor
          ? "¿Cuánto tiempo puedes dedicar cada día a preparar tus clases?"
          : isParent
            ? "¿Cuánto tiempo puede estudiar tu hijo cada día?"
            : "¿Cuánto tiempo puedes estudiar cada día?";
      case "timeTip":
        return answers.dailyMinutes + " minutos al día pueden marcar la diferencia";
      case "targetScore":
        return isParent
          ? "¿Qué puntaje quieren alcanzar en el ICFES?"
          : "¿Qué puntaje quieres conseguir?";
      case "targetPreview":
        return "Tu meta para el Saber 11";
      case "concern":
        return isParent
          ? "¿Qué es lo que más te preocupa de la preparación de tu hijo?"
          : isProfessor
            ? "¿Qué dificultad encuentras al preparar a tus estudiantes?"
            : "¿Qué es lo que más te preocupa de tus estudios en este momento?";
      case "goal":
        return isParent
          ? "¿Qué te gustaría que lograra tu hijo con PeakScore?"
          : isProfessor
            ? "¿Qué te gustaría lograr con PeakScore?"
            : "¿Qué quieres lograr con PeakScore?";
      case "educationLevel":
        return isParent
          ? "¿En qué nivel educativo está tu hijo?"
          : isProfessor
            ? "¿A quién enseñas?"
            : "¿En qué nivel estás estudiando?";
      case "grade":
        return isParent
          ? "¿En qué grado está tu hijo?"
          : isProfessor
            ? "¿Con qué grados trabajas?"
            : "¿En qué grado estás?";
      case "experience":
        return isProfessor
          ? "¿Qué experiencia tienes preparando estudiantes para el ICFES?"
          : isParent
            ? "¿Qué experiencia tiene tu hijo con el ICFES?"
            : "¿Qué experiencia tienes con el ICFES?";
      case "mathConfidence":
        return isProfessor
          ? "¿Qué tan seguro te sientes enseñando Matemáticas?"
          : isParent
            ? "¿Cómo se siente tu hijo con Matemáticas?"
            : "¿Qué tan cómodo te sientes con Matemáticas?";
      case "areaFocus":
        return isProfessor
          ? "¿Qué enseñas?"
          : isParent
            ? "¿Qué área del ICFES necesita reforzar tu hijo?"
            : "¿Qué área del ICFES quieres fortalecer primero?";
      case "career":
        return isProfessor
          ? "¿Qué enseñas?"
          : isParent
            ? "¿Qué carrera le interesa estudiar a tu hijo?"
            : "¿Qué carrera te interesa estudiar?";
      default:
        return "";
    }
  }, [step, isParent, isProfessor, isOther, answers.dailyMinutes]);

  const subtitle = useMemo(() => {
    switch (step) {
      case "persona":
        return "";
      case "referral":
        return "";
      case "name":
        return "Así podremos darte la bienvenida y personalizar tu plan.";
      case "examDate":
        return "Usaremos esta fecha para organizar tu preparación.";
      case "dailyTime":
        return "";
      case "targetScore":
        return "Elige una meta que te motive. Podrás cambiarla después.";
      case "targetPreview":
        return "Tu puntaje objetivo nos ayudará a orientar la práctica y los simulacros. No es una predicción de tu resultado.";
      case "timeTip":
        return "Un plan corto y constante puede ayudarte a mantener el ritmo de preparación.";
      case "concern":
        return "";
      case "goal":
        return "";
      case "educationLevel":
      case "grade":
        return "";
      case "experience":
        return "No importa si estás comenzando: adaptaremos el punto de partida.";
      case "mathConfidence":
        return "Esto nos ayuda a ajustar la práctica de Matemáticas.";
      case "areaFocus":
        return "Puedes cambiar tu área de enfoque más adelante.";
      case "career":
        return "";
      default:
        return "";
    }
  }, [step, isProfessor, isParent]);

  function update<K extends keyof SignupOnboarding>(key: K, value: SignupOnboarding[K]) {
    const safeValue =
      key === "dailyMinutes"
        ? (normalizeDailyMinutes(value) as SignupOnboarding[K])
        : value;
    setAnswers((current) => ({ ...current, [key]: safeValue }));
  }

  function advance() {
    setStepIndex((current) => Math.min(current + 1, activeSteps.length - 1));
  }

  function choose<K extends keyof SignupOnboarding>(key: K, value: SignupOnboarding[K]) {
    const safeValue =
      key === "dailyMinutes"
        ? (normalizeDailyMinutes(value) as SignupOnboarding[K])
        : value;
    setAnswers((current) => ({ ...current, [key]: safeValue }));
    advance();
  }

  function goBack() {
    setStepIndex((current) => Math.max(0, current - 1));
  }

  function finishOnboarding() {
    const payload = {
      ...answers,
      displayName: answers.displayName.trim(),
    };
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      window.sessionStorage.setItem(STEP_KEY, String(activeSteps.indexOf("summary")));
      window.sessionStorage.setItem("peakscore_signup_complete_v2", "1");
    } catch {
      // La ruta de registro sigue disponible.
    }
    router.push(
      "/register/method?persona=" + encodeURIComponent(payload.persona || "student"),
    );
  }

  function pickNeedOptions() {
    if (isParent) return PARENT_NEEDS;
    if (isProfessor) return PROFESSOR_NEEDS;
    if (isOther) {
      return [
        ["prepare_icfes", "Prepararme para el ICFES", ""],
        ["improve_learning", "Aprender de forma más efectiva", ""],
        ["support_someone", "Acompañar a alguien en sus estudios", ""],
        ["explore", "Solo estoy explorando", ""],
      ] as const;
    }
    return STUDENT_NEEDS;
  }

  function pickEducationOptions() {
    if (isParent) {
      return [
        ["secondary", "Secundaria básica (6.º a 9.º)", ""],
        ["middle", "Educación media (10.º y 11.º)", ""],
        ["graduate", "Repitente", ""],
        ["higher", "Educación superior", ""],
        ["other", "Otra etapa educativa", ""],
      ] as const;
    }
    if (isProfessor) {
      return [
        ["primary", "Primaria", "Grados 1.º a 5.º."],
        ["basic_secondary", "Secundaria básica", "Grados 6.º a 9.º."],
        ["middle", "Educación media", "Grados 10.º y 11.º."],
        ["higher", "Educación superior", "Técnico, tecnológico o universitario."],
        ["other", "Otro nivel", "Trabajo con otros grupos."],
      ] as const;
    }
    return [
      ["secondary", "Secundaria básica (6.º a 9.º)", "Estoy cursando secundaria básica."],
      ["middle", "Educación media (10.º y 11.º)", "Estoy cursando educación media."],
      ["graduate", "Repitente", "Ya terminé el colegio y volveré a presentar Saber 11."],
      ["higher", "Educación superior", "Actualmente estudio una carrera o programa superior."],
      ["other", "Otra etapa educativa", "Mi situación es diferente."],
    ] as const;
  }

  function pickGradeOptions(): readonly (readonly [string, string, string])[] {
    const description = isParent ? "Está cursando este grado." : "Estoy cursando este grado.";
    if (answers.educationLevel === "secondary") {
      return [
        ["sexto", "Sexto (6.º)", description],
        ["septimo", "Séptimo (7.º)", description],
        ["octavo", "Octavo (8.º)", description],
        ["noveno", "Noveno (9.º)", description],
      ];
    }
    if (answers.educationLevel === "middle") {
      return [
        ["decimo", "Décimo (10.º)", description],
        ["undecimo", "Undécimo (11.º)", description],
      ];
    }
    return [];
  }

  const learningGoalLabel = ({
    fundamentos: "Construir bases para el ICFES",
    reforzar_debilidades: "Reforzar las áreas que más me cuestan",
    mejorar_puntaje: "Mejorar mi puntaje Saber 11",
    practicar: "Practicar con simulacros tipo ICFES",
  } as Record<string, string>)[answers.learningGoal] ?? "Prepararme para el ICFES";

  const educationLevelLabel = ({
    primary: "Primaria",
    basic_secondary: "Secundaria básica",
    middle: "Educación media",
    secondary: "Secundaria básica",
    graduate: "Repitente",
    higher: "Educación superior",
    other: "Otra etapa educativa",
  } as Record<string, string>)[answers.educationLevel] ?? "Por definir";

  const examDateText =
    answers.examDateType === "no_date"
      ? "Aún no tengo fecha"
      : answers.examDateType === "already_taken"
        ? "Ya presenté el examen"
        : answers.examDateType === "lt_month"
          ? "En menos de un mes"
          : answers.examDateType === "1_3_months"
            ? "En 1 a 3 meses"
            : answers.examDateType === "over_3_months"
              ? "En más de 3 meses"
              : answers.examDate
                ? new Date(answers.examDate + "T12:00:00").toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" })
                : "Por definir";

  const roleChoice = (persona: Persona) => {
    const exists = PERSONAS.some((item) => item.id === persona);
    if (!exists) return;

    if (answers.persona !== persona) {
      setCustomDate("");
      setCustomMinutes("60");
      setCustomScore("400");
      setCustomCareer("");
      setBuildProgress(0);
    }

    setAnswers((current) => {
      if (current.persona === persona) return current;
      return {
        ...EMPTY_ONBOARDING,
        persona,
        referralSource: current.referralSource,
        displayName: current.displayName,
        schoolGrade: persona === "professor" || persona === "other" ? "otro" : "undecimo",
      };
    });
    advance();
  };

  function renderQuestion(): ReactNode {
    switch (step) {
      case "persona":
        return (
          <div className="grid grid-cols-2 gap-3">
            {PERSONAS.map(({ id, title, description, image }) => (
              <button
                key={id}
                type="button"
                onClick={() => roleChoice(id)}
                className="group flex min-h-[136px] flex-col items-center justify-center rounded-[18px] border border-white/[0.12] bg-[#1b1b1d] px-3 py-4 text-center shadow-[0_3px_0_rgba(255,255,255,.035)] transition hover:-translate-y-0.5 hover:border-white/25 hover:bg-[#222225] active:translate-y-0 active:scale-[.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0521c] sm:min-h-[152px]"
              >
                <span className="mb-1 grid h-[76px] w-[76px] shrink-0 place-items-center transition-transform duration-200 group-hover:scale-105 sm:h-[84px] sm:w-[84px]">
                  <Image
                    src={image}
                    alt=""
                    width={168}
                    height={168}
                    sizes="(max-width: 640px) 76px, 84px"
                    className="h-full w-full object-contain"
                    aria-hidden="true"
                  />
                </span>
                <span className="break-words text-[14px] font-extrabold text-white [overflow-wrap:anywhere] sm:text-[15px]">{title}</span>
                <span className="mt-1 break-words text-[11px] leading-4 text-zinc-400 [overflow-wrap:anywhere] sm:text-[12px]">{description}</span>
              </button>
            ))}
          </div>
        );

      case "referral":
        return (
          <div className="grid grid-cols-3 gap-2.5">
            {REFERRAL_OPTIONS.map(({ label, value, image, large }) => (
              <button
                key={value}
                type="button"
                onClick={() => choose("referralSource", value)}
                className="flex min-h-[124px] flex-col items-center justify-center rounded-[15px] border border-white/[0.12] bg-[#1b1b1d] px-2 py-3 text-center transition hover:border-white/25 hover:bg-[#242427] active:scale-[.98]"
              >
                <span className="flex h-24 w-24 shrink-0 items-center justify-center">
                  <Image
                    src={image}
                    alt=""
                    width={large ? 192 : 144}
                    height={large ? 192 : 144}
                    sizes={large ? "96px" : "72px"}
                    className={large ? "h-24 w-24 object-contain" : "h-[72px] w-[72px] object-contain"}
                    aria-hidden="true"
                  />
                </span>
                <span className="mt-1 text-[11px] font-semibold leading-4 text-white">{label}</span>
              </button>
            ))}
          </div>
        );

      case "name":
        return (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              advance();
            }}
            className="space-y-3"
          >
            <input
              autoFocus
              value={answers.displayName}
              onChange={(event) => update("displayName", event.target.value.slice(0, 80))}
              placeholder="Tu nombre"
              maxLength={80}
              autoComplete="given-name"
              className="h-[54px] w-full rounded-[13px] border border-white/20 bg-[#1b1b1d] px-4 text-[15px] font-semibold text-white outline-none transition placeholder:text-zinc-500 focus:border-white/60 focus:ring-2 focus:ring-white/10"
            />
            <button
              type="submit"
              disabled={answers.displayName.trim().length < 2}
              className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[12px] font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
              style={{ backgroundColor: accent }}
            >
              Soy yo <ArrowRight size={17} />
            </button>
            <button type="button" onClick={advance} className="w-full py-2 text-[12px] text-zinc-500 transition hover:text-white">
              Omitir por ahora
            </button>
          </form>
        );

      case "need":
        return (
          <div className="flex flex-col gap-2.5">
            {pickNeedOptions().map(([value, label]) => (
              <ChoiceCard
                key={value}
                label={label}
                accent={accent}
                onClick={() => choose("currentNeed", value)}
              />
            ))}
          </div>
        );

      case "examDate":
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              {[
                ["lt_month", "En menos de un mes", CalendarDays],
                ["1_3_months", "En 1 a 3 meses", Clock3],
                ["over_3_months", "En más de 3 meses", CalendarDays],
                ["no_date", "Aún no tengo fecha", X],
                ...(isStudent || isParent ? [["already_taken", "Ya presenté el ICFES", Check] as const] : []),
              ].map(([value, label, Icon]) => (
                <ChoiceCard
                  key={value as string}
                  label={label as string}
                  Icon={Icon as LucideIcon}
                  accent={accent}
                  compact
                  onClick={() => {
                    setAnswers((current) => ({
                      ...current,
                      examDateType: value as string,
                      examDate: value === "no_date" || value === "already_taken" ? "" : label as string,
                    }));
                    advance();
                  }}
                />
              ))}
            </div>
            <div className="rounded-[14px] border border-white/[0.12] bg-[#171719] p-3.5">
              <label htmlFor="exact-exam-date" className="mb-2 block text-[12px] font-semibold text-zinc-300">
                O elige la fecha exacta
              </label>
              <input
                id="exact-exam-date"
                type="date"
                min={new Date().toISOString().slice(0, 10)}
                value={customDate}
                onChange={(event) => setCustomDate(event.target.value)}
                className="h-[46px] w-full rounded-[10px] border border-white/15 bg-[#222225] px-3 text-[13px] text-white outline-none focus:border-white/50"
              />
              <button
                type="button"
                disabled={!customDate}
                onClick={() => {
                  setAnswers((current) => ({ ...current, examDateType: "exact", examDate: customDate }));
                  advance();
                }}
                className="mt-2 flex h-[44px] w-full items-center justify-center rounded-[10px] font-bold text-white disabled:opacity-40"
                style={{ backgroundColor: accent }}
              >
                Confirmar fecha
              </button>
            </div>
          </div>
        );

      case "dailyTime":
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              {[
                [15, "15 min"],
                [30, "30 min"],
                [45, "45 min"],
                [60, "1 hora o más"],
              ].map(([value, label]) => (
                <ChoiceCard
                  key={value as number}
                  label={label as string}
                  accent={accent}
                  compact
                  onClick={() => choose("dailyMinutes", value as number)}
                />
              ))}
            </div>
            <div className="flex items-center gap-2 rounded-[13px] border border-white/[0.12] bg-[#171719] p-2">
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={3}
                value={customMinutes}
                onChange={(event) => {
                  const digits = Array.from(event.target.value).filter((character) => character >= "0" && character <= "9").join("").slice(0, 3);
                  const numericValue = Number(digits);
                  setCustomMinutes(digits && numericValue > 600 ? "600" : digits);
                }}
                aria-label="Minutos personalizados"
                className="h-[42px] min-w-0 flex-1 bg-transparent px-2 text-[13px] text-white outline-none"
              />
              <span className="text-[12px] text-zinc-500">min</span>
              <button
                type="button"
                disabled={!customMinutes || Number(customMinutes) < 5 || Number(customMinutes) > 600}
                onClick={() => choose("dailyMinutes", normalizeDailyMinutes(Number(customMinutes)))}
                className="h-[40px] rounded-[10px] px-4 text-[12px] font-bold text-white disabled:opacity-40"
                style={{ backgroundColor: accent }}
              >
                Usar
              </button>
            </div>
          </div>
        );

      case "timeTip": {
        const circumference = 2 * Math.PI * 51;
        // The dial represents the first 60 minutes: 15 = 1/4, 30 = 1/2,
        // 45 = 3/4, and 60 minutes or more fills the entire ring.
        const selectedTimeProgress = Math.min(normalizeDailyMinutes(answers.dailyMinutes) / 60, 1);
        const ringProgress = selectedTimeProgress * timeTipProgress;

        return (
          <div
            className="space-y-5 rounded-[18px] border border-emerald-400/20 bg-[#151a18] p-5 text-center transition-shadow duration-700"
            style={{ boxShadow: `0 14px 45px rgba(0,0,0,.22), 0 0 ${10 + timeTipProgress * 22}px rgba(41,215,125,${0.05 + timeTipProgress * 0.12})` }}
          >
            <div
              className="relative mx-auto h-[168px] w-[168px] transition-transform duration-500"
              style={{ transform: `scale(${0.94 + timeTipProgress * 0.06})` }}
              role="img"
              aria-label={answers.dailyMinutes + " minutos al día"}
            >
              <div
                className="absolute inset-[12px] rounded-full bg-[#101513] ring-1 ring-white/10"
                style={{ boxShadow: `inset 0 3px 16px rgba(0,0,0,.78), 0 0 ${8 + timeTipProgress * 16}px rgba(41,215,125,.12)` }}
              />
              <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
                <circle cx="60" cy="60" r="57" fill="none" stroke="rgba(255,255,255,.035)" strokeWidth="1" strokeDasharray="2 5" />
                <circle cx="60" cy="60" r="51" fill="none" stroke="#353d39" strokeWidth="7" />
                <circle
                  cx="60"
                  cy="60"
                  r="51"
                  fill="none"
                  stroke="#29d77d"
                  strokeWidth="6"
                  strokeLinecap={ringProgress >= 1 ? "butt" : "round"}
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference * (1 - ringProgress)}
                  transform="rotate(-90 60 60)"
                  style={{ filter: "drop-shadow(0 0 6px rgba(41,215,125,.72))" }}
                />
                <circle cx="60" cy="60" r="43" fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="1" />
                {Array.from({ length: 24 }, (_, index) => {
                  const angle = (index / 24) * Math.PI * 2 - Math.PI / 2;
                  const major = index % 2 === 0;
                  const x1 = 60 + Math.cos(angle) * (major ? 43 : 45);
                  const y1 = 60 + Math.sin(angle) * (major ? 43 : 45);
                  const x2 = 60 + Math.cos(angle) * 47;
                  const y2 = 60 + Math.sin(angle) * 47;
                  return (
                    <line
                      key={index}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={major ? "#89958e" : "#53615a"}
                      strokeWidth={major ? "1.8" : "1"}
                      strokeLinecap="round"
                    />
                  );
                })}

              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pt-2">
                <p
                  className="text-[35px] font-extrabold tabular-nums tracking-tight text-white"
                  style={{ textShadow: "0 0 18px rgba(41,215,125,.24)" }}
                >
                  {animatedDailyMinutes}
                </p>
                <p className="text-[11px] font-semibold text-zinc-400">min al día</p>
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-[13px] font-bold text-white">
                {answers.dailyMinutes <= 15
                  ? "Un pequeño paso cada día."
                  : answers.dailyMinutes <= 30
                    ? "Progreso constante, sin saturarte."
                    : answers.dailyMinutes <= 45
                      ? "Un buen espacio para practicar."
                      : "Tiempo para profundizar y practicar."}
              </p>
            </div>
            <button
              type="button"
              onClick={advance}
              className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[12px] font-bold text-white shadow-[0_8px_24px_rgba(21,157,112,.22)] transition duration-200 hover:brightness-110 active:scale-[.985]"
              style={{ backgroundColor: accent }}
            >
              Continuar
            </button>
          </div>
        );
      }

      case "targetScore":
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              {[
                [250, "Meta inicial", "Un primer objetivo concreto", Check],
                [350, "Buena calificación", "Una meta más exigente", Target],
                [400, "Puntaje alto", "Quiero apuntar más arriba", Trophy],
              ].map(([value, label, detail, Icon]) => (
                <ChoiceCard
                  key={value as number}
                  label={label as string}
                  description={detail as string}
                  Icon={Icon as LucideIcon}
                  accent={accent}
                  compact
                  onClick={() => choose("targetScore", value as number)}
                />
              ))}
            </div>
            <div className="flex items-center gap-2 rounded-[13px] border border-white/[0.12] bg-[#171719] p-2">
              <label htmlFor="custom-score" className="px-2 text-[12px] text-zinc-400">Mi meta</label>
              <input
                id="custom-score"
                type="number"
                min={0}
                max={500}
                value={customScore}
                onChange={(event) => setCustomScore(event.target.value)}
                className="h-[42px] min-w-0 flex-1 bg-transparent px-2 text-[14px] font-bold text-white outline-none"
              />
              <span className="text-[11px] text-zinc-500">/ 500</span>
              <button
                type="button"
                disabled={!Number.isFinite(Number(customScore)) || Number(customScore) < 0 || Number(customScore) > 500}
                onClick={() => choose("targetScore", Number(customScore))}
                className="h-[40px] rounded-[10px] px-4 text-[12px] font-bold text-white disabled:opacity-40"
                style={{ backgroundColor: accent }}
              >
                Elegir
              </button>
            </div>
          </div>
        );

      case "targetPreview":
        return (
          <div className="space-y-4 rounded-[16px] border border-white/[0.12] bg-[#1b1b1d] p-4 sm:p-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[11px] text-zinc-400">Tu objetivo elegido</p>
                <p className="mt-1 text-[34px] font-extrabold leading-none text-white">
                  {answers.targetScore}
                  <span className="text-[15px] font-semibold text-zinc-500"> / 500</span>
                </p>
              </div>
              <Target size={31} style={{ color: accent }} />
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full transition-[width] duration-500"
                style={{ width: (answers.targetScore / 500) * 100 + "%", backgroundColor: accent }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-zinc-500">
              <span>0</span><span>250</span><span>500</span>
            </div>
            <p className="text-[12px] leading-5 text-zinc-300">
              PeakScore organizará tu práctica por áreas y te ayudará a medir tu avance con ejercicios y simulacros tipo Saber 11.
            </p>
            <button
              type="button"
              onClick={advance}
              className="flex h-[49px] w-full items-center justify-center gap-2 rounded-[12px] font-bold text-white"
              style={{ backgroundColor: accent }}
            >
              Continuar <ArrowRight size={17} />
            </button>
          </div>
        );

      case "concern": {
        const concernOptions = isParent ? PARENT_CONCERNS : isProfessor ? PROFESSOR_CONCERNS : CONCERNS;
        return (
          <div className="flex flex-col gap-2.5">
            {concernOptions.map(([value, label], index) => (
              <ChoiceCard
                key={value}
                label={label}
                accent={accent}
                Icon={[Brain, BookOpen, Search, GraduationCap, Clock3, Target][index]}
                onClick={() => choose("concern", value)}
              />
            ))}
          </div>
        );
      }

      case "goal": {
        const personaGoals: readonly (readonly [string, string])[] = isParent
          ? PARENT_GOALS
          : isProfessor
            ? PROFESSOR_GOALS
            : GOALS;
        return (
          <div className="flex flex-col gap-2.5">
            {personaGoals.map(([value, label], index) => (
              <ChoiceCard
                key={value}
                label={label}
                accent={accent}
                Icon={[Target, GraduationCap, BookOpen, Brain, Clock3][index]}
                onClick={() => {
                  const learningGoal =
                    ["improve_score", "university", "child_score", "class_progress"].includes(value)
                      ? "mejorar_puntaje"
                      : ["master_areas", "child_areas", "class_gaps"].includes(value)
                        ? "reforzar_debilidades"
                        : ["practice", "class_simulations"].includes(value)
                          ? "practicar"
                          : "fundamentos";
                  setAnswers((current) => ({ ...current, learningGoal, goalDetail: label }));
                  advance();
                }}
              />
            ))}
          </div>
        );
      }

      case "educationLevel":
        return (
          <div className="flex flex-col gap-2.5">
            {pickEducationOptions().map(([value, label, description]) => (
              <ChoiceCard
                key={value}
                label={label}
                description={description}
                accent={accent}
                Icon={School}
                onClick={() => {
                  const initialGrade: SignupOnboarding["schoolGrade"] =
                    value === "secondary"
                      ? "sexto"
                      : value === "middle"
                        ? "decimo"
                        : value === "graduate"
                          ? "graduado"
                          : "otro";
                  setAnswers((current) => ({
                    ...current,
                    educationLevel: value,
                    schoolGrade: isProfessor ? "otro" : initialGrade,
                  }));
                  advance();
                }}
              />
            ))}
          </div>
        );

      case "grade":
        return (
          <div className="flex flex-col gap-2.5">
            {pickGradeOptions().map(([value, label, description]) => (
              <ChoiceCard
                key={value}
                label={label}
                description={description}
                accent={accent}
                Icon={GraduationCap}
                onClick={() => choose("schoolGrade", value as SignupOnboarding["schoolGrade"])}
              />
            ))}
          </div>
        );

      case "experience":
        return (
          <div className="flex flex-col gap-2.5">
            {[
              ["principiante", "Estoy empezando", "Todavía estoy conociendo el formato del ICFES."],
              ["simulacros", "Ya practico con simulacros", "He resuelto preguntas tipo Saber 11."],
              ["presentado_una_vez", "Ya presenté el ICFES una vez", "Quiero mejorar mi resultado."],
              ["presentado_varias_veces", "Lo he presentado más de una vez", "Estoy buscando superar mi puntaje."],
            ].map(([value, label, detail]) => (
              <ChoiceCard
                key={value}
                label={label}
                description={detail}
                accent={accent}
                Icon={BookOpen}
                onClick={() => choose("icfesExperience", value as SignupOnboarding["icfesExperience"])}
              />
            ))}
          </div>
        );

      case "mathConfidence":
        return (
          <div className="flex flex-col gap-2.5">
            {[
              ["baja", "Me cuesta bastante", "Necesito reforzar conceptos y practicar paso a paso.", Brain],
              ["media", "Voy bien, pero me falta práctica", "Entiendo algunos temas y quiero ganar confianza.", BookOpen],
              ["alta", "Me siento seguro", "Quiero resolver preguntas de mayor dificultad.", Trophy],
              ["no_seguro", "Todavía no lo sé", "Quiero descubrir mi nivel con ejercicios.", Search],
            ].map(([value, label, detail, Icon]) => (
              <ChoiceCard
                key={value as string}
                label={label as string}
                description={detail as string}
                accent={accent}
                Icon={Icon as LucideIcon}
                onClick={() => choose("mathConfidence", value as SignupOnboarding["mathConfidence"])}
              />
            ))}
          </div>
        );

      case "areaFocus":
        return (
          <div className="grid grid-cols-2 gap-2.5">
            {ICFES_AREAS.map((item, index) => (
              <ChoiceCard
                key={item}
                label={item}
                accent={accent}
                Icon={[Brain, BookOpen, GraduationCap, School, MessageCircle, Target][index]}
                compact
                onClick={() => choose("areaFocus", item)}
              />
            ))}
          </div>
        );

      case "career":
        return (
          <div className="space-y-4">
            <div className="flex h-[64px] items-center gap-2 rounded-[13px] border border-white/20 bg-[#1b1b1d] px-3 transition-colors focus-within:border-white/60 sm:px-4">
              <input
                value={customCareer}
                onChange={(event) => setCustomCareer(event.target.value)}
                placeholder={isProfessor ? "Escribe qué asignaturas o áreas enseñas" : "Escribe la carrera que te interesa"}
                aria-label={isProfessor ? "Asignaturas o áreas que enseñas" : "Carrera que te interesa"}
                className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-white outline-none placeholder:text-zinc-500"
              />
              <TypewriterLoader />
            </div>
            <div>
              <p className="mb-2 text-[11px] font-semibold text-zinc-400">{isProfessor ? "O elige las áreas que enseñas" : "O elige una opción"}</p>
              <div className="flex flex-wrap gap-2">
                {(isProfessor ? ICFES_AREAS : CAREERS).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => update("careerOrArea", item)}
                    aria-pressed={answers.careerOrArea === item}
                    className={[
                      "rounded-full border px-3 py-2 text-[11px] font-semibold transition",
                      answers.careerOrArea === item
                        ? "border-white/80 bg-white/15 text-white"
                        : "border-white/[0.12] bg-[#1b1b1d] text-zinc-300 hover:border-white/35 hover:text-white",
                    ].join(" ")}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const selected = customCareer.trim() || answers.careerOrArea || (isProfessor ? "Varias áreas" : "Aún no lo decido");
                update("careerOrArea", selected);
                advance();
              }}
              className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[12px] font-bold text-white transition hover:brightness-110"
              style={{ backgroundColor: accent }}
            >
              Continuar
            </button>
            <button type="button" onClick={advance} className="w-full py-1 text-[12px] text-zinc-500 hover:text-white">
              Omitir
            </button>
          </div>
        );

      case "building":
        return (
          <div className="space-y-5 py-3 text-center">
            <div className="text-[42px] font-extrabold tabular-nums text-white">{buildProgress}%</div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full transition-[width] duration-300" style={{ width: buildProgress + "%", backgroundColor: accent }} />
            </div>
            <p className="text-[12px] text-zinc-400">
              {isProfessor
                ? "Configurando tu espacio para preparar estudiantes..."
                : isParent
                  ? "Organizando el acompañamiento para tu hijo..."
                  : isOther
                    ? "Preparando tu experiencia PeakScore..."
                    : "Configurando tu preparación Saber 11..."}
            </p>
            <div className="rounded-[14px] border border-white/[0.10] bg-[#171719] p-4 text-left">
              {(isProfessor
                ? [
                    "Adaptando PeakScore a los grados que enseñas",
                    "Organizando recursos y simulacros tipo ICFES",
                    "Preparando práctica por áreas y competencias",
                    "Configurando seguimiento para tus grupos",
                    "Personalizando recomendaciones para tus estudiantes",
                  ]
                : isParent
                  ? [
                      "Adaptando la ruta al grado y objetivo de tu hijo",
                      "Preparando práctica por áreas del ICFES",
                      "Ajustando el plan a su tiempo disponible",
                      "Organizando ejercicios y simulacros Saber 11",
                      "Preparando recomendaciones para acompañar su progreso",
                    ]
                  : isOther
                    ? [
                        "Preparando tu espacio PeakScore",
                        "Organizando tus intereses y objetivos",
                        "Seleccionando recursos útiles",
                        "Ajustando recomendaciones iniciales",
                        "Dejando todo listo para comenzar",
                      ]
                    : [
                        "Adaptando PeakScore a tu grado y objetivo ICFES",
                        "Preparando una ruta de estudio por áreas",
                        "Ajustando la práctica a tu tiempo disponible",
                        "Organizando simulacros y ejercicios tipo Saber 11",
                        "Personalizando tus recomendaciones",
                      ]
              ).map((item, index) => (
                <div key={item} className="flex items-center gap-2.5 py-2 text-[12px] text-zinc-300">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full" style={{ backgroundColor: buildProgress >= (index + 1) * 20 ? accent : "rgba(255,255,255,.08)" }}>
                    {buildProgress >= (index + 1) * 20 ? <Check size={13} /> : <span className="h-1.5 w-1.5 rounded-full bg-white/35" />}
                  </span>
                  {item}
                </div>
              ))}
            </div>
          </div>
        );

      case "summary": {
        const gradeLabels: Record<string, string> = {
          sexto: "Sexto (6.º)",
          septimo: "Séptimo (7.º)",
          octavo: "Octavo (8.º)",
          noveno: "Noveno (9.º)",
          decimo: "Décimo (10.º)",
          undecimo: "Undécimo (11.º)",
        };
        const needOptions = isParent
          ? PARENT_NEEDS
          : isProfessor
            ? PROFESSOR_NEEDS
            : isOther
              ? ([
                  ["prepare_icfes", "Prepararme para el ICFES"],
                  ["improve_learning", "Aprender de forma más efectiva"],
                  ["support_someone", "Acompañar a alguien en sus estudios"],
                  ["explore", "Solo estoy explorando"],
                ] as const)
              : STUDENT_NEEDS;
        const selectedNeed = needOptions.find(([value]) => value === answers.currentNeed)?.[1] ?? "Preparación personalizada";
        const selectedGrade = gradeLabels[answers.schoolGrade];
        const educationDetail = [
          educationLevelLabel,
          selectedGrade && (answers.educationLevel === "secondary" || answers.educationLevel === "middle") ? selectedGrade : "",
          answers.careerOrArea,
        ].filter(Boolean).join(" · ");
        const studyTime = normalizeDailyMinutes(answers.dailyMinutes) + " min al día";

        const summaryItems = isParent
          ? [
              { label: "Objetivo", value: answers.goalDetail || selectedNeed, detail: "Meta que elegiste para tu hijo" },
              { label: "Concentración", value: answers.areaFocus || "Todas las áreas", detail: educationDetail },
              { label: "Estudio diario", value: studyTime, detail: "Tiempo que podrá dedicar cada día" },
            ]
          : isProfessor
            ? [
                { label: "Objetivo docente", value: answers.goalDetail || selectedNeed, detail: "Prioridad para tus grupos" },
                { label: "Nivel educativo", value: educationLevelLabel, detail: "Etapa de los estudiantes" },
                { label: "Áreas que enseñas", value: answers.careerOrArea || "Varias áreas", detail: "Enfoque de tus clases" },
              ]
            : isStudent
              ? [
                  { label: "Objetivo", value: answers.goalDetail || learningGoalLabel, detail: "Tu prioridad de preparación" },
                  { label: "Concentración", value: answers.areaFocus || "Todas las áreas", detail: answers.careerOrArea ? "Interés: " + answers.careerOrArea : "Área elegida para comenzar" },
                  { label: "Estudio diario", value: studyTime, detail: "Tiempo que planeas dedicar" },
                ]
              : [
                  { label: "Lo que buscas", value: selectedNeed, detail: "Tu interés inicial en PeakScore" },
                  { label: "Objetivo", value: answers.goalDetail || learningGoalLabel, detail: "Lo que quieres explorar" },
                  { label: "Perfil", value: "Exploración de PeakScore", detail: "Puedes descubrir las herramientas a tu ritmo" },
                ];

        return (
          <div className="space-y-3">
            <div className="relative -top-[60px] overflow-hidden rounded-[16px] border border-white/[0.12] bg-[#1b1b1d] px-3 py-0 sm:px-4">
              {summaryItems.map(({ label, value, detail }) => (
                <div key={label} className="border-b border-white/[0.09] py-2.5 last:border-0">
                  <p className="text-[10px] font-medium text-zinc-400">{label}</p>
                  <p className="break-words text-[13px] font-extrabold leading-snug text-white sm:text-[14px]">{value}</p>
                  {detail && <p className="mt-0.5 break-words text-[10px] leading-[1.35] text-zinc-400">{detail}</p>}
                </div>
              ))}
            </div>
            <div className="relative -top-[45px]"><SignupExampleReviews /></div>
            <button
              type="button"
              onClick={finishOnboarding}
              className="relative -top-[10px] flex h-[48px] w-full items-center justify-center rounded-[12px] bg-[#d72d91] px-4 text-[13px] font-extrabold text-white shadow-[0_8px_24px_rgba(215,45,145,.22)] transition hover:brightness-110 active:scale-[.99]"
            >
              Ya estoy listo para empezar
            </button>
            <p className="relative -top-[10px] px-2 text-center text-[10px] leading-4 text-zinc-500">
              Al continuar, aceptas nuestros{" "}
              <a href="https://www.studley.ai/terms" target="_blank" rel="noopener noreferrer" className="underline decoration-white/30 underline-offset-2 transition hover:text-zinc-300">
                Términos de servicio
              </a>{" "}
              y{" "}
              <a href="https://www.studley.ai/privacy" target="_blank" rel="noopener noreferrer" className="underline decoration-white/30 underline-offset-2 transition hover:text-zinc-300">
                Política de privacidad
              </a>
            </p>
          </div>
        );
      }

      default:
        return null;
    }
  }

  if (!ready) return null;

  if (step === "building") {
    return (
      <main className="min-h-[100svh] bg-[#0b0b0c] px-4 py-8 text-white sm:px-6 sm:py-12">
        <div className="mx-auto flex min-h-[calc(100svh-4rem)] w-full max-w-[626px] flex-col justify-center">
          <section className="relative overflow-hidden rounded-[28px] px-6 py-7 text-white sm:px-9" style={{ backgroundColor: accent }}>
            <div className="pointer-events-none absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(rgba(255,255,255,.62) 1px, transparent 1px)", backgroundSize: "22px 22px" }} />
            <div className="relative z-10">
              <p className="text-[27px] font-extrabold leading-tight sm:text-[34px]">Personalizando tu perfil de estudio</p>
              <p className="mt-2 text-[13px] text-white/85">Solo tardará un momento...</p>
            </div>
          </section>
          <div className="mt-6">{renderQuestion()}</div>
        </div>
      </main>
    );
  }

  if (step === "summary") {
    return (
      <main className="min-h-[100svh] bg-[#0b0b0c] px-4 py-3 text-white sm:px-6 sm:py-4">
        <div className="mx-auto flex min-h-[calc(100svh-1.5rem)] w-full max-w-[640px] flex-col justify-center">
          <div className="relative -top-[60px] mb-2 flex flex-col items-center text-center">
            <span className="mb-2 grid h-10 w-10 place-items-center rounded-full bg-[#1bb67c] text-white">
              <Check size={22} strokeWidth={3} />
            </span>
            <h1 className="text-[23px] font-extrabold tracking-[-.035em] sm:text-[26px]">
              {answers.displayName.trim() ? answers.displayName.trim() + ", tu plan está listo" : "Tu plan está listo"}
            </h1>
          </div>
          {renderQuestion()}
        </div>
      </main>
    );
  }

  return (
    <main className="h-[calc(100svh-76px)] overflow-hidden bg-[#0b0b0c] px-4 py-0 text-white sm:px-6">
      <div className="relative -top-[4px] mx-auto flex h-full min-h-0 w-full max-w-[626px] flex-col justify-center">
        <section
          className="relative isolate min-h-[170px] overflow-hidden rounded-[28px] px-6 pb-5 pt-4 shadow-[0_18px_50px_rgba(0,0,0,.18)] sm:min-h-[195px] sm:rounded-[30px] sm:px-9 sm:pb-6 sm:pt-5"
          style={{ backgroundColor: accent }}
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[.19]" style={{ backgroundImage: "radial-gradient(rgba(255,255,255,.62) 1px, transparent 1px)", backgroundSize: "22px 22px" }} />
          <div className="relative z-20 flex items-center gap-3">
            <button
              type="button"
              onClick={stepIndex === 0 ? () => router.push("/") : goBack}
              aria-label={stepIndex === 0 ? "Salir del registro" : "Volver"}
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-white transition hover:bg-white/10"
            >
              {stepIndex === 0 ? <X size={21} /> : <ChevronLeft size={24} />}
            </button>
            <div role="progressbar" aria-label="Progreso del registro" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="h-[9px] flex-1 overflow-hidden rounded-full bg-white/25">
              <div className="h-full rounded-full bg-white transition-[width] duration-300" style={{ width: progress + "%" }} />
            </div>
            <span className="shrink-0 rounded-full bg-white/15 px-3 py-2 text-[11px] font-bold text-white">
              ES&nbsp; Español
            </span>
          </div>
          <div className="relative z-10 mt-5 w-full min-w-0 sm:mt-5">
            <h1 className="break-words text-[27px] font-extrabold leading-[1.08] tracking-[-.045em] [overflow-wrap:anywhere] sm:text-[33px]">
              {heading}
            </h1>
            {subtitle && (
              <p className="mt-3 text-[12px] leading-5 text-white/90 sm:text-[14px] sm:leading-6">
                {subtitle}
              </p>
            )}
          </div>
        </section>

        <div className="mt-5">
          {renderQuestion()}
        </div>

        {stepIndex === 0 && (
          <div className="mt-6 space-y-3 text-center">
            <p className="text-[12px] text-zinc-400">
              ¿Ya tienes una cuenta?{" "}
              <Link href="/login" className="font-bold text-[#ff6a35] transition hover:text-[#ff875c]">
                Inicia sesión
              </Link>
            </p>
            <p className="text-[11px] text-zinc-500">
              ¿Representas un colegio o institución?{" "}
              <Link href="/register/institution" className="font-semibold text-zinc-300 underline decoration-white/25 underline-offset-4 hover:text-white">
                Regístrala aquí
              </Link>
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
