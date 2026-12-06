import Image from "next/image";
import Link from "next/link";
import {
  Camera,
  ChevronRight,
  Mic,
  Monitor,
  Play,
  Smartphone,
} from "lucide-react";
import styles from "./page.module.css";

export const metadata = {
  title: "Permisos de audio y vídeo | PeakScore",
  description:
    "Guía para habilitar el micrófono y la cámara en PeakScore.",
};

function VideoGuideCard({
  title,
  description,
  tag,
  camera = false,
}: {
  title: string;
  description: string;
  tag: string;
  camera?: boolean;
}) {
  return (
    <article className={styles.videoCard}>
      <div className={styles.videoPreview} role="img" aria-label={`Vista previa del tutorial: ${title}`}>
        <div className={styles.videoGlow} />
        <div className={styles.videoDeviceIcon}>
          {camera ? <Camera size={31} strokeWidth={1.55} /> : <Mic size={31} strokeWidth={1.55} />}
        </div>
        <div className={styles.playMark}>
          <Play size={19} fill="currentColor" />
        </div>
        <span className={styles.videoFlag}>TUTORIAL</span>
        <span className={styles.videoSoon}>Vídeo próximamente</span>
      </div>
      <div className={styles.videoInfo}>
        <span className={styles.videoTag}>{tag}</span>
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
    </article>
  );
}

export default function PermissionHelpPage() {
  return (
    <main className={styles.helpPage}>
      <div className={styles.pageShell}>
        <aside className={styles.sidebar}>
          <Link href="/" className={styles.sidebarBrand} aria-label="Volver a PeakScore">
            <Image
              src="/images/branding/peakscore-navbar-logo.png"
              alt="Símbolo de PeakScore"
              width={54}
              height={54}
              priority
              unoptimized
              className={styles.brandImage}
            />
            <span>PeakScore</span>
          </Link>

          <nav className={styles.stairNav} aria-label="Apartados de permisos">
            <a className={`${styles.stairItem} ${styles.stairActive}`} href="#permisos" aria-current="page">
              <span className={styles.stairLine} aria-hidden="true" />
              <span>Permisos</span>
            </a>
            <a className={`${styles.stairItem} ${styles.stairOne}`} href="#microfono">
              <span className={styles.stairLine} aria-hidden="true" />
              <span>Micrófono</span>
            </a>
            <a className={`${styles.stairItem} ${styles.stairTwo}`} href="#camara">
              <span className={styles.stairLine} aria-hidden="true" />
              <span>Cámara</span>
            </a>
            <a className={`${styles.stairItem} ${styles.stairThree}`} href="#navegador">
              <span className={styles.stairLine} aria-hidden="true" />
              <span>Navegador</span>
            </a>
          </nav>
        </aside>

        <article className={styles.contentColumn}>
          <header className={styles.articleHeader} id="permisos">
            <h1>Permisos de audio y vídeo</h1>
          </header>

          <section className={styles.guideSection} id="microfono">
            <div className={styles.sectionHeading}>
              <span className={styles.sectionNumber}>01</span>
              <div>
                <h2>Micrófono</h2>
                <p>Recupera el acceso cuando el navegador no permite que PeakScore utilice tu micrófono.</p>
              </div>
            </div>
            <div className={styles.guideGrid}>
              <div className={styles.stepsList}>
                <div className={styles.stepRow}>
                  <span className={styles.stepNumber}>1</span>
                  <div>
                    <h3>Abre los permisos del sitio</h3>
                    <p>En la barra de direcciones, pulsa el icono que aparece junto a la dirección de PeakScore.</p>
                  </div>
                </div>
                <div className={styles.stepRow}>
                  <span className={styles.stepNumber}>2</span>
                  <div>
                    <h3>Permite el micrófono</h3>
                    <p>Busca «Micrófono» en los permisos y cambia la opción a «Permitir».</p>
                  </div>
                </div>
                <div className={styles.stepRow}>
                  <span className={styles.stepNumber}>3</span>
                  <div>
                    <h3>Vuelve a la sala</h3>
                    <p>Recarga PeakScore y activa de nuevo el micrófono desde los controles de voz.</p>
                  </div>
                </div>
                <p className={styles.guideTip}>Comprueba también que Windows permita al navegador acceder al micrófono.</p>
              </div>
              <VideoGuideCard
                title="Habilitar el micrófono"
                description="Aprende a cambiar el permiso del navegador paso a paso."
                tag="GUÍA DE AUDIO"
              />
            </div>
          </section>

          <section className={styles.guideSection} id="camara">
            <div className={styles.sectionHeading}>
              <span className={styles.sectionNumber}>02</span>
              <div>
                <h2>Cámara</h2>
                <p>El permiso de cámara es independiente del micrófono. Puedes habilitar uno sin activar el otro.</p>
              </div>
            </div>
            <div className={styles.guideGrid}>
              <div className={styles.stepsList}>
                <div className={styles.stepRow}>
                  <span className={styles.stepNumber}>1</span>
                  <div>
                    <h3>Abre los permisos del sitio</h3>
                    <p>Pulsa el icono situado junto a la dirección de PeakScore.</p>
                  </div>
                </div>
                <div className={styles.stepRow}>
                  <span className={styles.stepNumber}>2</span>
                  <div>
                    <h3>Permite la cámara</h3>
                    <p>Localiza «Cámara» y selecciona «Permitir». Si hay varias, elige la que utilizas.</p>
                  </div>
                </div>
                <div className={styles.stepRow}>
                  <span className={styles.stepNumber}>3</span>
                  <div>
                    <h3>Vuelve a la llamada</h3>
                    <p>Recarga la página y activa la cámara desde los controles de vídeo.</p>
                  </div>
                </div>
                <p className={styles.guideTip}>Puedes mantener la cámara apagada y participar solamente con audio.</p>
              </div>
              <VideoGuideCard
                title="Habilitar la cámara"
                description="Comprueba los permisos del sitio y selecciona el dispositivo correcto."
                tag="GUÍA DE VÍDEO"
                camera
              />
            </div>
          </section>

          <section className={styles.browserSection} id="navegador">
            <span className={styles.articleKicker}>OTRAS CONFIGURACIONES</span>
            <h2>Ajustes del navegador</h2>
            <p className={styles.browserIntro}>Si el permiso sigue bloqueado, revisa también los ajustes de privacidad de tu navegador y del sistema operativo.</p>
            <div className={styles.browserList}>
              <div className={styles.browserItem}>
                <Monitor size={19} />
                <div><h3>Chrome y Edge</h3><p>Abre los permisos del sitio desde el icono junto a la barra de direcciones.</p></div>
              </div>
              <div className={styles.browserItem}>
                <Monitor size={19} />
                <div><h3>Firefox</h3><p>Abre los permisos del sitio y elimina el bloqueo para volver a solicitar acceso.</p></div>
              </div>
              <div className={styles.browserItem}>
                <Smartphone size={19} />
                <div><h3>Safari y móviles</h3><p>Revisa los permisos del sitio y los permisos de cámara y micrófono en los ajustes del dispositivo.</p></div>
              </div>
            </div>
          </section>

          <footer className={styles.pageFooter}>
            <span>PeakScore</span>
            <span>Guía de permisos de dispositivos</span>
          </footer>
        </article>
      </div>
    </main>
  );
}
