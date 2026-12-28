# Correcciones del 27 de diciembre: datos, fechas, fórmulas y fuentes

## Regiones naturales de Colombia
- Datos: `public/omegax-maps/LICENSES.md`. Construcción: `scripts/art/build-maps-history.mjs` (la tabla `ECO` dice qué ecorregión va en cada región).
- Criterio: piedemonte andino, y río Guaviare entre Orinoquia y Amazonia. Gómez, J. et al. (2020), *Physiographic and geological setting of the Colombian territory*, Servicio Geológico Colombiano, Publicaciones Geológicas Especiales 35, p. 1–16, doi 10.32685/pub.esp.35.2019.01.
- Decisiones propias: corte a 7,8° N en los bosques Magdalena–Urabá; aguas arriba de San José del Guaviare el límite usa el borde sur del Meta, que sigue el río Guayabero.
- Natural Earth rotula «Guainía» el tramo usado como Guaviare. Comprobación: mediana de 3,0 km (máximo 36,4 km) frente al límite sur de Vichada.
- Áreas resultantes (miles de km²): Amazonía 392, Andina 327, Orinoquía 234, Caribe 117, Pacífica 67. Cubren el 99,8 % del polígono del país.

## Primera Guerra Mundial
| Fecha | Hecho | Días desde el 28 jun 1914 |
|---|---|---:|
| 28 jun 1914 | Asesinato en Sarajevo | 0 |
| 28 jul 1914 | Austria-Hungría declara la guerra a Serbia | 30 |
| 4 ago 1914 | Entra el Reino Unido | 37 |
| 26 ago 1914 | Empieza Tannenberg | 59 |
| 5 nov 1914 | Reino Unido y Francia contra el Imperio otomano | 130 |
| 25 abr 1915 | Desembarco en Galípoli | 301 |
| 23 may 1915 | Italia declara la guerra a Austria-Hungría | 329 |
| 21 feb 1916 | Empieza Verdún | 603 |
| 1 jul 1916 | Empieza el Somme | 734 |
| 8 mar 1917 | Revolución de Febrero (23 feb juliano) | 984 |
| 6 abr 1917 | Entra Estados Unidos | 1013 |
| 7 nov 1917 | Revolución de Octubre (25 oct juliano) | 1228 |
| 3 mar 1918 | Brest-Litovsk | 1344 |
| 11 nov 1918 | Armisticio | 1597 |
| 28 jun 1919 | Tratado de Versalles | 1826 |
| 3 ago 1914 | Italia se declara neutral | 36 |
| 28 ago 1916 | Italia declara la guerra a Alemania | 792 |

- Fórmula: `x = (día − día₀) / (día_final − día₀) × ancho`. Medición en Chromium a 1366×768: eje de 1246 px, error máximo 0,000 px.
- Fuentes: [National WWI Museum](https://theworldwar.org/learn/dates), [Enciclopedia del Holocausto, USHMM](https://encyclopedia.ushmm.org/content/en/article/world-war-i-and-its-aftermath-key-dates), [1914-1918-online](https://encyclopedia.1914-1918-online.net/) (Bulgaria, 14 oct 1915). El día 8 mar 1917 no aparece en las dos primeras; coincide con la conversión del 23 de febrero juliano (+13 días).
- Mapas de 1914 y 1920–1921: provincias actuales de Natural Earth agrupadas por OmegaX. Son aproximados donde una provincia actual quedó partida (Polonia, Schleswig, Memel, Tracia, Besarabia). No son un mapa de archivo.
- **Los frentes son trazados esquemáticos** hechos con ciudades de referencia (coordenadas en el script). No proceden de un atlas militar y necesitan revisión de un historiador.

## Agua
- Ángulo H–O–H 104,5°, enlaces O–H iguales: H en `(±L·sen 52,25°, L·cos 52,25°)`. Dos pares libres en el lado opuesto. Fuente: [Chemistry LibreTexts](https://chem.libretexts.org/). Tamaños de los átomos no a escala.

## Circuito
- Corriente convencional por el cable: + → resistencia → bombillo → interruptor → − (horario en el dibujo). Electrones: sentido contrario.
- Error corregido: la animación movía los electrones en el mismo sentido que la corriente. Medido ahora en navegador: horario y antihorario.

## Mitosis
- Error corregido: al cambiar de etapa el navegador conservaba el contorno de la anterior y la citocinesis se veía ovalada.
- Animal: surco y anillo contráctil de actina y miosina. Vegetal: vesículas de Golgi y placa celular del centro hacia afuera. Fuente: [OpenStax Biology 2e, adaptado en SLCC](https://slcc.pressbooks.pub/collegebiology1/chapter/mitosis/).
- Revisión visual hecha por Claude, no por un biólogo.

## Ronda de la noche del 27 de diciembre
| Tratado | Fecha | País |
|---|---|---|
| Versalles | 28 jun 1919 | Alemania |
| Saint-Germain | 10 sep 1919 | Austria |
| Neuilly | 27 nov 1919 | Bulgaria |
| Trianon | 4 jun 1920 | Hungría |
| Sèvres | 10 ago 1920 | Imperio otomano |
| Lausana (sustituye a Sèvres) | 24 jul 1923 | Turquía |

- Tratados: [National WWI Museum](https://www.theworldwar.org/learn/peace/treaties) (da el día de Versalles, Saint-Germain y Trianon; de Sèvres, el mes; de Lausana, el año) y [Lumen Learning](https://courses.lumenlearning.com/atd-herkimer-worldhistory2/chapter/the-final-treaty/) (Neuilly). Los días de Sèvres y Lausana no se confirmaron en una fuente abierta en esta ronda.
- Italia: [National WWI Museum](https://www.theworldwar.org/explore/italy) (Triple Alianza, neutralidad, 3 y 23 de mayo de 1915), [National Army Museum](https://ww1.nam.ac.uk/?p=197) (23 may 1915), [Ejército italiano](https://www.esercito.difesa.it/en/History/The-Great-War/Pagine/Timeline-of-War-on-the-Italian-front.aspx) (28 ago 1916). Contra el Imperio otomano las fuentes dan 20 o 21 de agosto de 1915: se escribe solo el mes.
- Calendarios: diferencia de 13 días, [MSU, Seventeen Moments in Soviet History](https://soviethistory.msu.edu/1917/new-letters-and-dates/).
- Fotografía: `public/omegax-photos/LICENSES.md`.
