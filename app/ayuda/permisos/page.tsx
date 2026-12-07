import Image from "next/image";
import type { ReactNode } from "react";
import {
  Check,
  Monitor,
  Play,
  Trash2,
  Smartphone,
  Video,
} from "lucide-react";
import styles from "./page.module.css";

export const metadata = {
  title: "Permisos de micrófono y cámara | PeakScore",
  description:
    "Guías paso a paso para recuperar el acceso al micrófono y a la cámara en PeakScore.",
};

type Device = "microphone" | "camera";

function ImageSlot({
  assetPath,
  label,
  detail,
}: {
  assetPath: string;
  label: string;
  detail: string;
}) {
  return (
    <figure
      className={styles.imageSlot}
      data-asset-path={assetPath}
    >
      <div className={styles.imageFrame}>
        <Image
          src={assetPath}
          alt={label}
          width={1600}
          height={900}
          sizes="(max-width: 700px) calc(100vw - 48px), 790px"
          className={styles.realGuideImage}
        />
      </div>
      <figcaption>
        <strong>{label}</strong>
        <span>{detail}</span>
      </figcaption>
    </figure>
  );
}

function VideoSlot({
  assetPath,
  title,
  detail,
}: {
  assetPath: string;
  title: string;
  detail: string;
}) {
  return (
    <figure
      className={styles.videoSlot}
      data-video-path={assetPath}
      aria-label={title}
    >
      <div className={styles.videoSlotVisual}>
        <div className={styles.videoHalo} />
        <span className={styles.videoPlay}><Play size={22} fill="currentColor" /></span>
        <span className={styles.videoCornerLabel}><Video size={13} /> VÍDEO</span>
      </div>
      <figcaption>
        <strong>{title}</strong>
        <span>{detail}</span>
        <small>Grabación pendiente de subir</small>
      </figcaption>
    </figure>
  );
}

function InstructionStep({
  number,
  title,
  children,
  childrenVisual,
}: {
  number: number;
  title: string;
  children: ReactNode;
  childrenVisual: ReactNode;
}) {
  return (
    <section className={styles.instructionStep}>
      <div className={styles.stepCopy}>
        <div className={styles.stepText}>
          <h3><strong>Paso {number}:</strong> {title}</h3>
          <p>{children}</p>
        </div>
      </div>
      {childrenVisual}
    </section>
  );
}

function MicrophoneGuide() {
  return (
    <section className={styles.guideSection} id="microfono">
      <header className={styles.guideHeader}>
        <h2>¿Cómo habilitar el micrófono en Chrome?</h2>
        <p>
          Si Chrome recuerda que bloqueaste el micrófono, sigue este recorrido
          para quitar la restricción y volver a hablar en tu sala de PeakScore.
        </p>
      </header>

      <div className={styles.instructionSequence}>
        <InstructionStep
          number={1}
          title="Abre el menú de Chrome"
          children="En la esquina superior derecha del navegador, pulsa los tres puntos para abrir el menú. Después, selecciona Configuración."
          childrenVisual={
            <ImageSlot
              assetPath="/images/help/permissions/chrome-microfono-01-menu.webp"
              label="Menú principal de Chrome"
              detail="Captura 1 · Se debe ver el menú de los tres puntos y la opción Configuración."
            />
          }
        />

        <InstructionStep
          number={2}
          title="Entra en Privacidad y seguridad"
          children="En la barra lateral de Configuración, selecciona Privacidad y seguridad. Luego, abre Configuración de sitios."
          childrenVisual={
            <ImageSlot
              assetPath="/images/help/permissions/chrome-microfono-02-privacidad.webp"
              label="Privacidad y seguridad de Chrome"
              detail="Captura 2 · Se debe distinguir Configuración de sitios."
            />
          }
        />

        <InstructionStep
          number={3}
          title="Abre los permisos del micrófono"
          children="Dentro de Configuración de sitios, busca la sección Permisos y selecciona Micrófono. Chrome mostrará el comportamiento general y las excepciones guardadas para cada página."
          childrenVisual={
            <ImageSlot
              assetPath="/images/help/permissions/chrome-microfono-03-permisos.webp"
              label="Lista de permisos de los sitios"
              detail="Captura 3 · Se deben ver las opciones Cámara y Micrófono."
            />
          }
        />

        <InstructionStep
          number={4}
          title="Elimina el bloqueo guardado para PeakScore"
          children={
            <>
              Busca la sección <strong>«Comportamientos personalizados»</strong>.
              Si PeakScore aparece debajo de <strong>«No puede usar el micrófono»</strong>,
              pulsa el icono <Trash2 className={styles.inlineIcon} size={14} /> que aparece
              a su derecha para eliminar esa excepción. Esto permite que Chrome
              vuelva a preguntarte cuando PeakScore solicite el micrófono.
            </>
          }
          childrenVisual={
            <ImageSlot
              assetPath="/images/help/permissions/chrome-microfono-04-eliminar-excepcion.webp"
              label="Eliminar la excepción de PeakScore"
              detail="Captura pendiente · Mostrar PeakScore en «No puede usar el micrófono» y la papelera a su derecha."
            />
          }
        />

        <InstructionStep
          number={5}
          title="Vuelve a PeakScore y activa el micrófono"
          children={
            <>
              Regresa a la pestaña de PeakScore. Si la sala seguía abierta, recarga
              la página y vuelve a entrar al canal de voz si hace falta. Pulsa el
              botón del micrófono; cuando Chrome muestre la solicitud, selecciona
              <strong> «Permitir»</strong>. Comprueba que el micrófono quede activo
              y que los demás puedan escucharte.
            </>
          }
          childrenVisual={
            <VideoSlot
              assetPath="/videos/help/permissions/peakscore-activar-microfono.mp4"
              title="Volver a la sala y activar el micrófono"
              detail="La grabación mostrará cómo regresar a PeakScore, solicitar el permiso y comprobar que el micrófono funciona."
            />
          }
        />
      </div>

      <div className={styles.completionNote}>
        <Check size={18} />
        <p>Cuando el micrófono esté permitido, ya podrás hablar en el canal de voz.</p>
      </div>
    </section>
  );
}

function CameraGuide() {
  return (
    <section className={styles.guideSection} id="camara">
      <header className={styles.guideHeader}>
        <h2>¿Cómo habilitar la cámara en Chrome?</h2>
        <p>
          El permiso de cámara se administra por separado. Sigue estos pasos
          para permitir que PeakScore utilice tu cámara.
        </p>
      </header>

      <div className={styles.instructionSequence}>
        <InstructionStep
          number={1}
          title="Abre el menú de Chrome"
          children="En la esquina superior derecha del navegador, pulsa los tres puntos y selecciona Configuración."
          childrenVisual={
            <ImageSlot
              assetPath="/images/help/permissions/chrome-microfono-01-menu.webp"
              label="Menú principal de Chrome"
              detail="La misma pantalla inicial de Chrome que se utiliza en la guía del micrófono."
            />
          }
        />

        <InstructionStep
          number={2}
          title="Entra en Privacidad y seguridad"
          children="En la barra lateral, selecciona Privacidad y seguridad. Después, abre Configuración de sitios."
          childrenVisual={
            <ImageSlot
              assetPath="/images/help/permissions/chrome-microfono-02-privacidad.webp"
              label="Privacidad y seguridad de Chrome"
              detail="Este recorrido es igual al del micrófono hasta llegar a los permisos del sitio."
            />
          }
        />

        <InstructionStep
          number={3}
          title="Selecciona Cámara"
          children="En la lista de permisos, pulsa Cámara. Revisa que Chrome permita a los sitios solicitar acceso a este dispositivo."
          childrenVisual={
            <ImageSlot
              assetPath="/images/help/permissions/chrome-camara-03-permiso.webp"
              label="Permiso de cámara en Chrome"
              detail="Captura 3 · Selecciona Cámara en la lista de permisos."
            />
          }
        />

        <InstructionStep
          number={4}
          title="Revisa las excepciones de PeakScore"
          children={
            <>
              Busca la sección <strong>«Comportamientos personalizados»</strong>.
              Si PeakScore aparece debajo de <strong>«No puede usar la cámara»</strong>,
              elimina esa excepción desde el control que aparece a su derecha.
              Si no hay ningún bloqueo guardado, deja que Chrome vuelva a
              solicitar el permiso al entrar en PeakScore.
            </>
          }
          childrenVisual={
            <ImageSlot
              assetPath="/images/help/permissions/chrome-camara-04-eliminar-excepcion.webp"
              label="Excepciones de cámara en Chrome"
              detail="Captura 4 · Revisa la lista de sitios que no pueden utilizar la cámara."
            />
          }
        />

        <InstructionStep
          number={5}
          title="Vuelve a PeakScore y activa la cámara"
          children="Regresa a la sala, recarga si es necesario y pulsa el control de cámara. Cuando Chrome pregunte, selecciona Permitir y comprueba que tu imagen se vea correctamente."
          childrenVisual={
            <VideoSlot
              assetPath="/videos/help/permissions/peakscore-activar-camara.mp4"
              title="Volver a la sala y activar la cámara"
              detail="Vídeo pendiente: regreso a PeakScore, solicitud del permiso y comprobación de imagen."
            />
          }
        />
      </div>
    </section>
  );
}

export default function PermissionHelpPage() {
  return (
    <main className={styles.helpPage}>
      <div className={styles.pageShell}>
        <aside className={styles.sidebar}>

          <nav className={styles.helpNav} aria-label="Guías de permisos">
            <div className={styles.navSectionLabel}>GUÍAS</div>
            <a className={styles.navItem} href="#microfono">Micrófono</a>
            <a className={styles.navItem} href="#camara">Cámara</a>
            <a className={styles.navSubItem} href="#navegador">Ajustes del navegador</a>
          </nav>
        </aside>

        <article className={styles.contentColumn}>
          <header className={styles.articleHeader}>
            <h1>Ayuda con los permisos</h1>
            <p>
              Sigue las instrucciones en orden. Las capturas y vídeos aparecerán
              junto al paso al que corresponden.
            </p>
          </header>

          <MicrophoneGuide />
          <CameraGuide />

          <section className={styles.browserSection} id="navegador">
            <span className={styles.articleKicker}>SI EL ACCESO SIGUE BLOQUEADO</span>
            <h2>Revisa también tu dispositivo</h2>
            <div className={styles.browserList}>
              <div className={styles.browserItem}>
                <Monitor size={19} />
                <div>
                  <h3>Windows</h3>
                  <p>
                    En Configuración de Windows, revisa Privacidad y seguridad
                    y permite que las aplicaciones de escritorio accedan al
                    micrófono o a la cámara.
                  </p>
                </div>
              </div>
              <div className={styles.browserItem}>
                <Smartphone size={19} />
                <div>
                  <h3>Móvil y tablet</h3>
                  <p>
                    Revisa los permisos de cámara y micrófono del navegador en
                    los ajustes del sistema.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <footer className={styles.pageFooter}>
            <span>PeakScore</span>
            <span>Guías de permisos de dispositivos</span>
          </footer>
        </article>
      </div>
    </main>
  );
}
