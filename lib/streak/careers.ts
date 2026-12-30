/**
 * Mapa de carreras y profesiones. Cada una apunta al conjunto que la representa;
 * las que aún no lo tienen quedan aquí como plan de producción y NO se muestran
 * al estudiante como disponibles. Para activar una basta crear sus prendas y su
 * conjunto en `catalog.ts` y escribir aquí su identificador.
 */
export interface Career {
  name: string;
  outfit?: string;
}
export interface CareerArea {
  id: string;
  name: string;
  careers: readonly Career[];
}
const plan = (...names: string[]): Career[] => names.map((name) => ({ name }));

export const CAREER_AREAS: readonly CareerArea[] = [
  { id: "salud", name: "Salud", careers: [{ name: "Medicina", outfit: "medicina" }, { name: "Enfermería", outfit: "enfermeria" }, { name: "Odontología", outfit: "odontologia" }, { name: "Psicología", outfit: "psicologia" }, { name: "Veterinaria", outfit: "veterinaria" }, ...plan("Fisioterapia", "Nutrición", "Bacteriología", "Salud pública", "Cirugía")] },
  { id: "ingenieria", name: "Ingenierías", careers: [{ name: "Civil", outfit: "ingenieria" }, { name: "Sistemas y software", outfit: "sistemas" }, { name: "Aeroespacial", outfit: "aeroespacial" }, { name: "Robótica e inteligencia artificial", outfit: "robotica" }, ...plan("Mecánica", "Eléctrica", "Electrónica", "Industrial", "Química", "Ambiental", "Biomédica", "Mecatrónica", "Telecomunicaciones", "Ciberseguridad")] },
  { id: "ciencias", name: "Ciencias", careers: [{ name: "Química", outfit: "ciencias" }, { name: "Biología", outfit: "biologia" }, { name: "Astronomía", outfit: "astronomia" }, ...plan("Matemáticas", "Física", "Geología", "Ecología", "Microbiología", "Estadística")] },
  { id: "sociales", name: "Sociales y humanidades", careers: [{ name: "Derecho", outfit: "derecho" }, { name: "Historia", outfit: "historia" }, ...plan("Sociología", "Antropología", "Filosofía", "Ciencia política", "Relaciones internacionales", "Literatura", "Lingüística")] },
  { id: "negocios", name: "Negocios", careers: [{ name: "Economía y finanzas", outfit: "economia" }, { name: "Logística", outfit: "logistica" }, ...plan("Administración", "Contaduría", "Marketing", "Comercio internacional", "Turismo")] },
  { id: "artes", name: "Artes y diseño", careers: [{ name: "Diseño gráfico", outfit: "diseno" }, { name: "Arquitectura", outfit: "arquitectura" }, { name: "Música", outfit: "musica" }, { name: "Cine y audiovisual", outfit: "cine" }, ...plan("Diseño industrial", "Diseño de moda", "Animación", "Fotografía", "Artes visuales")] },
  { id: "educacion", name: "Educación", careers: [{ name: "Pedagogía", outfit: "docencia" }, { name: "Educación física", outfit: "edufisica" }, { name: "Idiomas", outfit: "idiomas" }, ...plan("Educación infantil", "Educación especial")] },
  { id: "campo", name: "Campo y ambiente", careers: [{ name: "Agronomía", outfit: "agronomia" }, ...plan("Ciencias forestales", "Zootecnia", "Ingeniería agrícola", "Gestión ambiental", "Acuicultura")] },
  { id: "oficios", name: "Oficios y técnica", careers: [{ name: "Mecánica automotriz", outfit: "automotriz" }, { name: "Electricidad", outfit: "electricidad" }, { name: "Gastronomía", outfit: "gastronomia" }, { name: "Soldadura", outfit: "soldadura" }, { name: "Aviación", outfit: "aviacion" }, { name: "Bomberos", outfit: "bomberos" }, ...plan("Construcción", "Mantenimiento industrial", "Programación", "Electrónica")] },
  { id: "comunicacion", name: "Comunicación", careers: [{ name: "Periodismo", outfit: "periodismo" }, ...plan("Comunicación social", "Publicidad", "Relaciones públicas", "Gestión cultural", "Seguridad y salud laboral")] },
];

export const areaOf = (outfit: string): string | undefined => CAREER_AREAS.find((area) => area.careers.some((career) => career.outfit === outfit))?.id;
