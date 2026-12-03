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

        /* Reuse the profile astronaut as a compact, self-contained VC loading state. */
        .ps-community-profile-loader-card.ps-community-profile-loader-meeting{
          width:min(340px,calc(100vw - 36px))!important;
          height:430px!important;
          min-height:430px!important;
          max-height:430px!important;
          border:1px solid rgb(255 255 255 / 9%)!important;
          border-radius:20px!important;
          background:radial-gradient(ellipse at 50% 42%,#1a2029 0%,#10141b 54%,#090c12 100%)!important;
          box-shadow:0 24px 80px rgb(0 0 0 / 44%),inset 0 1px 0 rgb(255 255 255 / 5%)!important;
        }
        .ps-community-profile-loader-meeting .ps-community-astro-stars{
          opacity:.62!important;
          animation:psCommunityAstroSnow 8s linear infinite!important;
        }
        .ps-community-profile-loader-meeting .ps-community-astro-astronaut{
          top:calc(50% - 150px)!important;
          left:calc(50% - 125px)!important;
          animation:psCommunityMeetingAstronautFloat 3.8s ease-in-out infinite!important;
        }
        .ps-community-profile-loader-meeting .ps-community-astro-loader-label{
          top:calc(50% + 174px)!important;
          color:#f0f3f7!important;
          font-size:13px!important;
          font-weight:750!important;
          letter-spacing:.16em!important;
          text-transform:uppercase!important;
          text-shadow:0 2px 18px rgb(210 225 241 / 18%);
        }
        @keyframes psCommunityMeetingAstronautFloat{
          0%,100%{transform:translate3d(0,0,0) rotate(-2deg)}
          50%{transform:translate3d(0,-9px,0) rotate(2deg)}
        }
        @media(max-width:540px){
          .ps-community-profile-loader-card.ps-community-profile-loader-meeting{
            width:min(320px,calc(100vw - 28px))!important;
            height:400px!important;
            min-height:400px!important;
            max-height:400px!important;
            border-radius:17px!important;
          }
          .ps-community-profile-loader-meeting .ps-community-astro-astronaut{
            top:calc(50% - 150px)!important;
            left:calc(50% - 125px)!important;
            animation:psCommunityMeetingAstronautFloat 3.8s ease-in-out infinite!important;
          }
          .ps-community-profile-loader-meeting .ps-community-astro-loader-label{
            top:calc(50% + 158px)!important;
          }
        }
        @media(prefers-reduced-motion:reduce){
          .ps-community-profile-loader-meeting .ps-community-astro-stars,
          .ps-community-profile-loader-meeting .ps-community-astro-astronaut,
          .ps-community-profile-loader-meeting .ps-community-astro-loader-label{
            animation:none!important;
          }
        }
      `}</style>
    </div>
  );
}
