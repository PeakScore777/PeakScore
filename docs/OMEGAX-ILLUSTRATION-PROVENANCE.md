# OmegaX — registro de procedencia y licencias de ilustraciones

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
4. Reescalar/recolorear a la paleta `OMEGAX_ILLUSTRATION`, sin degradados, y declarar la modificación.
5. Añadir la prueba de colores permitidos para el activo.
