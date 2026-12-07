import { Behavior, Type, type Tool } from "@google/genai";

export const ORBY_LIVE_KNOWLEDGE_TOOLS: Tool[] = [
  {
    functionDeclarations: [
      {
        name: "render_orby_teaching_board",
        behavior: Behavior.NON_BLOCKING,
        description: "Creates and updates the cumulative visual whiteboard DURING the spoken Saber 11 lesson. For every substantive new class, FIRST speak one complete natural sentence that states the central idea. Never make a board tool call the first model output. AFTER that first spoken sentence, make the first board call immediately; IMMEDIATELY call this tool with the first real visual plus one concise note. Never leave the opening sheet empty or text-only while the teacher keeps talking. The first stage should show only what has already been spoken; never reveal future phases. After the first visual, ask one natural diagnostic question about what the student knows or predicts, then wait for the real answer before deciding how deeply to explain the basics. For each later teaching beat, add one meaningful note and its matching visual before explaining it; aim for 3–6 cumulative updates on a multi-step lesson, max 8 per student turn. Every call must contain the FULL cumulative board, preserve all prior blocks/visuals and stable IDs, and never bundle multiple board calls in one functionCalls event. Include spokenCue when possible: an exact 3–12-word phrase copied verbatim from the assistant audio; never invent or paraphrase it. VISUAL QUALITY: prefer purpose-built native visual types before sketch: cell-division for mitosis/meiosis, cell for cell anatomy, dna for DNA, molecule for molecules, punnett for inheritance, graph for quantitative data, circuit for circuits, organ-system/neuron/physiology-process for those subjects. Use a typed diagram with 3–7 nodes and causal labels for conceptual relationships. For other complex scientific illustrations use vector-illustration with coherent smooth contours, layered fills, distinct internal structures, consistent proportions and 6–12 concise Spanish labels; do not send a few arbitrary circles as a drawing. Use sketch only for small freehand marks, arrows and underlines, not as the main scientific illustration. Encircle the key term with a blue circle or underline it in blue, and explain it orally immediately after it appears. Keep labels attached to the exact structure, visuals large and legible, and each note near the visual it explains. When the next stage becomes active, focus that exact element or internal target with apply_orby_board_action; clear focus before moving on. Keep one continuous whiteboard, not cards or a grid. Preserve stable IDs and previous ink. For version 2 use one 16:9 sheet; use version 3 with 2–12 continuous 16:9 sheets only when needed. Each block and visual must be referenced exactly once in layout. Keep positions inside 0–100, do not overlap unrelated content, and never invent anatomy, data, chemistry or unsupported relationships. AI-FIRST detailed scientific SVG scene graph: choose the native scientific visual when it faithfully models the concept; otherwise create a precise SVG scene graph with coherent contours and internal structures. AI-FIRST FALLBACK POLICY: if an image model is unavailable, use a carefully structured vector illustration rather than arbitrary sketches. Nunca reduzcas una célula u organelo a círculos o manchas genéricas. Do NOT request visualBankKeys in a live classroom. A missing drawing is preferable to a misleading or low-quality illustration. The client animates only newly mounted strokes; preserve stable IDs for unchanged strokes. Use natural freehand pen strokes for concise notes and annotations. Keep coordinate ranges aligned with the board validator: diagram nodes 5–95; vector origin 10–90. For manual sketches, append 2–5 new strokes per update and retain all earlier strokes. Coordinate ranges: diagram nodes 5–95; vector origin 10–90. A blue circle must visibly enclose the key term, result or scientific structure being explained.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            version: { type: Type.NUMBER, description: "1 for text-only, 2 for one spatial sheet, 3 for a multi-sheet lesson." },
            title: { type: Type.STRING, description: "Short Spanish title, at most 100 characters." },
            spokenCue: { type: Type.STRING, description: "Optional exact 3–12-word phrase copied verbatim from this assistant turn. The cumulative board snapshot is revealed only when the audio-clock subtitle index reaches the end of this phrase. Never paraphrase or invent it; omit when no exact spoken phrase is available." },
            blocks: {
              type: Type.ARRAY,
              description: "Ordered text blocks. v1/v2 allow up to 8; v3 allows up to 24 across all pages.",
              maxItems: "24",
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING, description: "One of heading, text, formula, step, callout." },
                  text: { type: Type.STRING, description: "Concise Spanish content." },
                  label: { type: Type.STRING, description: "Short step label when type is step." },
                },
                required: ["type", "text"],
              },
            },
            layout: {
              type: Type.OBJECT,
              description: "Spatial composition for version 2 (one sheet) or version 3 (2–12 vertically chained 16:9 regions). Every block and visual must be referenced exactly once across the whole class.",
              properties: {
                aspectRatio: { type: Type.STRING, format: "enum", enum: ["16:9"], description: "Must be exactly 16:9." },
                pageCount: { type: Type.NUMBER, format: "int32", minimum: 2, maximum: 12, description: "Required for version 3 only; number of consecutive 16:9 regions in the continuous class canvas." },
                elements: {
                  type: Type.ARRAY,
                  minItems: "1",
                  maxItems: "32",
                  description: "Ordered spatial stages. Every block/visual appears once. v2 has one page; v3 uses page 0..pageCount-1, maximum 12 elements on each page, 32 elements total.",
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING, minLength: "1", maxLength: "24", pattern: "^[a-zA-Z0-9_-]+$", description: "Stable unique element ID, preserved across snapshots." },
                      sequence: { type: Type.NUMBER, format: "int32", minimum: 1, maximum: 1000, description: "Strictly increasing positive integer teaching order; preserve surviving values when a stage is removed and never renumber existing elements." },
                      kind: { type: Type.STRING, format: "enum", enum: ["block", "visual"], description: "Exactly block or visual." },
                      index: { type: Type.NUMBER, format: "int32", minimum: 0, maximum: 23, description: "Zero-based index into blocks[] or visuals[] according to kind." },
                      page: { type: Type.NUMBER, format: "int32", minimum: 0, maximum: 11, description: "Required for version 3 only; zero-based region this element belongs to." },
                      x: { type: Type.NUMBER, minimum: 0, maximum: 100, description: "Left position from 0 to 100." },
                      y: { type: Type.NUMBER, minimum: 0, maximum: 100, description: "Top position from 0 to 100." },
                      width: { type: Type.NUMBER, minimum: 8, maximum: 100, description: "Width from 8 to 100; x + width cannot exceed 100." },
                      height: { type: Type.NUMBER, minimum: 8, maximum: 100, description: "Height from 8 to 100; y + height cannot exceed 100." },
                    },
                    required: ["id", "sequence", "kind", "index", "x", "y", "width", "height"],
                  },
                },
              },
              required: ["aspectRatio", "elements"],
            },
            visuals: {
              type: Type.ARRAY,
              description: "Optional typed visual primitives. v1/v2 allow up to four; v3 allows up to eight across all pages. Include only when materially useful.",
              maxItems: "8",
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING, description: "Exact lowercase type: sketch | vector-illustration | annotation | diagram | graph | vectors | table | timeline | molecule | circuit | cell | dna | punnett | cell-division | organ-system | neuron | physiology-process | image. Use image only with a path returned by generate_orby_teaching_image." },
                  title: { type: Type.STRING },
                  src: { type: Type.STRING, description: "For image only: exact private same-origin path returned by generate_orby_teaching_image, such as /api/orby/images?path=...; never invent or modify it." },
                  alt: { type: Type.STRING, description: "For image only: concise Spanish description of the educational illustration." },
                  caption: { type: Type.STRING, description: "For image only: optional concise explanation of what the illustration represents." },
                  mark: { type: Type.STRING, description: "For annotation: circle, underline, arrow or bracket." },
                  tone: { type: Type.STRING, description: "For annotation: blue, red, accent, success or muted." },
                  label: { type: Type.STRING, description: "Optional concise annotation label." },
                  nodes: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: {
                    id: { type: Type.STRING }, label: { type: Type.STRING }, x: { type: Type.NUMBER }, y: { type: Type.NUMBER },
                  }, required: ["id", "label", "x", "y"] } },
                  edges: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: {
                    from: { type: Type.STRING }, to: { type: Type.STRING }, label: { type: Type.STRING },
                  }, required: ["from", "to"] } },
                  xLabel: { type: Type.STRING }, yLabel: { type: Type.STRING },
                  xMin: { type: Type.NUMBER }, xMax: { type: Type.NUMBER },
                  yMin: { type: Type.NUMBER }, yMax: { type: Type.NUMBER },
                  points: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: {
                    x: { type: Type.NUMBER }, y: { type: Type.NUMBER }, label: { type: Type.STRING },
                  }, required: ["x", "y"] } },
                  kind: { type: Type.STRING, description: "line or scatter." },
                  origin: { type: Type.OBJECT, properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER } }, required: ["x", "y"] },
                  vectors: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: {
                    label: { type: Type.STRING }, dx: { type: Type.NUMBER }, dy: { type: Type.NUMBER },
                  }, required: ["label", "dx", "dy"] } },
                  headers: { type: Type.ARRAY, items: { type: Type.STRING } },
                  rows: { type: Type.ARRAY, items: { type: Type.ARRAY, items: { type: Type.STRING } } },
                  events: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: {
                    label: { type: Type.STRING }, detail: { type: Type.STRING }, position: { type: Type.NUMBER },
                  }, required: ["label", "position"] } },
                  shapes: { type: Type.ARRAY, maxItems: "40", description: "For vector-illustration: safe SVG scene graph rendered by PeakScore, never raw SVG/HTML. Use 1–40 shapes; prefer smooth cubic paths for organic scientific illustrations. Coordinates are 0–100. Kinds: path, circle, ellipse, line, polygon. Paths use commands M/L with x,y; C with x1,y1,x2,y2,x,y; Q with x1,y1,x,y; or Z. Fill is none or one of ink, blue, red, orange, green, yellow, teal, purple, muted, white. Stroke uses the same palette except none. Stroke width 0.35–4, opacity 0.1–1.", items: { type: Type.OBJECT, properties: {
                    id: { type: Type.STRING, minLength: "1", maxLength: "24", pattern: "^[a-zA-Z0-9_-]+$", description: "Stable unique shape ID preserved in every cumulative snapshot." },
                    kind: { type: Type.STRING, enum: ["path", "circle", "ellipse", "line", "polygon"] },
                    commands: { type: Type.ARRAY, maxItems: "32", items: { type: Type.OBJECT, properties: {
                      op: { type: Type.STRING, enum: ["M", "L", "C", "Q", "Z"] },
                      x: { type: Type.NUMBER }, y: { type: Type.NUMBER },
                      x1: { type: Type.NUMBER }, y1: { type: Type.NUMBER },
                      x2: { type: Type.NUMBER }, y2: { type: Type.NUMBER },
                    }, required: ["op"] } },
                    cx: { type: Type.NUMBER }, cy: { type: Type.NUMBER }, r: { type: Type.NUMBER },
                    rx: { type: Type.NUMBER }, ry: { type: Type.NUMBER },
                    x1: { type: Type.NUMBER }, y1: { type: Type.NUMBER }, x2: { type: Type.NUMBER }, y2: { type: Type.NUMBER },
                    points: { type: Type.ARRAY, maxItems: "32", items: { type: Type.OBJECT, properties: { x: { type: Type.NUMBER }, y: { type: Type.NUMBER } }, required: ["x", "y"] } },
                    fill: { type: Type.STRING, enum: ["none", "ink", "blue", "red", "orange", "green", "yellow", "teal", "purple", "muted", "white"] },
                    stroke: { type: Type.STRING, enum: ["ink", "blue", "red", "orange", "green", "yellow", "teal", "purple", "muted", "white"] },
                    strokeWidth: { type: Type.NUMBER }, opacity: { type: Type.NUMBER },
                  }, required: ["id", "kind"] } },
                  labels: { type: Type.ARRAY, maxItems: "18", description: "Optional short Spanish labels; PeakScore renders them as real SVG text. vector-illustration: x, y, text, tone, anchor. image: copy exactly the labels (text + region) returned by generate_orby_teaching_image; never invent regions.", items: { type: Type.OBJECT, properties: {
                    x: { type: Type.NUMBER }, y: { type: Type.NUMBER }, text: { type: Type.STRING },
                    tone: { type: Type.STRING, enum: ["ink", "blue", "red", "orange", "green", "yellow", "teal", "purple", "muted", "white"] },
                    anchor: { type: Type.STRING, enum: ["start", "middle", "end"] },
                    region: { type: Type.STRING, enum: ["top-left", "top", "top-right", "left", "center", "right", "bottom-left", "bottom", "bottom-right"], description: "image only: region returned by the illustration tool." },
                  }, required: ["text"] } },
                  strokes: { type: Type.ARRAY, description: "Freehand sketch strokes. Use a short progressive subset per update and include the complete cumulative set that should remain visible.", items: { type: Type.OBJECT, properties: {
                    id: { type: Type.STRING, description: "Stable unique stroke ID, reused when this stroke remains unchanged." },
                    points: { type: Type.ARRAY, description: "2–40 points in order on the 0–100 canvas, each coordinate between 4 and 96; keep curves simple and natural.", items: { type: Type.OBJECT, properties: {
                      x: { type: Type.NUMBER }, y: { type: Type.NUMBER },
                    }, required: ["x", "y"] } },
                    tone: { type: Type.STRING, description: "ink (black), blue, red, accent, muted or success." },
                    width: { type: Type.NUMBER, description: "Stroke width from 0.6 to 2.4." },
                    label: { type: Type.STRING, description: "Optional concise label; when present, both labelX and labelY are required and it appears after its stroke." },
                    labelX: { type: Type.NUMBER, description: "Required with label; x position from 4 to 96." },
                    labelY: { type: Type.NUMBER, description: "Required with label; y position from 4 to 96." },
                  }, required: ["id", "points"] } },

                  atoms: { type: Type.ARRAY, description: "Molecular atoms; element is a chemical symbol, coordinates 8–92.", items: { type: Type.OBJECT, properties: {
                    id: { type: Type.STRING }, element: { type: Type.STRING }, x: { type: Type.NUMBER }, y: { type: Type.NUMBER }, charge: { type: Type.STRING },
                  }, required: ["id", "element", "x", "y"] } },
                  bonds: { type: Type.ARRAY, description: "Covalent bonds between declared atom IDs; order 1, 2 or 3.", items: { type: Type.OBJECT, properties: {
                    from: { type: Type.STRING }, to: { type: Type.STRING }, order: { type: Type.NUMBER },
                  }, required: ["from", "to", "order"] } },
                  components: { type: Type.ARRAY, description: "Circuit components placed on the 0–100 canvas.", items: { type: Type.OBJECT, properties: {
                    id: { type: Type.STRING }, kind: { type: Type.STRING, description: "battery, resistor, lamp or switch." }, x: { type: Type.NUMBER }, y: { type: Type.NUMBER }, label: { type: Type.STRING },
                  }, required: ["id", "kind", "x", "y", "label"] } },
                  connections: { type: Type.ARRAY, description: "Wire connections between component IDs.", items: { type: Type.OBJECT, properties: {
                    from: { type: Type.STRING }, to: { type: Type.STRING },
                  }, required: ["from", "to"] } },
                  cellType: { type: Type.STRING, description: "animal, plant or prokaryotic." },
                  organelles: { type: Type.ARRAY, description: "Labeled organelles with positions 10–90 on the 2D cell canvas.", items: { type: Type.OBJECT, properties: {
                    id: { type: Type.STRING }, kind: { type: Type.STRING, description: "nucleus, mitochondrion, chloroplast, vacuole, membrane, cell-wall, ribosome, endoplasmic-reticulum, golgi or cytoplasm." }, x: { type: Type.NUMBER }, y: { type: Type.NUMBER }, label: { type: Type.STRING },
                  }, required: ["id", "kind", "x", "y", "label"] } },
                  pairs: { type: Type.ARRAY, description: "DNA base pairs using only complementary A–T and C–G pairs.", items: { type: Type.OBJECT, properties: {
                    left: { type: Type.STRING, description: "A, T, C or G." }, right: { type: Type.STRING, description: "Complementary base: A–T or C–G." },
                  }, required: ["left", "right"] } },
                  topAlleles: { type: Type.ARRAY, description: "Exactly two alleles contributed by one parent, in gamete order.", items: { type: Type.STRING } },
                  sideAlleles: { type: Type.ARRAY, description: "Exactly two alleles contributed by the other parent, in gamete order.", items: { type: Type.STRING } },
                  mode: { type: Type.STRING, description: "mitosis or meiosis." },
                  phases: { type: Type.ARRAY, description: "Only the canonical ordered prefix already explained: one or more stages in exact sequence, with no skipped or future phases. Cumulative updates append the next stage.", items: { type: Type.OBJECT, properties: {
                    name: { type: Type.STRING }, detail: { type: Type.STRING },
                  }, required: ["name", "detail"] } },
                  system: { type: Type.STRING, description: "nervous, circulatory, respiratory, digestive, endocrine, urinary, skeletal or muscular." },
                  structures: { type: Type.ARRAY, description: "Labeled anatomical structures, schematic positions 10–90 and concise physiological role.", items: { type: Type.OBJECT, properties: {
                    id: { type: Type.STRING }, name: { type: Type.STRING }, x: { type: Type.NUMBER }, y: { type: Type.NUMBER }, role: { type: Type.STRING },
                  }, required: ["id", "name", "x", "y", "role"] } },
                  parts: { type: Type.ARRAY, description: "Neuron structures with concise functions; include dendritas, soma, axón and terminales sinápticas.", items: { type: Type.OBJECT, properties: {
                    id: { type: Type.STRING }, name: { type: Type.STRING }, role: { type: Type.STRING },
                  }, required: ["id", "name", "role"] } },
                  process: { type: Type.STRING, description: "blood-flow, gas-exchange, digestion, nephron-filtration, muscle-contraction or synaptic-transmission." },
                  stages: { type: Type.ARRAY, description: "Only the canonical ordered prefix of physiological stages already explained; cumulative snapshots append the next stage but never skip, reorder or reveal future stages. Keep mechanism and anatomical location accurate.", items: { type: Type.OBJECT, properties: {
                    name: { type: Type.STRING }, detail: { type: Type.STRING }, location: { type: Type.STRING },
                  }, required: ["name", "detail", "location"] } },
                },
                required: ["type"],
              },
            },
          },
          required: ["version", "title", "blocks"],
        },
      },
      {
        name: "apply_orby_board_action",
        behavior: Behavior.NON_BLOCKING,
        description: "Teacher-only incremental actions on the active cumulative board. EVERY operation must echo the exact turnGeneration returned by the current board snapshot; stale generations are rejected. Operations: focus (strokeId with optional pointIndex, or spatial elementId with optional targetId for a supported internal visual part), clear-focus (remove only the temporary teacher spotlight while preserving every block and stroke), erase (selected existing stroke IDs), and replace (same stroke ID with corrected geometry). Use clear-focus when the explanation moves on from a highlighted detail; never use erase to clear a spotlight. For exact focus, pointIndex is zero-based and must refer to an existing point in the selected stroke; omit it to focus the middle point. This only moves the teacher spotlight and never adds or changes ink. For audiovisual teaching synchronization, issue focus on the exact existing stroke or visual immediately before the spoken sentence that names/explains it, in the same Live response event; keep the focus visible while discussing that detail, then issue clear-focus before moving to the next board area. Do not use transcript phrase matching, timers, or guessed speech offsets to move the spotlight. Keep narration natural and never wait for the action response. For new writing/drawing, use append-block to write one validated heading/text/formula/step/callout at a position on a selected 16:9 sheet, or append-strokes to add 1–5 new freehand strokes to the existing sketch element. For a version 3 board, include page on append-block: use an existing page index, or page=pageCount to extend the canvas (up to twelve regions total); never move old elements. EVERY operation, including focus, clear-focus, erase and replace, MUST include a stable actionId and strictly increasing integer sequence starting at 1 for this turn. This makes every operation idempotent and prevents delayed duplicate calls from replaying. Optional dependsOn IDs must already have been accepted. Append actions follow the same rule. Never reuse action IDs, skip ahead of an unaccepted dependency, or send old actions after interruption. Use one action per event. Keep existing content and IDs; never replace the entire board. All payloads are sanitized by the client. Narrate the writing/drawing naturally while it appears; never wait for the action response to continue speaking.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            operation: { type: Type.STRING, enum: ["focus", "clear-focus", "erase", "replace", "append-block", "append-strokes"], description: "Exact operation: focus, clear-focus, erase, replace, append-block or append-strokes." },
            turnGeneration: { type: Type.NUMBER, format: "int32", minimum: 0, maximum: 1000000, description: "Required for every teacher board action; echo the exact generation returned by the active board snapshot. Stale generations are rejected." },
            actionId: { type: Type.STRING, minLength: "1", maxLength: "24", pattern: "^[a-zA-Z0-9_-]+$", description: "Required for EVERY operation; stable idempotency key unique in this turn, including focus, clear-focus, erase and replace." },
            sequence: { type: Type.NUMBER, format: "int32", minimum: 1, maximum: 1000, description: "Required for EVERY operation; strictly increasing integer action order within the active student turn, starting at 1." },
            dependsOn: { type: Type.ARRAY, maxItems: "5", description: "Optional previously accepted action IDs that must already exist before this action.", items: { type: Type.STRING, minLength: "1", maxLength: "24", pattern: "^[a-zA-Z0-9_-]+$" } },
            elementId: { type: Type.STRING, description: "Existing layout element ID for focus or append-strokes; for append-block this is the new stage ID." },
            targetId: { type: Type.STRING, description: "Optional stable ID of an existing internal visual target inside the selected element: diagram node, molecule atom, cell organelle, circuit component or organ-system structure. Must belong to this exact visual element. Do not use with strokeId or pointIndex." },
            page: { type: Type.NUMBER, format: "int32", minimum: 0, maximum: 11, description: "For append-block on a version 3 board: zero-based destination region. Use an existing page, or exactly current pageCount to extend the canvas if fewer than twelve regions exist. Omit only for legacy version 2." },
            block: { type: Type.OBJECT, description: "For append-block: one block with type heading/text/formula/callout and text, or step with label and text.", properties: {
              type: { type: Type.STRING, format: "enum", enum: ["heading", "text", "formula", "step", "callout"] },
              text: { type: Type.STRING },
              label: { type: Type.STRING },
            }, required: ["type", "text"] },
            position: { type: Type.OBJECT, description: "For append-block: normalized 0–100 position and size on the selected 16:9 sheet.", properties: {
              x: { type: Type.NUMBER, minimum: 0, maximum: 100 },
              y: { type: Type.NUMBER, minimum: 0, maximum: 100 },
              width: { type: Type.NUMBER, minimum: 8, maximum: 100 },
              height: { type: Type.NUMBER, minimum: 8, maximum: 100 },
            }, required: ["x", "y", "width", "height"] },
            strokes: { type: Type.ARRAY, description: "For append-strokes: 1–5 NEW strokes to append to the existing single sketch visual; preserve all previous stroke IDs by not resending them.", minItems: "1", maxItems: "5", items: { type: Type.OBJECT, properties: {
              id: { type: Type.STRING, minLength: "1", maxLength: "24", pattern: "^[a-zA-Z0-9_-]+$" },
              points: { type: Type.ARRAY, minItems: "2", maxItems: "40", items: { type: Type.OBJECT, properties: {
                x: { type: Type.NUMBER, minimum: 4, maximum: 96 }, y: { type: Type.NUMBER, minimum: 4, maximum: 96 },
              }, required: ["x", "y"] } },
              tone: { type: Type.STRING, format: "enum", enum: ["ink", "blue", "red", "accent", "muted", "success"] },
              width: { type: Type.NUMBER, minimum: 0.6, maximum: 2.4 },
              label: { type: Type.STRING, maxLength: "48" },
              labelX: { type: Type.NUMBER, minimum: 4, maximum: 96 },
              labelY: { type: Type.NUMBER, minimum: 4, maximum: 96 },
            }, required: ["id", "points"] } },
            strokeId: { type: Type.STRING, description: "Existing stroke ID for focus or replace. For focus, use either strokeId or elementId, never both." },
            pointIndex: { type: Type.NUMBER, format: "int32", minimum: 0, maximum: 39, description: "Optional zero-based point index for exact focus within an existing strokeId. Must be less than that stroke's actual point count. Omit to focus its middle point; do not send with elementId." },
            label: { type: Type.STRING, description: "Optional short Spanish focus label, maximum 48 characters." },
            strokeIds: { type: Type.ARRAY, description: "One to eight existing stroke IDs for selective erase.", items: { type: Type.STRING } },
            replacement: {
              type: Type.OBJECT,
              description: "Replacement geometry for the existing stroke. Keep its exact strokeId as id and preserve the teacher palette: ink (black), blue, red, accent, muted or success.",
              properties: {
                id: { type: Type.STRING },
                points: { type: Type.ARRAY, minItems: "2", maxItems: "40", items: { type: Type.OBJECT, properties: {
                  x: { type: Type.NUMBER }, y: { type: Type.NUMBER },
                }, required: ["x", "y"] } },
                tone: { type: Type.STRING, description: "ink (black), blue, red, accent, muted or success." }, width: { type: Type.NUMBER },
                label: { type: Type.STRING }, labelX: { type: Type.NUMBER }, labelY: { type: Type.NUMBER },
              },
              required: ["id", "points"],
            },
          },
          required: ["operation", "turnGeneration", "actionId", "sequence"],
        },
      },
      {
        name: "generate_orby_teaching_image",
        behavior: Behavior.NON_BLOCKING,
        description: "Generate one detailed educational illustration using PeakScore's configured Cloudflare Workers AI image model. Use selectively for complex organic/scientific visuals that benefit from rich image rendering (for example a detailed tissue or organ illustration); do not use for simple diagrams, equations, graphs, tables, or every teaching beat. The tool validates Saber 11 scope, applies the student's image quota, saves the result in the student's private Orby image storage, and returns an exact same-origin imagePath. Never claim success before this tool returns saved=true. After success, add one cumulative board visual of type=image using the exact returned imagePath as src, with a concise Spanish alt and caption, positioned close to the theory that explains it. Continue speaking and writing short theory stages while generation is pending; never block the lesson waiting for the image. To make the visual feel alive during generation, immediately continue with one or two cumulative append-strokes actions that sketch the key silhouette or mechanism in the same board area; narrate what each outline represents. When the image returns, append it beside the related theory and explain its parts progressively. Keep the temporary sketch if it adds useful annotations; selectively erase only temporary strokes that visibly duplicate or conflict with the final image. If generation fails or quota is exhausted, keep the accurate sketch/vector drawing and do not retry in the same turn.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            prompt: { type: Type.STRING, description: "Specific educational image brief for one concept or structure; 5–1200 characters, in Spanish, no text/labels in the image." },
            topic: { type: Type.STRING, description: "Current specific lesson topic." },
            context: { type: Type.STRING, description: "Short academic context that grounds the illustration in the current explanation." },
          },
          required: ["prompt", "topic"],
        },
      },
      {
        name: "search_orby_learning_knowledge",
        behavior: Behavior.NON_BLOCKING,
        description: "Use this lookup for a substantive Saber 11 class. For the opening of a live class, first speak the topic and its central idea, then begin the first useful board stage; first speak one natural sentence, then search in parallel with the first board beat. Launch the search in parallel with the first board beat; it must never block voice, writing or drawing. Do not call it for greetings, confirmations, routine definitions, repeated prompts, or follow-ups already answered by the current context. A second lookup is allowed only for a concrete unresolved prerequisite or material gap; maximum two searches per student turn. Search only PeakScore's published Saber 11 learning library: published document fragments, the published concept graph and related published documents. Add public web research only when the student asks for sources, current facts or external verification. If no relevant published material exists or search is unavailable, continue from reliable academic knowledge without retrying, claiming a Lab result or implying deleted/unpublished content exists. Never cite or claim retrieved content before receiving it. Resolve short follow-ups and send the complete contextualized question plus current Saber 11 subject.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            query: {
              type: Type.STRING,
              description: "The complete current student question or exercise, with the specific concept and relevant details. Resolve references such as “eso”, “esto”, “ese dato”, “esa afirmación”, “ese tema”, “lo anterior” or “lo que explicaste” from the immediately preceding academic exchange and include the actual concept/topic in the query; for example, turn “dame fuentes de eso” into “fuentes científicas sobre la fotosíntesis” when the prior exchange was about photosynthesis. Do not send only a vague one-word topic or a pronoun without its academic referent.",
            },
            subject: { type: Type.STRING, description: "A Saber 11 subject, when known." },
          },
          required: ["query"],
        },
      },
      {
        name: "record_orby_learning_signal",
        behavior: Behavior.NON_BLOCKING,
        description: "Persist one evidence-based learning observation from the student's OWN spoken or written answer. Call only after the student has attempted an explanation, prediction or exercise and the evidence is strong; never infer mastery from the tutor's own explanation, a greeting, silence, yes/no without context, or an unattempted question. Use understands only when the student correctly explains or applies the concept with clear reasoning; use needs_review for partial understanding, misconception for a specific incorrect idea, struggling when the student cannot proceed despite a concrete attempt. Set confidence at 0.8–1 only when the actual answer supports the classification; otherwise do not call the tool. Keep misconception and teachingHint short, concrete and respectful. Record at most one signal for a concept in a student turn. This is a revisable learning observation, not a grade or permanent diagnosis. The student may revisit the same topic later, so record what was demonstrated and what teaching approach may help next time.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING, description: "One current Saber 11 subject: Matemáticas, Lectura Crítica, Sociales y Ciudadanas, Ciencias Naturales or Inglés." },
            topic: { type: Type.STRING, description: "The active lesson topic, maximum 160 characters." },
            concept: { type: Type.STRING, description: "One specific concept demonstrated in the student's answer, maximum 160 characters." },
            learningState: { type: Type.STRING, format: "enum", enum: ["understands", "needs_review", "misconception", "struggling"], description: "Evidence-based interpretation of the student's actual answer." },
            misconception: { type: Type.STRING, description: "Optional precise misconception, maximum 400 characters. Empty when none was observed." },
            teachingHint: { type: Type.STRING, description: "Optional next teaching approach or useful hint, maximum 400 characters." },
            confidence: { type: Type.NUMBER, minimum: 0.8, maximum: 1, description: "Confidence based only on the student's demonstrated reasoning, never the tutor's own explanation." },
          },
          required: ["subject", "topic", "concept", "learningState", "confidence"],
        },
      },
    ],
  },
];
