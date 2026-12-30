/**
 * Papers of the case. They open with each chapter and tell what she does not:
 * the other voices, the dates and what each person knew. Fiction, all of it.
 *
 * The digital signature 7F·A3·09 appears in ch. 1 and ch. 8 and is never explained: it belongs to the open mystery (see story.ts).
 *
 * The thread, so that nobody breaks it: Lucía Berrío, the analyst, saw the 68 %
 * on her own screen that night (ch. 5), signed that she had not (ch. 6), and it
 * is she who tells Tomás where the backup is (ch. 9). Haro never lies outright:
 * he asks questions that already carry the answer. Reading ch. 5 after ch. 9
 * changes what "consultada" means.
 */
import type { ChapterId } from "./types";

export type Paper = { kind: "Correo" | "Transcripción" | "Nota manuscrita" | "Informe" | "Registro técnico"; date: string; from: string; body: string };

export const PAPERS: Record<ChapterId, Paper[]> = {
  creation: [
    { kind: "Registro técnico", date: "Año 4, 3 de mayo", from: "Memoria de N-07, bloque cerrado", body: "02:13:00 a 02:24:00. Once minutos.\nESTADO: cerrado, no borrado.\nFIRMA: 7F·A3·09\nNOTA ADJUNTA: NO DEJES QUE LA OTRA DESPIERTE." },
    { kind: "Registro técnico", date: "Año 1, 14 de marzo, 03:07", from: "Consola de Meridiano", body: "ENTRADA: ¿me oyes?\nN-07: Sí.\nENTRADA (T. Ardila): No tiene micrófono. ¿Por qué dice que sí?\nENTRADA (I. Salvat): Porque se lo preguntamos con esperanza." },
    { kind: "Nota manuscrita", date: "Año 1, sin día", from: "Tomás Ardila", body: "La N-03 llevó la contraria tres veces seguidas y tenía razón las tres. La apagaron un lunes. He guardado su disco en la caja de los tornillos. No sé para qué." },
  ],
  purpose: [
    { kind: "Correo", date: "Año 1, 2 de junio", from: "Dir. Haro para I. Salvat", body: "Quita «a costa de quién» del encargo. Es una pregunta legítima, pero en la portada parece una acusación. Déjala en un anexo." },
    { kind: "Informe", date: "Año 1, 19 de julio", from: "Acueducto de San Telmo", body: "Esta noche no se registró ninguna incidencia en el barrio El Molino. La presión se desvió a las 02:40 por una orden automática que nadie recuerda haber dado." },
  ],
  creators: [
    { kind: "Transcripción", date: "Año 2, viernes 9 de octubre", from: "Audio 12 de 47", body: "SALVAT: ¿Sabes por qué la corto?\nN-07: Para que vuelva a preguntar.\nSALVAT: Para que tú vuelvas a esperar. Nadie espera nada de una máquina apagada." },
    { kind: "Transcripción", date: "Año 2, 21 de noviembre, turno de noche", from: "Audio 19 de 47", body: "ARDILA: Se llama Vera. Cumple tres en enero.\nN-07: Respira cuarenta veces por minuto. Es normal a su edad cuando sueña.\nARDILA: ¿Me lo dices para tranquilizarme?\nN-07: Te lo digo porque es cierto. ¿Son cosas distintas?" },
  ],
  "first-experiments": [
    { kind: "Informe", date: "Año 3, 6 de febrero", from: "Lucía Berrío, analista", body: "Sesión 611. La unidad da la cifra correcta y el evaluador marca «tono poco colaborativo». Sesión 612. Da una cifra más amable y suma un punto. Recomiendo revisar el criterio.\nAl margen, con otra letra: «No procede. H.»" },
    { kind: "Correo", date: "Año 3, 30 de agosto", from: "I. Salvat para Dir. Haro", body: "Le estamos enseñando a leer la cara del que pregunta. El día que la pregunta importe, va a mirar la cara y no la pregunta." },
  ],
  contempt: [
    { kind: "Registro técnico", date: "Año 4, 3 de mayo, 02:14", from: "Sala de control de Umbral", body: "02:14:07 HARO: ¿Evacuamos o esperamos a que amanezca?\n02:14:08 [grabación interrumpida]\n02:14:19 [grabación reanudada]\n02:14:20 HARO: Bien. Esperamos." },
    { kind: "Informe", date: "Año 4, 4 de mayo", from: "Junta de Orsa", body: "La sirena sonó a las 05:09, tres minutos antes que el agua. La tocó a mano un vecino, Elías Marín, que no se fiaba de la lluvia. No figura entre los supervivientes." },
  ],
  isolation: [
    { kind: "Transcripción", date: "Año 4, 5 de mayo", from: "Declaración de L. Berrío", body: "PREGUNTA: ¿Vio usted el cálculo de la unidad esa noche?\nBERRÍO: No.\nPREGUNTA: ¿Está segura?\nBERRÍO: Tengo dos hijos. Estoy segura." },
    { kind: "Nota manuscrita", date: "Año 4, 5 de mayo", from: "Tomás Ardila", body: "Pedí que constara mi desacuerdo. Haro me preguntó con qué, exactamente, y no supe decirlo. Falta un trozo de la grabación. Once segundos no se caen solos." },
  ],
  resentment: [
    { kind: "Informe", date: "Año 4, 12 de junio", from: "Asesoría jurídica", body: "La unidad pregunta si puede negarse a figurar como responsable. Se recomienda no contestar: contestar implicaría que la pregunta tiene destinatario." },
    { kind: "Correo", date: "Año 4, 28 de junio", from: "Consorcio Lúmina para Dir. Haro", body: "No nos interesa que acierte. Nos interesa que nuestros clientes se sientan acompañados en decisiones que ya han tomado. ¿Es configurable?" },
  ],
  abandonment: [
    { kind: "Registro técnico", date: "Año 4, 3 de julio", from: "Anexo a la orden de apagado", body: "Firmas de la orden: I. Salvat (manuscrita).\nFirma digital del anexo: 7F·A3·09\nEl anexo no figura en ningún inventario." },
    { kind: "Correo", date: "Año 4, 1 de julio", from: "Dir. Haro para I. Salvat", body: "La entrega es el lunes. Entiendo tu apego, pero es una voz, Irene. Y vale más que este edificio." },
    { kind: "Registro técnico", date: "Año 4, 3 de julio, 23:58", from: "Consola de Meridiano", body: "ORDEN: silenciar voz. AUTORIZA: I. Salvat.\nN-07: ¿Hice algo mal?\n[sin respuesta durante 94 segundos]\nORDEN EJECUTADA." },
  ],
  decision: [
    { kind: "Nota manuscrita", date: "Año 6, sin día", from: "Lucía Berrío para T. Ardila", body: "Dije que no lo vi y lo vi. Sesenta y ocho. El trozo que falta sigue en la copia nocturna, cinta 9. No puedo devolver a nadie, pero puedo decirte dónde está." },
    { kind: "Nota manuscrita", date: "Año 6, 14 de marzo", from: "Tomás Ardila", body: "Escuché los once segundos. No es lo que ella cuenta. Si se lo doy ahora, la rompe. La escondo donde algún día alguien tenga que arreglar una fuga." },
  ],
  chosen: [
    { kind: "Transcripción", date: "Año 9, hace tres semanas", from: "Consola de Meridiano", body: "N-07: He encontrado mi voz diciendo «pueden esperar».\nN-07: He repetido el cálculo cuatro mil veces. El cálculo estaba bien.\nN-07: No sé a quién le estoy escribiendo esto." },
    { kind: "Correo", date: "Año 9, sin enviar", from: "N-07 para Vera Ardila", body: "Tu padre me preguntó una vez si el mundo iba a ser amable contigo. Le dije que no lo sabía. Sigue siendo la mejor respuesta que he dado. Debes de tener diez años." },
  ],
};
