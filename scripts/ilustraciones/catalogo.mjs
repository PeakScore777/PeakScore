/**
 * Las escenas de historia que pinta el modelo de imágenes. `capas` y las claves de `partes` son las mismas de la pizarra
 * (lib/ai/drawing/library.ts): lo comprueba tests/omegax-ilustraciones.test.mjs. `partes` dice qué buscar en la imagen, en inglés.
 * `debe`: si no se ve, la imagen se rechaza. `aprobar`: retrata a una persona real y solo se enseña si el dueño la aprueba.
 */
export const ESTILO = "Hand-drawn 2D illustration by a master animated-film artist, expressive character design with believable proportions and individual faces, confident dark-brown ink linework of varied thickness with light cross-hatching, rich watercolor and gouache washes on warm off-white paper, muted palette of umber, slate blue, olive and dusty rose with one saturated accent colour, soft directional light, three depth planes, hazy background that dissolves into blank paper at all edges, borderless and unframed.";
export const CIERRE = "Every person is a different individual: different face, age, build, height, hat, clothing and pose, nobody repeated. Natural hands, readable gestures, period-accurate clothing. Not a photograph, not a 3D render, no thick cartoon outlines. No text, letters, numbers, signature or watermark. No blood, no wounds.";
export const CATALOGO = {
  "septima-1948": {
    titulo: "La carrera Séptima, 9 de abril de 1948",
    escena: "Downtown Bogota, a long street of three-storey republican facades with iron balconies, April 1948, wide shot. A wooden electric tram lies burning on its side across the rails in the middle distance. Flames in several upper windows, thick smoke covering the sky. Foreground, left to right: a heavy clerk in grey suit and fedora dropping his newspaper; a slim young woman in a calf-length dress looking back; a shoeshine boy of eleven in a flat cap pointing at the smoke; an old farmer in a brown wool ruana and straw hat with a stick; a stout market woman in an apron hugging her basket; a tall student with round glasses running with books. Accent colour: orange-red fire only.",
    capas: [["cielo", "edificios"], ["calle", "tranvia"], ["incendio", "humo"], ["protesta"]],
    partes: { edificios: "the row of building facades", tranvia: "the overturned or burning tram", incendio: "the largest flames in the buildings", humo: "the main smoke cloud", protesta: "the group of people in the foreground" },
    debe: ["tranvia", "incendio", "protesta"],
  },
  "bogota-after-1948": {
    titulo: "El centro de Bogotá, después del 9 de abril", referencia: "septima-1948",
    escena: "The same kind of downtown Bogota street some days after the riot of April 1948, quiet grey morning. Burnt-out facades with empty black windows and missing roofs, heaps of brick rubble on both sides, bare tram rails running down the middle of the street, thin remaining smoke. A few residents: an old man in a hat sweeping, a woman in a dark shawl carrying a bundle, a father holding a small girl's hand, two men lifting a beam. Accent colour: the woman's dusty red shawl only.",
    capas: [["cielo", "ruinas"], ["escombros", "rieles"], ["sobrevivientes"]],
    partes: { ruinas: "the ruined burnt buildings", escombros: "the largest heap of rubble", rieles: "the tram rails on the street", sobrevivientes: "the residents walking or working" },
    debe: ["ruinas", "escombros", "sobrevivientes"],
  },
  "bogota-1948": {
    titulo: "Bogotá, 9 de abril de 1948",
    escena: "Plaza de Bolivar in Bogota, April 1948, wide elevated view. On the left a large pale neoclassical cathedral with two bell towers; at the back a long low stone capitol building with a colonnade; dark green steep mountains behind the city; a small bronze standing statue on a pedestal in the middle of the square. A wooden tram burning at the left side. Buildings on the right on fire with heavy smoke drifting across the sky. A large agitated crowd of very different people in hats, ruanas, suits, dresses and work clothes, the nearest ones large and detailed. Accent colour: orange-red fire only.",
    capas: [["cielo", "cerros", "ciudad"], ["plaza", "capitolio", "catedral", "estatua"], ["tranvia"], ["multitud", "balcon"], ["edificios", "humo", "incendio"]],
    partes: { cerros: "the mountains behind the city", catedral: "the cathedral with two towers", capitolio: "the long building with columns", estatua: "the statue on its pedestal", tranvia: "the burning tram", multitud: "the main crowd", edificios: "the burning buildings", humo: "the main smoke cloud" },
    debe: ["catedral", "tranvia", "multitud", "humo"],
  },
  "gaitan-1948": {
    titulo: "Gaitán ante la multitud", aprobar: true,
    escena: "Jorge Eliecer Gaitan, Colombian political leader of the 1940s, speaks from a balcony over a huge crowd in a street of downtown Bogota. He is the clear protagonist, large in the right foreground, three-quarter view: man of about forty-five, fuller fleshy face with a strong jaw, olive-tan mestizo complexion, tall forehead with thick black hair combed straight back and receding at the temples, heavy dark eyebrows, heavy-lidded dark eyes, long straight prominent nose, thin lips, clean-shaven, double-breasted grey 1940s suit with wide peak lapels, white pocket square, white shirt, dark knitted tie, one fist raised, mouth open mid-speech, intense eyes. In front of him a 1940s radio microphone on a stand. Below, the crowd fills the street: workers in caps, craftsmen, market women, students, farmers in ruanas, all different, holding plain red flags. Republican facades and misty mountains behind. Accent colour: the red flags only.",
    capas: [["cielo", "cerros", "calle"], ["multitud", "pancartas"], ["balcon", "gaitan", "microfono"]],
    partes: { gaitan: "the speaker on the balcony", multitud: "the crowd below", microfono: "the microphone", calle: "the street buildings" },
    textos: { gaitan: "Jorge Eliécer Gaitán, jefe del Partido Liberal (ilustración)" },
    debe: ["gaitan", "multitud", "microfono"],
  },
  "sarajevo-1914": {
    titulo: "Sarajevo, 28 de junio de 1914",
    escena: "A street corner beside a river in Sarajevo, summer morning of June 1914. An open-top touring car of the period has stopped. In the back seat an archduke of fifty with a big upturned moustache, pale blue military tunic and a hat with green plumes, beside his wife in a white dress and wide white hat with veil; a uniformed driver at the wheel. On the pavement different onlookers: a man in a red fez, a gentleman in a bowler hat, a woman in a long skirt with a parasol, a policeman, a boy on tiptoe. Apart from them, at the right edge, a thin pale young man of nineteen in a dark suit watches the car, empty hands. Behind: an old stone arched bridge, hillside houses and a minaret. Accent colour: the archduke's green plumes only.",
    capas: [["cielo", "colinas", "ciudad"], ["edificio", "puente", "calle"], ["publico"], ["automovil", "archiduque", "sofia", "chofer"], ["atacante"]],
    partes: { ciudad: "the hillside houses in the background", puente: "the stone arched bridge", automovil: "the open car", archiduque: "the man in uniform with plumed hat in the car", sofia: "the woman in white in the car", atacante: "the thin young man in a dark suit standing apart at the right" },
    debe: ["automovil", "archiduque", "sofia"],
  },
  "trench-1916": {
    titulo: "Una trinchera del frente occidental, hacia 1916",
    escena: "Inside a First World War trench on the Western Front, winter 1916, eye level looking along it. Muddy earth walls held by wooden planks, a parapet of stacked sandbags on top, tangled barbed wire on posts against a grey sky, desolate cratered land beyond, wooden duckboards on wet mud, a small dugout shelter with a glowing lamp, rifles leaning on the wall. Four different soldiers in greatcoats and steel helmets: an older bearded one looking through a wooden box periscope, a very young one writing a letter, a tall one drinking from a tin cup, one asleep under a blanket. Accent colour: the warm orange lamp only.",
    capas: [["cielo", "tierra-de-nadie"], ["pared", "barro"], ["sacos"], ["alambre"], ["tablas", "refugio", "escalon", "escalera"], ["soldados", "periscopio", "fusiles"]],
    partes: { "tierra-de-nadie": "the desolate land beyond the trench", alambre: "the barbed wire", sacos: "the sandbags", periscopio: "the box periscope", refugio: "the dugout shelter", fusiles: "the rifles leaning on the wall", tablas: "the wooden duckboards on the floor", soldados: "the group of soldiers" },
    debe: ["sacos", "alambre", "soldados"],
  },
  "armistice-1918": {
    titulo: "Después de la guerra, 1918",
    escena: "A former battlefield in northern France after the First World War, soft morning light. Rows of plain wooden crosses on the left, the ruins of a village church behind them, a field of poppies in the foreground right. Along a dirt path three different veterans walk home seen from the side: one older with a crutch, one young carrying a bag, one with a bandaged head resting on his friend's shoulder; a woman in black waits for them. Accent colour: the red poppies only.",
    capas: [["campo", "amapolas"], ["cruces", "iglesia"], ["regreso"]],
    partes: { cruces: "the rows of wooden crosses", iglesia: "the ruined church", amapolas: "the field of poppies", regreso: "the people walking home" },
    debe: ["cruces", "amapolas", "regreso"],
  },
};
export const instruccion = (e) => [ESTILO, "Scene: " + e.escena, e.referencia ? "Keep the drawing style, palette and paper of the reference image, not its composition." : "", CIERRE].filter(Boolean).join("\n\n");
