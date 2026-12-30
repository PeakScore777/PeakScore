# OmegaX — registro de procedencia y licencias de ilustraciones

> **27 dic 2026, noche:** la clase ya no muestra ninguna de las ilustraciones ajenas de este registro ni la foto de la trinchera. Todo lo que se dibuja es propio (`lib/ai/drawing`). El registro se conserva porque los archivos siguen en el repositorio.

Regla: ningún recurso gráfico externo entra al repositorio sin una fila en este
registro con su licencia **por activo** (no por biblioteca), autor, URL y
modificaciones. Una biblioteca puede mezclar licencias (Bioicons tiene CC0,
CC-BY 3.0/4.0, CC-BY-SA, MIT y BSD en carpetas distintas).

## Recursos incorporados

| Recurso | Origen | Licencia | Atribución |
|---|---|---|---|
| Célula animal y vegetal (`cellStage` en `lib/ai/omegax-science-diagrams.ts`) | Dibujo original de OmegaX, construido con primitivas SVG (elipses y trazos) | Propia del proyecto (sin terceros) | No requerida |
| Paleta de ilustración (`OMEGAX_ILLUSTRATION` en `lib/ai/omegax-palette.ts`) | Original | Propia | No requerida |

**No se incorporó ningún archivo de terceros en esta ronda.**

## Bibliotecas evaluadas

| Biblioteca | Licencia verificada | Decisión | Motivo |
|---|---|---|---|
| Bioicons (`duerrsimon/bioicons`) | Repositorio MIT; íconos por carpeta: CC0 (488 svg), CC-BY-4.0 (885), CC-BY-3.0 (1376), CC-BY-SA-3.0 (4), CC-BY-SA-4.0 (35), MIT (39), BSD (3). CC-BY exige citar ícono, autor y licencia e indicar modificaciones | Solo referencia morfológica | Estilos de autores distintos (gris muy detallado de SwissBioPics, punteado de Servier, azul): no se ven como una misma familia y chocan con la paleta; los SVG pesan 300–550 KB |
| NIH BioArt | Términos: uso libre incl. educativo y comercial; cada entrada trae su propia licencia; pide línea de crédito (colección, fecha, título, `bioart.niaid.nih.gov/bioart/ID`) y conservar la exactitud. No aborda la modificación ni su reutilización dentro de una app | No incorporado | Falta confirmar por entrada si se permite modificar y redistribuir |
| SciDraw | La página indica "CC-BY con DOI"; términos por activo sin verificar | No incorporado | Sin verificación por activo |
| Open Science Art | Términos no publicados en la página consultada; el sitio indica que migró a SciIcons.com y está en construcción | No incorporado | Licencia no comprobable |

## Procedimiento para incorporar un activo

1. Abrir el archivo concreto y anotar su licencia (no la de la colección).
2. Preferir CC0/MIT; con CC-BY, añadir fila aquí y línea de crédito visible en la app.
3. Evitar CC-BY-SA salvo que el proyecto acepte compartir bajo la misma licencia.
4. Reescalar/recolorear a la paleta `OMEGAX_ILLUSTRATION` y declarar la modificación. El volumen (degradado radial blanco→tinta al 14 %) lo pone el renderizador, nunca el activo.
5. Añadir la prueba de colores permitidos para el activo.

## Ronda 27/12: paquete de biología, otras materias y volumen suave

Verificado de nuevo el 27/12/2026 en las páginas oficiales: Bioicons (CC0, CC BY y MIT por icono; la página no explica cuándo exige atribución, hay que mirar cada icono), NIH BioArt (uso libre, incluido el comercial; cada entrada indica su licencia y pide crédito "Illustration from NIAID NIH BioArt Source (bioart.niaid.nih.gov/bioart/ID)"), SciDraw (CC BY 4.0 o CC0 según el dibujo).

**Decisión: ningún activo de terceros incorporado en esta ronda.** Los 14 dibujos de biología (célula animal y vegetal, núcleo, mitocondria, ADN, cromosoma, neurona, membrana, profase, metafase, anafase, telofase, citocinesis animal y vegetal) y las recetas de física, química, matemáticas, sociales y lectura crítica son geometría original escrita en código (`lib/ai/omegax-science-diagrams.ts`). Motivos: (1) cada parte necesita su propio id para animarse, señalarse y rotularse con líneas guía exactas, algo que un SVG ajeno no trae; (2) el estilo (contorno limpio, pastel, volumen suave) debe ser uno solo en las 25 recetas; (3) no hay obligación de atribución. El entorno de ejecución no alcanza esos sitios desde la consola, así que cualquier activo futuro debe descargarse a mano, comprobar su licencia archivo por archivo y seguir el procedimiento de arriba.

## Cinco ilustraciones de referencia pintadas (27/12/2026)

Las ilustraciones pintadas se activan con `request.art` y solo para cinco piezas (`lib/ai/omegax-art.ts`, marcado generado en `lib/ai/omegax-art-markup.ts`). Cada archivo se revisó por separado; no se descargó nada en masa.

| Pieza | Origen | Licencia | Qué se modificó |
|---|---|---|---|
| Célula animal | SwissBioPics, `Animal_cells.svg` (Philippe Le Mercier, SIB Instituto Suizo de Bioinformática) | CC BY 4.0 (declarada dentro del archivo) | Recoloreada por orgánulo (paleta pastel), recortada, ribosomas añadidos, ids `data-part` |
| Célula vegetal | SwissBioPics, `Plant_cells.svg` | CC BY 4.0 | Igual que la anterior; recorte propio |
| Neurona | SwissBioPics, `Neuron_cells.svg` | CC BY 4.0 | Recoloreada, recortada, flecha del impulso y halos de atención añadidos |
| Mitocondria | Servier Medical Art, `mitochondrium-1.svg` (vía Bioicons) | CC BY 3.0 | Recoloreada, ADN mitocondrial y ribosomas añadidos, vista ampliada para no cortar el extremo |
| Metafase | Dibujo original de OmegaX (script propio) | Propia | Cromosomas, cinetocoros, microtúbulos bipolares, centrosomas con centriolos; animación SMIL de congresión |

- La línea de crédito se muestra en la pizarra bajo cada pieza (`omx-sci-credit`), con el texto de atribución y la mención «Recoloreada…» como aviso de cambios.
- Fuentes evaluadas: Bioicons (licencia por icono), NIH BioArt (uso libre, licencia por entrada; el sitio no fue accesible desde el entorno), SciDraw (CC BY 4.0 o CC0 por dibujo). Open Science Art no se pudo verificar y no se usó.
- Estado de la animación: solo la metafase se anima (cromosomas y microtúbulos de cinetocoro por id). Sin movimiento (modo reducido, pruebas, capturas) se muestra el estado final.
- Pendiente: profase, prometafase, anafase, telofase y citocinesis pintadas; esas etapas siguen con el dibujo procedural.

## Escena histórica «Bogotá, 9 de abril de 1948» (28/12/2026)

- **Origen:** ilustración vectorial ORIGINAL de OmegaX, generada por `scripts/art/bogota-1948.py`. No usa ninguna imagen, fotografía, retrato ni recurso de terceros: no hay licencia que revisar.
- **Qué es:** una reconstrucción ilustrativa (siluetas genéricas de multitud, el Capitolio Nacional y la Catedral Primada de la Plaza de Bolívar, un tranvía, un edificio genérico con humo, los cerros orientales). Está marcada en su crédito: «no es una fotografía ni un retrato fiel, y no muestra a personas reales».
- **Retrato de Gaitán:** el panel existe como espacio reservado con una silueta neutra. No se dibujó un rostro: no hay una imagen con licencia disponible en el entorno. Cuando se tenga una (por ejemplo una fotografía de dominio público con la fuente verificada) se sustituye el grupo `retrato`.
- **Contenido histórico verificado en las etiquetas:** IX Conferencia Panamericana (inicia el 30 de marzo de 1948 en Bogotá), asesinato de Gaitán el 9 de abril de 1948, La Violencia (1948–1958), Frente Nacional (desde 1958). No se afirma qué edificio concreto se incendió.
- **Ids estables (`data-part`)**: cielo, cerros, ciudad, capitolio, catedral, plaza, calle, tranvia, multitud, edificios, humo, incendio, retrato, linea, hito-conferencia, hito-asesinato, hito-violencia, hito-frente. 7 capas de construcción; la línea de tiempo es la última (complementaria).
- Regiones (`ART_REGIONS`) medidas en el navegador y validadas por las pruebas de anclaje (`tests/omegax-science-diagrams.test.mjs`).

## Pipeline raster y catálogo de calidad (27/12/2026)

- Cada activo (vectorial o raster) tiene un registro en `lib/ai/omegax-assets.ts` con autor, fuente, licencia **por activo**, atribución y revisión; las pruebas rechazan licencias fuera de CC BY 4.0, CC BY 3.0, CC0 y «Propia (OmegaX)». Una licencia nueva necesita primero una fila en este documento.
- **Ningún archivo raster de terceros se incorporó.** El registro `RASTER_ART` está vacío. Para añadir uno: guardar la fuente en `assets-source/omegax-art/<id>/`, anotar aquí su licencia archivo por archivo, ejecutar `npm run art:raster -- <id>` y añadir su registro al catálogo.
- La escena `bogota-1948` está marcada `fallback`: es geometría propia, no una ilustración editorial.
- Estado de revisión: ningún activo tiene firma de un especialista (`expert: false`).

## Arte 3D propio (28/12/2026)

Láminas (`public/omegax/laminas`) y profesores (`public/omegax/profes`): geometría, texturas y acabado generados por el código de `scripts/arte3d`. No contienen fotografías, modelos descargados, texturas de terceros ni imágenes generadas por IA. Herramientas: Blender como módulo de Python (GPL; la licencia cubre el programa, no lo que se produce con él), NumPy, SciPy, scikit-image, OpenCV y Pillow.

Ojo con la licencia de los **guiones**: la Fundación Blender considera que un script que usa `bpy` y se distribuye debe ser compatible con la GPL. `scripts/arte3d` es una herramienta interna, no se importa desde la aplicación ni se envía al navegador. Si algún día el repositorio se publica, conviene separar esa carpeta y revisarlo.

Las escenas históricas son **reconstrucciones ilustradas**, no documentos. No reproducen una fotografía ni la posición de personas reales. Gaitán aparece de espaldas porque no se inventa su rostro. Las ilustraciones de ciencia están simplificadas y no guardan escala entre orgánulos.
