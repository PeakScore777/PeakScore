"use client";

/**
 * JuegoApp (El Dorado) es un módulo cliente enorme (mundo, Duelos, clanes, crafting…).
 * Si la página de /aprender/el-dorado lo importa directo, ese código viaja dentro del
 * primer bundle de la ruta y bloquea la navegación hasta que todo esté listo.
 * Este archivo SÍ es un componente cliente: por eso next/dynamic puede separar JuegoApp
 * en su propio fragmento y cargarlo después del primer pintado, con una pantalla de
 * espera liviana mientras tanto (un Server Component haciendo el mismo dynamic() no
 * separa el código: ver node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md).
 */
import dynamic from "next/dynamic";

const JuegoApp = dynamic(() => import("@/components/game/JuegoApp"), {
  ssr: false,
  loading: () => <CargandoElDorado />,
});

function CargandoElDorado() {
  return (
    <div
      role="status"
      aria-label="Cargando El Dorado"
      style={{
        display: "grid",
        placeItems: "center",
        gap: 14,
        minHeight: "100dvh",
        background: "#120c08",
        color: "#f3e6c8",
        fontFamily: "ui-rounded, 'Arial Rounded MT Bold', Nunito, system-ui, sans-serif",
      }}
    >
      <div
        style={{
          width: 46,
          height: 46,
          borderRadius: "50%",
          border: "4px solid rgba(243, 230, 200, 0.25)",
          borderTopColor: "#f3b13a",
          animation: "elDoradoGiro 0.8s linear infinite",
        }}
      />
      <p style={{ margin: 0, fontSize: 15, fontWeight: 800, letterSpacing: 0.3 }}>Entrando a El Dorado…</p>
      <style>{"@keyframes elDoradoGiro { to { transform: rotate(360deg); } }"}</style>
    </div>
  );
}

export default function ElDoradoLoader() {
  return <JuegoApp />;
}
