/**
 * Historical people the class may draw. The image model gets the NAME and the looks that portraits and biographies of the time
 * document, so that Bolívar looks like Bolívar in every class. Only people who belong to history (dead for decades): anyone else
 * is drawn as an anonymous figure. An illustration, never a photograph, and nothing here proves the likeness: a person judges it.
 * Only Gaitán's entry was checked against a photograph (Rojas Pinilla's is deliberately minimal: its author could not see his portraits); the others were written from memory and are unverified. A reference photo
 * in referencias-personajes/<id>.png (see omegax-referencias-personajes.ts) overrides all of it: the model copies the face from the photo.
 */
export type Personaje = { id: string; name: string; match: RegExp; looks: string; /** No portrait from life survives: the class must say so. */ imagined?: boolean };
const p = (id: string, name: string, match: RegExp, looks: string, imagined = false): Personaje => ({ id, name, match, looks, ...(imagined ? { imagined } : {}) });
export const PERSONAJES: readonly Personaje[] = [
  p("bolivar", "Simón Bolívar", /(?<!plaza (?:de )?|avenida |ciudad )\bbol[ií]var\b(?! square| plaza| state)|\bel libertador\b/i, "slim wiry man in his late thirties, long narrow tanned face, very high forehead, receding curly black hair, long sideburns, strong arched black eyebrows, deep-set intense dark eyes, long straight nose, thin lips, high-collared dark blue military coat with red facings, gold embroidery and gold epaulettes, white breeches, tall black boots"),
  p("santander", "Francisco de Paula Santander", /\bsantander\b/i, "sturdy upright man of about thirty, oval face, light olive skin, wavy dark chestnut hair combed forward, thick sideburns and a trimmed moustache, calm serious eyes, dark blue military coat with high red collar and gold epaulettes"),
  p("narino", "Antonio Nariño", /\bantonio nari[nñ]o\b/i, "man in his fifties, long clean-shaven face, high forehead, greying hair combed back, thoughtful tired eyes, dark coat over a white high-collared shirt and cravat"),
  p("policarpa", "Policarpa Salavarrieta", /\bpolicarpa\b|\bla pola\b/i, "young woman of about twenty, olive skin, long dark hair in a braid, proud steady gaze, simple long dress of the 1810s and a dark shawl", true),
  p("manuela", "Manuela Sáenz", /\bmanuela s[aá]enz\b/i, "woman in her late twenties, oval face, fair skin, black hair parted in the middle and gathered up, lively dark eyes, high-waisted dress of the 1820s with a sash"),
  p("gaitan", "Jorge Eliécer Gaitán", /\bgait[aá]n\b/i, "lean athletic Colombian man of about forty-five with broad shoulders and a trim waist, long oval face with high defined cheekbones, slim cheeks and a firm narrow jaw, slender neck, light olive-brown mestizo skin, tall forehead, thick black hair combed straight back with a clean widow's peak, straight dark eyebrows, deep-set dark eyes with heavy eyelids, long straight nose, thin firm lips, clean-shaven, fitted double-breasted dark grey 1940s suit with wide peak lapels, white pocket square, white shirt and a narrow dark tie"),
  p("rojas-pinilla", "Gustavo Rojas Pinilla", /\brojas pinilla\b/i, "Colombian army lieutenant general of about fifty-three, sturdy build, broad full face, short dark hair combed back, dark olive dress uniform with a peaked cap with gold braid, gold shoulder boards and ribbons on the chest"),
  p("uribe-uribe", "Rafael Uribe Uribe", /\buribe uribe\b/i, "slender man in his fifties, narrow face, receding short grey hair, large upturned moustache with pointed ends, sharp eyes, dark three-piece suit of the 1910s"),
  p("quesada", "Gonzalo Jiménez de Quesada", /\bjim[eé]nez de quesada\b/i, "Spanish man of about thirty, long bearded face, dark trimmed beard, steel morion helmet or dark cap, breastplate over a sixteenth-century doublet", true),
  p("colon", "Cristóbal Colón", /\bcrist[oó]bal col[oó]n\b|\bcolumbus\b/i, "tall man in his forties, long clean-shaven ruddy face, light eyes, greying reddish hair to the neck, dark cap and long fifteenth-century cloak", true),
  p("napoleon", "Napoleon Bonaparte", /\bnapole[oó]n\b/i, "man in his thirties, pale rounded face, short straight brown hair brushed onto the forehead, grey eyes, straight nose, black bicorne hat worn sideways, dark green chasseur uniform with white waistcoat, grey overcoat"),
  p("francisco-fernando", "Archduke Franz Ferdinand", /\bfrancisco fernando\b|\bfranz ferdinand\b/i, "stout man of fifty, full face, large upturned dark moustache, very short hair, pale blue military tunic with a gold collar and a hat with green plumes"),
  p("lenin", "Vladimir Lenin", /\blenin\b/i, "stocky man in his late forties, bald high forehead, reddish-brown moustache and short pointed beard, narrow lively eyes, dark three-piece suit and tie, flat worker's cap"),
  p("marx", "Karl Marx", /\bkarl marx\b|\bcarlos marx\b/i, "broad man in his fifties, huge bushy grey hair and beard with a darker moustache, dark eyes, black Victorian frock coat"),
  p("gandhi", "Mahatma Gandhi", /\bgandhi\b/i, "thin elderly Indian man, shaved head, small round wire glasses, grey moustache, gentle smile, white homespun cloth over one shoulder, walking staff"),
  p("moctezuma", "Moctezuma II", /\bmo(?:c|k)?te[cz]uma\b/i, "Mexica man of about forty, brown skin, black hair to the ears, thin beard, green feather headdress, turquoise diadem, embroidered cotton cloak", true),
];
/** The people a scene names, at most two (more and the model mixes their faces). */
export const personajesEn = (text: string): Personaje[] => PERSONAJES.filter((q) => q.match.test(text.normalize("NFC"))).slice(0, 2);
export const personajesClause = (list: readonly Personaje[]): string => list.map((q) => `${q.name}, historical figure drawn true to his documented portraits: ${q.looks}.`.replace(/his documented/, /woman/.test(q.looks) ? "her documented" : "his documented")).join(" ");
/** What the board writes under a picture of a real person: only when no portrait of him exists, because then it is a fact the student must know. */
export const personajesCredit = (list: readonly Personaje[]): string => (!list.length ? "" : list.some((q) => q.imagined) ? "Ilustración. No se conserva un retrato hecho en vida: el rostro es imaginado." : "");

/** One look for every history class, the recipe Studdy writes on its own board: soft digital watercolour over simple line art, muted tones, paper texture. Same words as scripts/ilustraciones/catalogo.mjs. */
const HISTORY_LOOK = "Soft digital watercolor illustration with simple fine line art and storybook cartoon character design, muted desaturated colors, visible paper texture, watercolor edge effect on the figures, expressive individual faces with believable proportions";
/** A scene (a street, a crowd, a battle): wide establishing shot, period clothing, hazy nebulous background. The recipe of Studdy's own board. */
export const OMEGAX_HISTORY_SCENE_STYLE = HISTORY_LOOK + ", cinematic high-contrast light, wide establishing shot with period clothing and vehicles, hazy nebulous background that fades into the paper at the edges";
/** One figure alone (a portrait): plain white background, like a sticker. */
export const OMEGAX_HISTORY_SUBJECT_STYLE = HISTORY_LOOK + ", a single figure standing on a plain white background with a soft shadow at the feet";
export const OMEGAX_HISTORY_STYLE = OMEGAX_HISTORY_SCENE_STYLE;
const HISTORY = /\b(histor\w*|war|guerra|revolution|revoluci[oó]n|battle|batalla|independen\w+|colonial|colonia|conquest|conquista|empire|imperio|medieval|ancient|bogotazo|trench|treaty|congress of|(?:1[0-8]\d\d|19[0-8]\d)s?|(?:1[0-9]|sixteenth|seventeenth|eighteenth|nineteenth)(?:th)?[- ]century)\b/i;
export const isHistoryScene = (scene: string): boolean => personajesEn(scene).length > 0 || HISTORY.test(scene);
