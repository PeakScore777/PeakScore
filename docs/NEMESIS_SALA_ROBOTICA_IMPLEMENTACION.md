# Sala robótica 3D — PeakScore

## Estado de esta entrega

Primera escena tridimensional navegable de la sala interior. No implementa el personaje Nemesis, el lobby, la campaña, la narración, los debates ni la persistencia narrativa.

## Ruta de prueba

\`/aprender/sala-ia\`

La ruta requiere una sesión autenticada. No se añade al catálogo ni a la navegación general: es una vista aislada para revisar el entorno.

## Distribución

- Sala compacta de laboratorio industrial.
- Tablero mural ancho, apagado y completamente vacío. No contiene retícula, gráfica, nodos, diagramas ni texto; queda reservado para integrar el motor de dibujo de OmegaX.
- Mesa rectangular elevada inspirada en una consola de análisis: chasis metálico mecanizado, patas estructurales, ventilación lateral, cubierta de vidrio oscuro y líneas LED integradas en los bordes.
- Racks de servidores en ambos laterales.
- Dos módulos cilíndricos de refrigeración.
- Consolas auxiliares, canalizaciones, cables y rejillas de suelo.
- Paneles técnicos laterales que aportan escala y profundidad al muro posterior.

## Renderizado

- Three.js 0.185.1 y React Three Fiber 9, dependencias ya presentes.
- Materiales MeshStandardMaterial y MeshPhysicalMaterial.
- Textura industrial del suelo generada localmente con CanvasTexture.
- Tone mapping ACES Filmic y salida sRGB.
- Luz direccional con shadow maps y fuentes de acento cian/ámbar.
- Ambiente y niebla ajustados para que se lean paredes, equipos y volúmenes sin perder atmósfera.
- Partículas discretas y OrbitControls para explorar la habitación.

## Controles

- Arrastrar: orbitar cámara.
- Rueda/pellizco: acercar y alejar.
- Arrastre secundario: desplazar la vista cuando el dispositivo lo permita.
- En móvil: gestos táctiles de OrbitControls.

## Límites deliberados

- El tablero está vacío: el motor de dibujo de OmegaX aún no está conectado.
- La cubierta de la mesa también está vacía: no muestra proyecciones ni contenido funcional todavía.
- La iluminación usa luces y sombras en tiempo real; no es un sistema completo de iluminación global.
- No hay modelo GLB ni personaje.
- No hay lobby, historia, debates ni migraciones de Supabase.
- La ruta sigue aislada y no modifica el catálogo Aprender.

## Validación pendiente

La rama incluye pruebas de contrato de estructura, tablero vacío y mesa rectangular. El renderizado visual debe revisarse en Chrome de escritorio y en móvil, además de ejecutar lint/build en el entorno local del proyecto.
