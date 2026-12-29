# Sala robótica 3D — PeakScore

## Estado de esta entrega

Esta rama añade una primera escena tridimensional navegable de la sala interior. No implementa todavía el personaje Nemesis, el lobby, el menú de campaña, la narración, los debates ni la persistencia de campaña.

## Ruta de prueba

\`/aprender/sala-ia\`

La ruta requiere una sesión autenticada de PeakScore. No se añade ningún enlace al catálogo ni a la navegación general: es una vista de trabajo aislada para revisar el entorno.

## Distribución espacial

- Cámara compacta de laboratorio, abierta hacia el punto de observación.
- Pared posterior con tablero digital ancho, actualmente con una visualización abstracta y espacio central libre.
- Mesa de análisis holográfico en el centro.
- Racks de servidores alineados a ambos laterales.
- Dos módulos de contención/refrigeración vacíos.
- Consolas auxiliares en los laterales y al fondo.
- Estructura de techo, anillo técnico, canalizaciones y cableado.
- Suelo industrial segmentado y rejillas técnicas.

## Renderizado

- Three.js 0.185.1 y React Three Fiber 9, dependencias ya presentes en el proyecto.
- Materiales MeshStandardMaterial y MeshPhysicalMaterial.
- Textura de suelo y tablero generadas localmente mediante CanvasTexture.
- Tone mapping ACES Filmic y salida sRGB.
- Una luz direccional con shadow maps; fuentes puntuales para iluminación de acento.
- Niebla ambiental y partículas discretas.
- OrbitControls con amortiguación para explorar sin añadir un controlador de personaje.

## Controles

- Arrastrar: orbitar cámara.
- Rueda/pellizco: acercar y alejar.
- Arrastre secundario: desplazar la vista, cuando el dispositivo lo permita.
- En móvil: gestos táctiles de OrbitControls.

## Límites deliberados

- El tablero está preparado visualmente, pero todavía no se conecta al motor de dibujo de OmegaX.
- La mesa muestra una retícula y un relieve abstracto; no es una interfaz de análisis funcional.
- La iluminación utiliza luces y sombras en tiempo real, no un sistema completo de iluminación global.
- No se incorpora un modelo GLB externo ni un personaje.
- No se añaden migraciones de Supabase ni cambios de esquema.
- La ruta está aislada y no altera el catálogo de Aprender.

## Siguientes pasos posibles

1. Revisar geometría, escala y encuadre en Chrome de escritorio y móvil.
2. Ajustar la calidad gráfica según hardware.
3. Integrar el motor de dibujo OmegaX con el tablero mural.
4. Incorporar el modelo holográfico y sus animaciones en una fase separada.
