export type QuestionTipo = "reconocer" | "definir" | "aplicar";
export type QuestionCard = { id: string; tipo: QuestionTipo; tema: string; pregunta: string; opciones: string[]; /** Texto fuente para preguntas de comprensión lectora. */ pasaje?: string; pasajeTitulo?: string };
export type FlashCard = { id: string; tema: string; frente: string; reverso: string };

export type AnswerResult = {
  correcta: boolean;
  respuesta: string;
  explicacion: string;
  conceptos: string[];
  tiempoAgotado: boolean;
  /** PeakCoins que dio el servidor por este acierto (null: sin sesión o sin pago). */
  monedas: number;
  /** Modalidad y competencia que evidencia la respuesta, según el servidor. */
  modo?: "reconocer" | "definir" | "aplicar" | "relacionar" | "error";
  competencia?: string | null;
  /** Si eligió un distractor conocido: el error conceptual que representa. */
  porque?: string | null;
};

export type RunStats = {
  aciertos: number;
  fallos: number;
  criticos: number;
  conceptos: string[];
  repasar: { id: string; pregunta: string; respuesta: string }[];
};

export type HudState = {
  hp: number;
  max: number;
  pociones: number;
  amuletos: string[];
  racha: number;
  mejorRacha: number;
  /** Aciertos seguidos desde el último Destello (llega a 3 y se carga). */
  carga: number;
  destello: boolean;
  enemigo: { id: string; nombre: string; nivel: number; hp: number; max: number; niebla: string } | null;
  stats: RunStats;
};

/** Lo que muestra el HUD del mundo abierto. */
export type WorldStats = {
  level: number;
  xp: number;
  xpNext: number;
  hp: number;
  max: number;
  oro: number;
  pocion: number;
  pluma: number;
  monedas: number | null;
  amuletos: string[];
};

export type Toast = { id: number; text: string; tone: "xp" | "oro" | "coin" | "quest" | "info" | "level" | "warn" };
