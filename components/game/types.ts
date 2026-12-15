export type QuestionCard = { id: string; tipo: "reconocer" | "aplicar"; tema: string; pregunta: string; opciones: string[] };
export type FlashCard = { id: string; tema: string; frente: string; reverso: string };

export type AnswerResult = {
  correcta: boolean;
  respuesta: string;
  explicacion: string;
  conceptos: string[];
  tiempoAgotado: boolean;
};

export type MapNode = { id: string; row: number; type: "combate" | "elite" | "cofre" | "explorador" | "fuente" | "chamana" | "guardian"; enemy: string | null };
export type GameMap = { rows: MapNode[][] };

export type RunStats = {
  aciertos: number;
  fallos: number;
  criticos: number;
  /** Conceptos acertados al menos una vez en esta partida. */
  conceptos: string[];
  /** Lo que se falló, con la respuesta correcta, para repasar al final. */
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
  enemigo: { id: string; nombre: string; hp: number; max: number; niebla: string } | null;
  stats: RunStats;
};
