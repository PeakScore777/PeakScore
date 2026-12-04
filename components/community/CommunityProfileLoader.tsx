/*
 * From Uiverse.io by JkHuger - https://uiverse.io/JkHuger/new-deer-97
 * MIT License, Copyright (c) JkHuger (JkHuger)
 */
"use client";

type CommunityProfileLoaderProps = {
  variant?: "profile" | "meeting";
  label?: string;
};

export default function CommunityProfileLoader({
  variant = "profile",
  label,
}: CommunityProfileLoaderProps = {}) {
  const isMeetingLoader = variant === "meeting";
  const loaderLabel = label ?? (isMeetingLoader ? "Cargando" : "Preparando perfil");

  // The profile wait state is intentionally compact and monochrome. The
  // astronaut scene remains exclusive to the voice-room loading experience.
  if (!isMeetingLoader) {
    return (
      <div className="ps-community-profile-loading-card" role="status" aria-live="polite"
        aria-label={loaderLabel} aria-busy="true">
        <div className="ps-community-profile-loading-mark" aria-hidden="true">
          <span className="ps-community-profile-loading-ring"/>
          <span className="ps-community-profile-loading-core">P</span>
        </div>
        <div className="ps-community-profile-loading-copy">
          <strong>{loaderLabel}</strong>
          <span>Conectando con PeakScore Community</span>
        </div>
        <div className="ps-community-profile-loading-track" aria-hidden="true"><span/></div>
      </div>
    );
  }

  const starLayer = (layer: number) => (
    <div className={`ps-community-astro-stars ps-community-astro-stars-${layer}`} aria-hidden="true">
      {Array.from({ length: 7 }, (_, index) => (
        <span key={index} className={`ps-community-astro-star ps-community-astro-star-position-${index + 1}`} />
      ))}
    </div>
  );

  return (
    <div
      className={"ps-community-profile-dialog ps-community-profile-loader-card ps-community-astro-loader" + (isMeetingLoader ? " ps-community-profile-loader-meeting" : "")}
      role="status"
      aria-live="polite"
      aria-label={loaderLabel}
      aria-busy="true"
    >
      {starLayer(1)}
      {starLayer(2)}
      {starLayer(3)}
      {starLayer(4)}

      {isMeetingLoader && (
        <div className="ps-community-astro-meeting-moon" aria-hidden="true">
          <span className="ps-community-astro-meeting-moon-crater ps-moon-crater-one"/>
          <span className="ps-community-astro-meeting-moon-crater ps-moon-crater-two"/>
          <span className="ps-community-astro-meeting-moon-crater ps-moon-crater-three"/>
        </div>
      )}

      <div className="ps-community-astro-astronaut" aria-hidden="true">
        <div className="ps-community-astro-schoolbag"/>
        <div className="ps-community-astro-head"/>
        <div className="ps-community-astro-arm ps-community-astro-arm-left"/>
        <div className="ps-community-astro-arm ps-community-astro-arm-right"/>
        <div className="ps-community-astro-body">
          <div className="ps-community-astro-panel"/>
        </div>
        <div className="ps-community-astro-leg ps-community-astro-leg-left"/>
        <div className="ps-community-astro-leg ps-community-astro-leg-right"/>
      </div>

      <span className="ps-community-astro-loader-label">{loaderLabel}</span>

      <style>{`
        /* The astronaut lives INSIDE the profile card, not over the whole page. */
        .ps-community-profile-loader-card{
          position:relative!important;inset:auto!important;z-index:1!important;
          display:block!important;flex:0 0 auto!important;
          width:min(438px,calc(100vw - 28px))!important;
          height:min(760px,88vh)!important;
          min-height:min(600px,82vh)!important;
          max-height:92vh!important;
          overflow:hidden!important;
          border:1px solid #303741!important;
          border-radius:15px!important;
          background:#111419!important;
          color:#fff!important;
          box-shadow:0 28px 90px rgb(0 0 0 / 62%),0 0 0 1px rgb(255 255 255 / 2%)!important;
          isolation:isolate!important;
          animation:ps-profile-dialog-in 140ms cubic-bezier(.2,.8,.2,1) both;
        }
        .ps-community-astro-stars{
          position:absolute!important;z-index:1!important;top:0!important;left:0!important;
          width:100%!important;height:100%!important;pointer-events:none!important;
          transform:translateY(0)!important;animation:psCommunityAstroSnow 5s linear infinite!important;
        }
        .ps-community-astro-stars-2{animation-delay:-1.64s!important}
        .ps-community-astro-stars-3{animation-delay:-2.3s!important}
        .ps-community-astro-stars-4{animation-delay:-3.3s!important}
        .ps-community-astro-star{
          position:absolute!important;z-index:1!important;width:3px!important;height:3px!important;
          border-radius:50%!important;background:#fff!important;opacity:.7!important;
        }
        .ps-community-astro-star::before,
        .ps-community-astro-star::after{
          content:"";position:absolute!important;z-index:1!important;border-radius:50%!important;
          background:#fff!important;
        }
        .ps-community-astro-star::before{top:80px!important;left:70px!important;width:6px!important;height:6px!important;opacity:.7!important}
        .ps-community-astro-star::after{top:8px!important;left:170px!important;width:8px!important;height:8px!important;opacity:.9!important}
        .ps-community-astro-star-position-1{top:5%!important;left:4%!important}
        .ps-community-astro-star-position-2{top:17%!important;left:19%!important}
        .ps-community-astro-star-position-3{top:9%!important;left:43%!important}
        .ps-community-astro-star-position-4{top:20%!important;left:68%!important}
        .ps-community-astro-star-position-5{top:3%!important;left:83%!important}
        .ps-community-astro-star-position-6{top:14%!important;left:94%!important}
        .ps-community-astro-star-position-7{top:5%!important;left:56%!important}
        .ps-community-astro-astronaut{
          position:absolute!important;z-index:2!important;top:calc(50% - 150px)!important;left:calc(50% - 125px)!important;
          width:250px!important;height:300px!important;transform-origin:50% 50%!important;
          animation:psCommunityAstroAstronaut 5s linear infinite!important;
          pointer-events:none!important;
        }
        .ps-community-astro-schoolbag{
          position:absolute!important;z-index:1!important;top:75px!important;left:75px!important;
          width:100px!important;height:150px!important;background:#94b7ca!important;
          border-radius:50px 50px 0 0 / 30px 30px 0 0!important;
        }
        .ps-community-astro-head{
          position:absolute!important;z-index:3!important;top:34px!important;left:76.5px!important;
          width:97px!important;height:80px!important;border-radius:50%!important;
          background:linear-gradient(90deg,#e3e8eb 0 50%,#fbfdfa 50% 100%)!important;
        }
        .ps-community-astro-head::before{
          content:"";position:absolute!important;top:27.5px!important;left:-4px!important;width:12px!important;height:25px!important;
          border-radius:5px!important;background:#618095!important;box-shadow:92px 0 0 #618095!important;
        }
        .ps-community-astro-head::after{
          content:"";position:absolute!important;top:15px!important;left:18.5px!important;width:60px!important;height:50px!important;
          border-radius:15px!important;background:linear-gradient(180deg,#15aece 0 50%,#0391bf 50% 100%)!important;
        }
        .ps-community-astro-body{
          position:absolute!important;z-index:2!important;top:105px!important;left:84.5px!important;
          width:85px!important;height:100px!important;border-radius:40px / 20px!important;
          background:linear-gradient(90deg,#e3e8eb 0 50%,#fbfdfa 50% 100%)!important;
        }
        .ps-community-astro-panel{
          position:absolute!important;top:20px!important;left:12.5px!important;width:60px!important;height:40px!important;
          background:#b7cceb!important;
        }
        .ps-community-astro-panel::before{
          content:"";position:absolute!important;top:9px!important;left:7px!important;width:30px!important;height:5px!important;
          background:#fbfdfa!important;box-shadow:0 9px 0 #fbfdfa,0 18px 0 #fbfdfa!important;
        }
        .ps-community-astro-panel::after{
          content:"";position:absolute!important;top:9px!important;right:7px!important;width:8px!important;height:8px!important;
          border-radius:50%!important;background:#fbfdfa!important;box-shadow:0 14px 0 2px #fbfdfa!important;
        }
        .ps-community-astro-arm{
          position:absolute!important;z-index:2!important;top:121px!important;width:80px!important;height:30px!important;
        }
        .ps-community-astro-arm-left{left:30px!important;border-radius:0 0 0 39px!important;background:#e3e8eb!important}
        .ps-community-astro-arm-right{right:30px!important;border-radius:0 0 39px 0!important;background:#fbfdfa!important}
        .ps-community-astro-arm::before{
          content:"";position:absolute!important;top:-40px!important;width:30px!important;height:70px!important;
        }
        .ps-community-astro-arm-left::before{
          left:0!important;border-radius:50px 50px 0 120px / 50px 50px 0 110px!important;background:#e3e8eb!important;
        }
        .ps-community-astro-arm-right::before{
          right:0!important;border-radius:50px 50px 120px 0 / 50px 50px 110px 0!important;background:#fbfdfa!important;
        }
        .ps-community-astro-arm::after{
          content:"";position:absolute!important;top:-24px!important;width:30px!important;height:10px!important;
        }
        .ps-community-astro-arm-left::after{left:0!important;background:#6e91a4!important}
        .ps-community-astro-arm-right::after{right:0!important;background:#b6d2e0!important}
        .ps-community-astro-leg{
          position:absolute!important;z-index:2!important;bottom:70px!important;width:30px!important;height:40px!important;
        }
        .ps-community-astro-leg-left{left:76px!important;transform:rotate(20deg)!important;background:#e3e8eb!important}
        .ps-community-astro-leg-right{right:73px!important;transform:rotate(-20deg)!important;background:#fbfdfa!important}
        .ps-community-astro-leg::before{
          content:"";position:absolute!important;bottom:-26px!important;width:50px!important;height:25px!important;
        }
        .ps-community-astro-leg-left::before{
          left:-20px!important;border-radius:30px 0 0 0!important;border-bottom:10px solid #6d96ac!important;background:#e3e8eb!important;
        }
        .ps-community-astro-leg-right::before{
          right:-20px!important;border-radius:0 30px 0 0!important;border-bottom:10px solid #b0cfe4!important;background:#fbfdfa!important;
        }
        .ps-community-astro-loader-label{
          position:absolute!important;top:calc(50% + 170px)!important;left:50%!important;z-index:3!important;
          transform:translateX(-50%)!important;color:#e8edf4!important;font-size:13px!important;
          font-weight:650!important;letter-spacing:.04em!important;white-space:nowrap!important;
        }
        @keyframes psCommunityAstroSnow{
          0%{opacity:0;transform:translateY(0)}
          20%{opacity:1}
          100%{opacity:1;transform:translateY(650px)}
        }
        @keyframes psCommunityAstroAstronaut{
          0%{transform:rotate(0deg)}
          100%{transform:rotate(360deg)}
        }
        @media(max-width:540px){
          .ps-community-profile-loader-card{
            width:min(100%,438px)!important;
            height:min(680px,88vh)!important;
            min-height:min(520px,82vh)!important;
            border-radius:13px!important;
          }
          .ps-community-astro-astronaut{
            /* Keep the original coordinate system so every suit piece scales together. */
            width:250px!important;height:300px!important;
            top:calc(50% - 150px)!important;left:calc(50% - 125px)!important;
            transform-origin:50% 50%!important;
            animation:psCommunityAstroAstronautMobile 3.6s ease-in-out infinite!important;
          }
          .ps-community-astro-loader-label{top:calc(50% + 135px)!important}
        }
        @keyframes psCommunityAstroAstronautMobile{
          0%,100%{transform:scale(.66) translateY(0)}
          50%{transform:scale(.66) translateY(-8px)}
        }
        @media(prefers-reduced-motion:reduce){
          .ps-community-astro-stars,.ps-community-astro-astronaut{animation:none!important}
        }

        /* Meetings variant: the astronaut scene fills the complete room canvas. */
        .ps-community-profile-loader-card.ps-community-profile-loader-meeting{
          position:absolute!important;
          inset:0!important;
          z-index:4!important;
          display:block!important;
          width:100%!important;
          height:100%!important;
          min-width:100%!important;
          min-height:100%!important;
          max-width:none!important;
          max-height:none!important;
          flex:1 1 auto!important;
          overflow:hidden!important;
          box-sizing:border-box!important;
          border:0!important;
          border-radius:0!important;
          background:radial-gradient(ellipse at 50% 48%,#151c28 0%,#0e1420 48%,#080d16 100%)!important;
          box-shadow:none!important;
          isolation:isolate!important;
          animation:psCommunityMeetingSceneIn .38s ease-out both!important;
        }
        .ps-community-profile-loader-meeting .ps-community-astro-stars{
          z-index:1!important;
          opacity:.58!important;
          animation:psCommunityMeetingStars 12s linear infinite!important;
        }
        .ps-community-profile-loader-meeting .ps-community-astro-stars-2{animation-delay:-3s!important}
        .ps-community-profile-loader-meeting .ps-community-astro-stars-3{animation-delay:-6s!important}
        .ps-community-profile-loader-meeting .ps-community-astro-stars-4{animation-delay:-9s!important}
        .ps-community-profile-loader-meeting .ps-community-astro-star{
          background:#dbe5f4!important;
          box-shadow:0 0 8px rgb(190 211 241 / 30%)!important;
        }
        .ps-community-astro-meeting-moon{
          position:absolute!important;
          top:clamp(24px,6.5vh,76px)!important;
          left:clamp(22px,4.5vw,66px)!important;
          z-index:2!important;
          width:clamp(34px,4.2vw,52px)!important;
          height:clamp(34px,4.2vw,52px)!important;
          border-radius:50%!important;
          background:radial-gradient(circle at 32% 27%,#f3f0e9 0%,#cbd0d7 42%,#8b98a9 78%,#586677 100%)!important;
          box-shadow:0 0 0 5px rgb(198 211 229 / 4%),0 0 28px rgb(187 207 237 / 18%),inset -7px -5px 12px rgb(22 31 44 / 24%)!important;
          animation:psCommunityMeetingMoonGlow 5s ease-in-out infinite!important;
        }
        .ps-community-astro-meeting-moon::after{
          content:"";
          position:absolute!important;
          width:clamp(84px,13vw,170px)!important;
          height:clamp(42px,7vw,90px)!important;
          top:50%!important;
          left:50%!important;
          border:1px solid rgb(191 207 228 / 16%)!important;
          border-left-color:transparent!important;
          border-bottom-color:transparent!important;
          border-radius:50%!important;
          transform:translate(-18%,-48%) rotate(25deg)!important;
          pointer-events:none!important;
        }
        .ps-community-astro-meeting-moon-crater{
          position:absolute!important;
          display:block!important;
          border-radius:50%!important;
          background:rgb(94 109 128 / 17%)!important;
          box-shadow:inset 1px 1px 2px rgb(51 62 78 / 18%)!important;
        }
        .ps-moon-crater-one{width:8px!important;height:8px!important;top:13px!important;left:12px!important}
        .ps-moon-crater-two{width:5px!important;height:5px!important;top:26px!important;left:29px!important}
        .ps-moon-crater-three{width:4px!important;height:4px!important;top:9px!important;left:31px!important}
        .ps-community-profile-loader-meeting .ps-community-astro-astronaut{
          top:50%!important;
          left:50%!important;
          width:250px!important;
          height:300px!important;
          z-index:3!important;
          animation:psCommunityMeetingAstronautDeparture 9.5s cubic-bezier(.42,0,.22,1) infinite!important;
          will-change:transform,opacity!important;
        }
        .ps-community-profile-loader-meeting .ps-community-astro-loader-label{
          top:auto!important;
          right:0!important;
          bottom:clamp(28px,6vh,64px)!important;
          left:0!important;
          width:100%!important;
          transform:none!important;
          color:#e6edf7!important;
          font-size:12px!important;
          font-weight:760!important;
          letter-spacing:.24em!important;
          text-align:center!important;
          text-shadow:0 2px 18px rgb(210 225 241 / 18%)!important;
        }
        @keyframes psCommunityMeetingAstronautDeparture{
          0%{
            opacity:.08;
            transform:translate(-50%,-50%) translate3d(-35vw,-30vh,0) rotate(-42deg) scale(.23);
          }
          8%{
            opacity:.92;
          }
          40%{
            opacity:1;
            transform:translate(-50%,-50%) translate3d(-8vw,-7vh,0) rotate(126deg) scale(.67);
          }
          72%{
            opacity:.98;
            transform:translate(-50%,-50%) translate3d(18vw,13vh,0) rotate(252deg) scale(.48);
          }
          94%,100%{
            opacity:.12;
            transform:translate(-50%,-50%) translate3d(38vw,28vh,0) rotate(360deg) scale(.22);
          }
        }
        @keyframes psCommunityMeetingMoonGlow{
          0%,100%{filter:brightness(.94);box-shadow:0 0 0 5px rgb(198 211 229 / 4%),0 0 22px rgb(187 207 237 / 14%),inset -7px -5px 12px rgb(22 31 44 / 24%)}
          50%{filter:brightness(1.08);box-shadow:0 0 0 6px rgb(198 211 229 / 5%),0 0 34px rgb(187 207 237 / 22%),inset -7px -5px 12px rgb(22 31 44 / 24%)}
        }
        @keyframes psCommunityMeetingStars{
          0%{transform:translate3d(0,-3%,0);opacity:.22}
          50%{opacity:.72}
          100%{transform:translate3d(2%,8%,0);opacity:.3}
        }
        @keyframes psCommunityMeetingSceneIn{
          from{opacity:0}
          to{opacity:1}
        }
        @media(max-width:760px){
          .ps-community-astro-meeting-moon{
            top:clamp(22px,5vh,42px)!important;
            left:clamp(18px,5vw,32px)!important;
            width:36px!important;
            height:36px!important;
          }
          .ps-community-profile-loader-meeting .ps-community-astro-astronaut{
            animation-name:psCommunityMeetingAstronautDepartureMobile!important;
          }
          @keyframes psCommunityMeetingAstronautDepartureMobile{
            0%{opacity:.08;transform:translate(-50%,-50%) translate3d(-31vw,-27vh,0) rotate(-42deg) scale(.19)}
            8%{opacity:.92}
            42%{opacity:1;transform:translate(-50%,-50%) translate3d(-5vw,-5vh,0) rotate(140deg) scale(.52)}
            76%{opacity:.98;transform:translate(-50%,-50%) translate3d(15vw,13vh,0) rotate(280deg) scale(.37)}
            94%,100%{opacity:.1;transform:translate(-50%,-50%) translate3d(31vw,25vh,0) rotate(360deg) scale(.18)}
          }
        }
        @media(prefers-reduced-motion:reduce){
          .ps-community-profile-loader-meeting,
          .ps-community-profile-loader-meeting .ps-community-astro-stars,
          .ps-community-profile-loader-meeting .ps-community-astro-astronaut,
          .ps-community-profile-loader-meeting .ps-community-astro-loader-label,
          .ps-community-astro-meeting-moon{
            animation:none!important;
          }
          .ps-community-profile-loader-meeting .ps-community-astro-astronaut{
            opacity:1!important;
            transform:translate(-50%,-50%) scale(.55)!important;
          }
        }
      `}</style>
    </div>
  );
}
