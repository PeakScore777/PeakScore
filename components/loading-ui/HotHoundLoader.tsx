"use client";

/* From Uiverse.io by Shoh2008 - https://uiverse.io/Shoh2008/hot-hound-11
 * MIT License, Copyright (c) Shoh2008 (c0der)
 */

export function HotHoundLoader() {
  return (
    <div className="ps-hot-hound-wrap" role="status" aria-label="Cargando">
      <div className="ps-hot-hound-loader" />
      <style jsx>{`
        .ps-hot-hound-wrap {
          position: relative;
          display: flex;
          width: 250px;
          height: 200px;
          flex: 0 0 auto;
          align-items: center;
          justify-content: center;
          overflow: visible;
        }

        .ps-hot-hound-loader {
          position: relative;
          height: 200px;
          width: 200px;
          border-bottom: 3px solid #ff3d00;
          box-sizing: border-box;
          animation: ps-hot-hound-draw-line 4s linear infinite;
        }

        .ps-hot-hound-loader::before {
          content: "";
          position: absolute;
          left: calc(100% + 14px);
          bottom: -6px;
          width: 16px;
          height: 100px;
          border-radius: 20px 20px 50px 50px;
          background-repeat: no-repeat;
          background-image:
            linear-gradient(#ff3d00 6px, transparent 0),
            linear-gradient(45deg, rgba(0, 0, 0, 0.02) 49%, white 51%),
            linear-gradient(315deg, rgba(0, 0, 0, 0.02) 49%, white 51%),
            linear-gradient(to bottom, #ffffff 10%, #ff3d00 10%, #ff3d00 90%, #ffffff 90%);
          background-size: 3px 3px, 8px 8px, 8px 8px, 16px 88px;
          background-position: center bottom, left 88px, right 88px, left top;
          transform: rotate(25deg);
          animation: ps-hot-hound-pencil-rot 4s linear infinite;
        }

        @keyframes ps-hot-hound-draw-line {
          0%, 100% { width: 0; }
          45%, 55% { width: 200px; }
        }

        @keyframes ps-hot-hound-pencil-rot {
          0%, 45% {
            bottom: -6px;
            left: calc(100% + 14px);
            transform: rotate(25deg);
          }
          55%, 100% {
            bottom: -12px;
            left: calc(100% + 16px);
            transform: rotate(220deg);
          }
        }
      `}</style>
    </div>
  );
}
