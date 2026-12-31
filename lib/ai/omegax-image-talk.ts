/**
 * The teacher and the pictures: she never says "look at this picture" over an empty board. A line that points at a picture waits
 * for it; if the picture failed, what she says is the truth, once. Pure, tested.
 */
const plain = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const POINTS = /\b(?:mir[ae]n?|miremos|fijate|fijense|fijemonos|observ[ae]n?|observemos|veamos|vean)\b.*\b(?:imagen|ilustracion|dibujo|escena|retrato|rostro|cara|cuadro)\b|\b(?:en|sobre) (?:la|esta|el|este) (?:imagen|ilustracion|dibujo|escena|retrato)\b|\b(?:esta|este|aqui (?:esta|tienen|tienes)) (?:la |el |una |un )?(?:imagen|ilustracion|dibujo|escena|retrato)\b|\bvamos a (?:ilustrar|dibujar|ver (?:el rostro|la cara|la escena|el dibujo))\b|\b(?:aqui|ahi|ahora) (?:lo|la|te lo|te la) (?:dibujo|pinto|ilustro)\b|\bbelleza de escena\b/;

/** The line only makes sense with the picture in front of the student. */
export const pointsAtPicture = (line: string): boolean => POINTS.test(plain(line));

export const pictureFailedLine = (quota: boolean): string => quota
  ? "Hoy se acabaron las ilustraciones gratis, así que te lo cuento con palabras."
  : "La ilustración no salió esta vez, así que te lo cuento con palabras.";

/** Why there is no picture, in the student's words. Codes, providers and references stay in the console. */
export type PictureFailure = "quota" | "subject" | "connection" | "other";
export const failedPictureText = (failure: PictureFailure | undefined): string => failure === "quota" ? "por hoy se acabaron los dibujos; seguimos con palabras y esquemas."
  : failure === "subject" ? "para dibujarla necesito saber de qué área es la clase."
  : failure === "connection" ? "se cortó la conexión mientras la dibujaba." : "seguimos con la explicación y un esquema.";
