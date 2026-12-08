"use client";

import type { CSSProperties } from "react";

export function ModularCubeLoader() {
  const pieces = Array.from({ length: 8 }, (_, index) => {
    const column = index % 2;
    const row = Math.floor(index / 2) % 2;
    const depth = Math.floor(index / 4);
    const x = column === 0 ? -23 : 23;
    const y = row === 0 ? -23 : 23;
    const z = depth === 0 ? -23 : 23;
    const tiltX = row === 0 ? -24 : 24;
    const tiltY = column === 0 ? -28 : 28;
    const tiltZ = depth === 0 ? -18 : 18;

    const miniCubeColors = ["#F04438", "#F59E0B", "#F5D547", "#22A06B", "#19A7CE", "#4169E1", "#8B5CF6", "#EC4899"];
    const miniCubeColor = miniCubeColors[index];
    const faces = [
      { name: "front", transform: "translateZ(23px)", color: miniCubeColor },
      { name: "back", transform: "rotateY(180deg) translateZ(23px)", color: miniCubeColor },
      { name: "right", transform: "rotateY(90deg) translateZ(23px)", color: miniCubeColor },
      { name: "left", transform: "rotateY(-90deg) translateZ(23px)", color: miniCubeColor },
      { name: "top", transform: "rotateX(90deg) translateZ(23px)", color: miniCubeColor },
      { name: "bottom", transform: "rotateX(-90deg) translateZ(23px)", color: miniCubeColor },
    ];

    return {
      id: index,
      x, y, z,
      scatterX: column === 0 ? "-28px" : "28px",
      scatterY: row === 0 ? "-28px" : "28px",
      scatterZ: depth === 0 ? "-28px" : "28px",
      tiltX: String(tiltX) + "deg",
      tiltY: String(tiltY) + "deg",
      tiltZ: String(tiltZ) + "deg",
      faces,
    };
  });

  return (
    <>
      <style>{`
        .ps-modular-cube-stage {
          position: relative;
          display: grid;
          width: 190px;
          height: 170px;
          place-items: center;
          perspective: 900px;
          overflow: visible;
          isolation: isolate;
        }

        .ps-modular-cube-stage::after {
          content: "";
          position: absolute;
          z-index: -1;
          bottom: 8px;
          width: 112px;
          height: 18px;
          border-radius: 50%;
          background: rgba(24, 35, 48, .13);
          filter: blur(13px);
          animation: ps-modular-cube-shadow 6.4s ease-in-out infinite;
        }

        .ps-modular-cube-cube {
          position: relative;
          width: 92px;
          height: 92px;
          transform-style: preserve-3d;
          transform: rotateX(-23deg) rotateY(-34deg);
          animation: ps-modular-cube-turn 6.4s cubic-bezier(.45,0,.25,1) infinite;
          will-change: transform;
        }

        .ps-modular-cube-piece {
          position: absolute;
          top: 50%;
          left: 50%;
          width: 46px;
          height: 46px;
          margin: -23px 0 0 -23px;
          transform-style: preserve-3d;
        }

        .ps-modular-cube-piece__body {
          position: relative;
          width: 46px;
          height: 46px;
          transform-style: preserve-3d;
          animation: ps-modular-cube-assemble 6.4s cubic-bezier(.62,.02,.3,1) infinite;
          animation-delay: var(--piece-delay, 0ms);
          will-change: transform;
        }

        .ps-modular-cube-piece__face {
          position: absolute;
          inset: 0;
          width: 46px;
          height: 46px;
          box-sizing: border-box;
          border: 2px solid #17191d;
          border-radius: 4px;
          background: #17191d;
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
        }

        .ps-modular-cube-piece__sticker {
          position: absolute;
          inset: 2px;
          border: 1px solid rgba(0,0,0,.20);
          border-radius: 3px;
          background:
            linear-gradient(145deg, rgba(255,255,255,.25), transparent 55%),
            var(--sticker-color);
          box-shadow:
            inset 0 1px 1px rgba(255,255,255,.23),
            inset 0 -2px 3px rgba(0,0,0,.13);
        }

        @keyframes ps-modular-cube-assemble {
          0%, 13% {
            transform: translate3d(0,0,0) rotateX(0) rotateY(0) rotateZ(0);
          }
          28% {
            transform:
              translate3d(var(--scatter-x), var(--scatter-y), var(--scatter-z))
              rotateX(var(--tilt-x))
              rotateY(var(--tilt-y))
              rotateZ(var(--tilt-z));
          }
          48%, 57% {
            transform:
              translate3d(var(--scatter-x), var(--scatter-y), var(--scatter-z))
              rotateX(var(--tilt-x))
              rotateY(var(--tilt-y))
              rotateZ(var(--tilt-z));
          }
          78%, 88%, 100% {
            transform: translate3d(0,0,0) rotateX(0) rotateY(0) rotateZ(0);
          }
        }

        @keyframes ps-modular-cube-turn {
          0%, 13%, 100% { transform: rotateX(-23deg) rotateY(-34deg); }
          28%, 48% { transform: rotateX(-9deg) rotateY(5deg); }
          57%, 78% { transform: rotateX(13deg) rotateY(28deg); }
          88% { transform: rotateX(-23deg) rotateY(-34deg); }
        }

        @keyframes ps-modular-cube-shadow {
          0%, 13%, 88%, 100% { transform: scale(.88); opacity: .52; }
          28%, 48%, 57% { transform: scale(1.12); opacity: .9; }
          78% { transform: scale(.95); opacity: .68; }
        }

        @media (prefers-reduced-motion: reduce) {
          .ps-modular-cube-cube,
          .ps-modular-cube-piece__body,
          .ps-modular-cube-stage::after {
            animation: none !important;
          }
          .ps-modular-cube-cube { transform: rotateX(-23deg) rotateY(-34deg); }
          .ps-modular-cube-piece__body { transform: none; }
        }
      `}</style>
      <div className="ps-modular-cube-stage" role="img" aria-label="Cubo modular multicolor que se separa y vuelve a ensamblarse">
        <div className="ps-modular-cube-cube">
          {pieces.map((piece) => (
            <div
              className="ps-modular-cube-piece"
              key={piece.id}
              style={{
                transform: "translate3d(" + piece.x + "px, " + piece.y + "px, " + piece.z + "px)",
                "--scatter-x": piece.scatterX,
                "--scatter-y": piece.scatterY,
                "--scatter-z": piece.scatterZ,
                "--tilt-x": piece.tiltX,
                "--tilt-y": piece.tiltY,
                "--tilt-z": piece.tiltZ,
                "--piece-delay": String(piece.id * 42) + "ms",
              } as CSSProperties}
            >
              <div className="ps-modular-cube-piece__body">
                {piece.faces.map((face) => (
                  <div
                    className="ps-modular-cube-piece__face"
                    key={face.name}
                    style={{ transform: face.transform }}
                  >
                    {face.color && (
                      <span
                        className="ps-modular-cube-piece__sticker"
                        style={{ "--sticker-color": face.color } as unknown as CSSProperties}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

