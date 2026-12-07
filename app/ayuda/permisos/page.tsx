import Image from "next/image";
import Link from "next/link";
import {
  Camera,
  ChevronDown,
  LockKeyhole,
  Mic,
  Monitor,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import styles from "./page.module.css";

export const metadata = {
  title: "Permisos de audio y vídeo | PeakScore",
  description: "Guía para habilitar el micrófono y la cámara en PeakScore.",
};

type DeviceType = "microphone" | "camera";
type VisualType = "site-menu" | "permission-setting";

function PermissionVisual({
  device,
  visual,
}: {
  device: DeviceType;
  visual: VisualType;
}) {
  const isMic = device === "microphone";
  const deviceLabel = isMic ? "Micrófono" : "Cámara";
  const DeviceIcon = isMic ? Mic : Camera;

  return (
    <div
      className={styles.instructionVisual}
      role="img"
      aria-label={
        visual === "site-menu"
          ? "Representación de la barra del navegador y el menú de información del sitio"
          : `Representación del permiso de ${deviceLabel.toLowerCase()} configurado como Permitir`
      }
    >
      <div className={styles.browserFrame}>
        <div className={styles.browserToolbar}>
          <div className={styles.browserDots}>
            <span />
            <span />
            <span />
          </div>
          <div className={styles.browserAddress}>
            <LockKeyhole size={12} />
            <span>peakscore.app</span>
          </div>
          <div className={styles.browserToolbarAction}>
            <span className={styles.siteControlIcon}><SlidersIcon /></span>
          </div>
        </div>

        {visual === "site-menu" ? (
          <div className={styles.sitePopover}>
            <div className={styles.sitePopoverTitle}>
              <LockKeyhole size={15} />
              <strong>Información del sitio</strong>
            </div>
            <p>peakscore.app</p>
            <div className={styles.sitePopoverDivider} />
            <div className={styles.sitePopoverAction}>
              <span>Configuración del sitio</span>
              <span className={styles.openArrow}>↗</span>
            </div>
          </div>
        ) : (
          <div className={styles.permissionPanel}>
            <div className={styles.permissionPanelHeading}>
              <span className={styles.permissionPanelIcon}><DeviceIcon size={17} /></span>
              <div>
                <strong>{deviceLabel}</strong>
                <small>Permisos de este sitio</small>
              </div>
            </div>
            <div className={styles.permissionChoice}>
              <span>Acceso a {isMic ? "tu micrófono" : "tu cámara"}</span>
              <span className={styles.allowChoice}>Permitir <ChevronDown size={13} /></span>
            </div>
            <div className={styles.permissionState}>
              <span />
              El acceso está habilitado para PeakScore
            </div>
          </div>
        )}
      </div>
      <span className={styles.visualCaption}>
        {visual === "site-menu"
          ? "Ubica los ajustes del sitio junto a la dirección web"
          : `Selecciona «Permitir» para ${deviceLabel.toLowerCase()}`}
      </span>
    </div>
  );
}

function SlidersIcon() {
  return (
    <svg viewBox="0 0 20 20" width="15" height="15" fill="none" aria-hidden="true">
      <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="7" cy="5" r="2" fill="#F8F8FF" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="13" cy="10" r="2" fill="#F8F8FF" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="8" cy="15" r="2" fill="#F8F8FF" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

function PermissionGuide({
  device,
}: {
  device: DeviceType;
}) {
  const isMic = device === "microphone";
  const deviceLabel = isMic ? "micrófono" : "cámara";

  return (
    <section className={styles.guideSection} id={isMic ? "microfono" : "camara"}>
      <div className={styles.sectionHeading}>
        <h2>{isMic ? "Habilitar el micrófono" : "Habilitar la cámara"}</h2>
        <p>
          {isMic
            ? "Si bloqueaste el acceso, puedes cambiar el permiso desde la configuración del sitio."
            : "La cámara tiene un permiso independiente. Sigue estos pasos para habilitarla."}
        </p>
      </div>

      <div className={styles.instructionSequence}>
        <section className={styles.instructionStep}>
          <div className={styles.stepCopy}>
            <span className={styles.stepNumber}>1</span>
            <div>
              <h3>Abre los ajustes del sitio</h3>
              <p>
                En la barra de direcciones de tu navegador, selecciona el icono
                situado a la izquierda de la dirección de PeakScore.
              </p>
            </div>
          </div>
          <PermissionVisual device={device} visual="site-menu" />
        </section>

        <section className={styles.instructionStep}>
          <div className={styles.stepCopy}>
            <span className={styles.stepNumber}>2</span>
            <div>
              <h3>Permite el acceso al {deviceLabel}</h3>
              <p>
                Busca la opción «{isMic ? "Micrófono" : "Cámara"}» y cambia el
                permiso a «Permitir». Si aparecen varios dispositivos, elige
                el que utilizas.
              </p>
            </div>
          </div>
          <PermissionVisual device={device} visual="permission-setting" />
        </section>

        <section className={styles.instructionStep}>
          <div className={styles.stepCopy}>
            <span className={styles.stepNumber}>3</span>
            <div>
              <h3>Vuelve a PeakScore</h3>
              <p>
                Regresa a la sala y pulsa «Reintentar». Si el navegador te lo
                solicita, confirma el permiso para continuar.
              </p>
            </div>
          </div>
          <div className={styles.finishNote}>
            <ShieldCheck size={18} />
            <p>
              {isMic
                ? "Comprueba que Windows también permita al navegador utilizar el micrófono."
                : "Puedes participar en el canal de voz aunque decidas mantener la cámara apagada."}
            </p>
          </div>
        </section>
      </div>
    </section>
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

          <nav className={styles.helpNav} aria-label="Apartados de permisos">
            <div className={styles.navSectionLabel}>GUÍAS</div>
            <a className={`${styles.navItem} ${styles.navItemActive}`} href="#permisos" aria-current="page">
              Permisos
            </a>
            <a className={styles.navSubItem} href="#microfono">Micrófono</a>
            <a className={styles.navSubItem} href="#camara">Cámara</a>
            <a className={styles.navSubItem} href="#navegador">Ajustes del navegador</a>
          </nav>
        </aside>

        <article className={styles.contentColumn}>
          <header className={styles.articleHeader} id="permisos">
            <h1>Permisos de audio y vídeo</h1>
            <p>
              Aprende a recuperar el acceso a tus dispositivos cuando el
              navegador lo haya bloqueado.
            </p>
          </header>

          <PermissionGuide device="microphone" />
          <PermissionGuide device="camera" />

          <section className={styles.browserSection} id="navegador">
            <span className={styles.articleKicker}>OTRAS CONFIGURACIONES</span>
            <h2>Ajustes del navegador</h2>
            <p className={styles.browserIntro}>
              Si el permiso sigue bloqueado, revisa también los ajustes de
              privacidad del navegador y del sistema operativo.
            </p>
            <div className={styles.browserList}>
              <div className={styles.browserItem}>
                <Monitor size={19} />
                <div>
                  <h3>Chrome y Edge</h3>
                  <p>
                    Abre los permisos del sitio desde el icono junto a la
                    barra de direcciones.
                  </p>
                </div>
              </div>
              <div className={styles.browserItem}>
                <Monitor size={19} />
                <div>
                  <h3>Firefox</h3>
                  <p>
                    Abre los permisos del sitio y elimina el bloqueo para
                    volver a solicitar acceso.
                  </p>
                </div>
              </div>
              <div className={styles.browserItem}>
                <Smartphone size={19} />
                <div>
                  <h3>Safari y móviles</h3>
                  <p>
                    Revisa los permisos del sitio y los permisos de cámara y
                    micrófono en los ajustes del dispositivo.
                  </p>
                </div>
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
