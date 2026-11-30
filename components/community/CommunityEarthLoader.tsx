/*
 * From Uiverse.io by Admin12121 - https://uiverse.io/Admin12121/white-husky-41
 * MIT License, Copyright (c) Admin12121 (Admin12121)
 */
"use client";

export default function CommunityEarthLoader() {
  return (
    <div
      className="ps-community-planet-loader"
      role="status"
      aria-live="polite"
      aria-label="Conectando con la comunidad"
    >
      <div className="ps-community-planet-loader-content" aria-hidden="true">
        <div className="ps-community-planet-loader-planet">
          <div className="ps-community-planet-loader-ring"/>
          <div className="ps-community-planet-loader-cover-ring"/>
          <div className="ps-community-planet-loader-spots">
            {Array.from({ length: 7 }, (_, index) => (
              <span key={index}/>
            ))}
          </div>
        </div>
        <p>Conectando...</p>
      </div>

      <style>{`
        .ps-community-planet-loader {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          width: 100%;
          color: #bacbd9;
          text-align: center;
        }

        .ps-community-planet-loader-content {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          width: min(220px, 56vw);
          aspect-ratio: 1;
          flex: 0 0 auto;
          isolation: isolate;
        }

        .ps-community-planet-loader-planet {
          position: absolute;
          display: flex;
          align-items: center;
          width: 65%;
          height: 65%;
          border-radius: 100%;
          background-color: #546c8c;
          transform-origin: center center;
          box-shadow: inset 2px -10px 0 rgb(0 0 0 / 10%);
          animation: psCommunityPlanet 5s ease infinite alternate;
        }

        .ps-community-planet-loader-ring {
          position: absolute;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 153.846%;
          height: 153.846%;
          border-radius: 100%;
          background-color: #bacbd9;
          transform-origin: 33% center;
          box-shadow: 2px -10px 0 rgb(0 0 0 / 10%), inset -5px -10px 0 rgb(0 0 0 / 10%);
          animation: psCommunityPlanetRing 3s ease infinite;
        }

        .ps-community-planet-loader-ring::before {
          position: absolute;
          left: -1.667%;
          z-index: 2;
          width: 3.333%;
          height: 10%;
          border-radius: 100%;
          background-color: #7ea1bf;
          box-shadow: inset -3px 3px 0 rgb(0 0 0 / 20%);
          content: "";
        }

        .ps-community-planet-loader-ring::after {
          position: absolute;
          width: 80%;
          height: 80%;
          border-radius: 100%;
          background-color: #7ea1bf;
          box-shadow: inset 2px -10px 0 rgb(0 0 0 / 10%);
          content: "";
        }

        .ps-community-planet-loader-cover-ring {
          position: absolute;
          z-index: 2;
          width: 100%;
          height: 50%;
          border-top-left-radius: 100px;
          border-top-right-radius: 100px;
          border-bottom-right-radius: 80%;
          border-bottom-left-radius: 80%;
          background-color: #546c8c;
          box-shadow: inset 0 -2px 0 rgb(0 0 0 / 10%);
          transform: translateY(-8.718%);
        }

        .ps-community-planet-loader-spots {
          position: absolute;
          z-index: 2;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          height: 100%;
        }

        .ps-community-planet-loader-spots > span {
          position: absolute;
          width: 15.385%;
          height: 15.385%;
          border-radius: 100%;
          background-color: #3c4359;
          box-shadow: inset -2px 3px 0 rgb(0 0 0 / 30%);
          animation: psCommunityPlanetSpots 5s ease infinite alternate;
        }

        .ps-community-planet-loader-spots > span:nth-child(1) {
          top: 10.256%;
          right: 25.641%;
        }

        .ps-community-planet-loader-spots > span:nth-child(2) {
          top: 20.513%;
          left: 25.641%;
          width: 7.692%;
          height: 7.692%;
        }

        .ps-community-planet-loader-spots > span:nth-child(3) {
          top: 41.026%;
          left: 10.256%;
          width: 12.821%;
          height: 12.821%;
        }

        .ps-community-planet-loader-spots > span:nth-child(4) {
          top: 41.026%;
          left: 46.154%;
          width: 20.513%;
          height: 20.513%;
        }

        .ps-community-planet-loader-spots > span:nth-child(5) {
          top: 82.051%;
          left: 35.897%;
          width: 7.692%;
          height: 7.692%;
        }

        .ps-community-planet-loader-spots > span:nth-child(6) {
          top: 84.615%;
          left: 64.103%;
          width: 5.128%;
          height: 5.128%;
        }

        .ps-community-planet-loader-spots > span:nth-child(7) {
          top: 46.154%;
          left: 76.923%;
          width: 7.692%;
          height: 7.692%;
        }

        .ps-community-planet-loader-content > p {
          position: absolute;
          bottom: -20px;
          left: 50%;
          z-index: 2;
          width: 120px;
          margin: 0;
          color: #bacbd9;
          font-family: "Roboto Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 12px;
          font-weight: 600;
          line-height: 1.35;
          text-align: center;
          animation: psCommunityPlanetText 4s ease infinite;
        }

        @keyframes psCommunityPlanet {
          0% { transform: rotate(10deg); }
          100% { transform: rotate(-10deg); }
        }

        @keyframes psCommunityPlanetRing {
          0% { transform: rotateX(110deg) rotateZ(0deg) translate(-16.667%, 1.667%); }
          100% { transform: rotateX(110deg) rotateZ(360deg) translate(-16.667%, 1.667%); }
        }

        @keyframes psCommunityPlanetSpots {
          0% { box-shadow: inset -3px 3px 0 rgb(0 0 0 / 30%); }
          100% { box-shadow: inset 3px 3px 0 rgb(0 0 0 / 30%); }
        }

        @keyframes psCommunityPlanetText {
          0%, 100% { transform: translateX(calc(-50% - 30px)); letter-spacing: 0; color: #bacbd9; }
          25%, 75% { letter-spacing: 3px; color: #7ea1bf; }
          50% { transform: translateX(calc(-50% + 30px)); letter-spacing: 0; color: #bacbd9; }
        }

        @media (max-width: 480px) {
          .ps-community-planet-loader-content {
            width: min(190px, 58vw);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .ps-community-planet-loader-planet,
          .ps-community-planet-loader-ring,
          .ps-community-planet-loader-spots > span,
          .ps-community-planet-loader-content > p {
            animation: none !important;
          }
          .ps-community-planet-loader-planet { transform: none !important; }
          .ps-community-planet-loader-ring { transform: rotateX(110deg) translate(-16.667%, 1.667%) !important; }
          .ps-community-planet-loader-content > p { transform: translateX(-50%) !important; }
        }
      `}</style>
    </div>
  );
}
