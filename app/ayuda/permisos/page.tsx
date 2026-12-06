import Link from "next/link";
import {
  Camera,
  Check,
  ChevronRight,
  CircleHelp,
  ExternalLink,
  Headphones,
  LockKeyhole,
  Mic,
  Monitor,
  Play,
  ShieldCheck,
  Smartphone,
  Video,
  Volume2,
} from "lucide-react";
import styles from "./page.module.css";

export const metadata = {
  title: "Permisos de audio y vídeo | Ayuda PeakScore",
  description:
    "Aprende a habilitar el micrófono y la cámara para usar los canales de voz y las videollamadas de PeakScore.",
};

function VideoGuideCard({
  title,
  description,
  tag,
}: {
  title: string;
  description: string;
  tag: string;
}) {
  return (
    <article className={styles.videoCard}>
      <div className={styles.videoPreview} aria-label={`Espacio para el vídeo: ${title}`}>
        <div className={styles.videoBrowserBar}>
          <span />
          <span />
          <span />
          <div className={styles.videoAddress}>ayuda.peakscore.app</div>
        </div>
        <div className={styles.videoArtwork}>
          <div className={styles.videoArtworkGlow} />
          <div className={styles.videoIcon}>
            {title.toLowerCase().includes("cámara") ? (
              <Camera size={27} strokeWidth={1.7} />
            ) : (
              <Mic size={27} strokeWidth={1.7} />
            )}
          </div>
          <div className={styles.playMark}>
            <Play size={19} fill="currentColor" />
          </div>
          <span className={styles.videoDuration}>GUÍA VISUAL</span>
        </div>
      </div>
      <div className={styles.videoInfo}>
        <span className={styles.videoTag}>{tag}</span>
        <h3>{title}</h3>
        <p>{description}</p>
        <span className={styles.videoComingSoon}>Vídeo explicativo próximamente</span>
      </div>
    </article>
  );
}

export default function PermissionHelpPage() {
  return (
    <main className={styles.helpPage}>
      <div className={styles.pageShell}>
        <aside className={styles.sidebar}>
          <Link href="/" className={styles.sidebarBrand}>
            <span className={styles.brandMark}>P</span>
            <span>
              <strong>PeakScore</strong>
              <small>CENTRO DE AYUDA</small>
            </span>
          </Link>

          <div className={styles.sidebarIntro}>
            <span className={styles.eyebrow}>NAVEGACIÓN</span>
            <h2>¿Qué necesitas resolver?</h2>
            <p>Encuentra una guía y vuelve a tu actividad.</p>
          </div>

          <nav className={styles.sectionNav} aria-label="Apartados de ayuda">
            <span className={styles.navHeading}>APARTADOS</span>
            <a className={styles.navMainActive} href="#permisos" aria-current="page">
              <span className={styles.navIcon}><ShieldCheck size={17} /></span>
              <span>Permisos</span>
              <span className={styles.navIndex}>01</span>
            </a>
            <div className={styles.navSubItems}>
              <a href="#microfono">Micrófono</a>
              <a href="#camara">Cámara</a>
              <a href="#navegador">Ajustes del navegador</a>
            </div>
          </nav>

          <div className={styles.sidebarHelp}>
            <div className={styles.sidebarHelpIcon}><CircleHelp size={18} /></div>
            <strong>¿Aún tienes problemas?</strong>
            <p>Revisa los pasos de solución antes de volver a entrar al canal.</p>
            <a href="#solucion">Ver soluciones <ChevronRight size={14} /></a>
          </div>

          <div className={styles.sidebarFooter}>
            <span className={styles.statusDot} />
            Guías de PeakScore
          </div>
        </aside>

        <div className={styles.contentColumn}>
          <div className={styles.breadcrumbs}>
            <Link href="/">PeakScore</Link>
            <ChevronRight size={14} />
            <span>Centro de ayuda</span>
            <ChevronRight size={14} />
            <strong>Permisos</strong>
          </div>

          <section className={styles.hero} id="permisos">
            <div className={styles.heroCopy}>
              <span className={styles.heroPill}><Volume2 size={14} /> AUDIO Y VÍDEO</span>
              <h1>Activa tu micrófono y cámara</h1>
              <p>
                ¿El navegador bloqueó tus dispositivos? Aquí encontrarás los pasos
                para recuperar el acceso y volver a conversar en PeakScore.
              </p>
              <a className={styles.heroLink} href="#navegador">
                Ver cómo habilitar los permisos <ChevronRight size={16} />
              </a>
            </div>
            <div className={styles.heroArt} aria-hidden="true">
              <div className={`${styles.heroOrb} ${styles.heroOrbOne}`} />
              <div className={`${styles.heroOrb} ${styles.heroOrbTwo}`} />
              <div className={styles.deviceTile}><Mic size={25} /></div>
              <div className={styles.deviceTileSmall}><Camera size={21} /></div>
              <div className={styles.heroCheck}><Check size={17} /></div>
              <span className={styles.heroArtCaption}>TUS DISPOSITIVOS<br />BAJO TU CONTROL</span>
            </div>
          </section>

          <div className={styles.privacyNote}>
            <div className={styles.privacyIcon}><LockKeyhole size={19} /></div>
            <div>
              <strong>Tu privacidad es importante</strong>
              <p>PeakScore solicita acceso al micrófono o a la cámara cuando intentas utilizar esas funciones. Tú decides cuándo permitirlo.</p>
            </div>
          </div>

          <section className={styles.quickSection} aria-labelledby="quick-title">
            <div className={styles.sectionHeading}>
              <span className={styles.eyebrow}>EMPIEZA POR AQUÍ</span>
              <h2 id="quick-title">¿Qué permiso necesitas habilitar?</h2>
              <p>Selecciona el dispositivo que está presentando el problema.</p>
            </div>
            <div className={styles.quickGrid}>
              <a href="#microfono" className={styles.quickCard}>
                <span className={styles.quickIcon}><Mic size={21} /></span>
                <span className={styles.quickText}>
                  <strong>Micrófono</strong>
                  <small>No puedo hablar en el canal de voz.</small>
                </span>
                <ChevronRight size={18} className={styles.quickArrow} />
              </a>
              <a href="#camara" className={styles.quickCard}>
                <span className={styles.quickIcon}><Camera size={21} /></span>
                <span className={styles.quickText}>
                  <strong>Cámara</strong>
                  <small>Mi vídeo no se muestra en la llamada.</small>
                </span>
                <ChevronRight size={18} className={styles.quickArrow} />
              </a>
            </div>
          </section>

          <section className={styles.guideSection} id="microfono">
            <div className={styles.guideHeader}>
              <span className={styles.sectionNumber}>01</span>
              <div>
                <span className={styles.eyebrow}>PERMISO DEL DISPOSITIVO</span>
                <h2>Habilitar el micrófono</h2>
                <p>Si elegiste «No permitir», el navegador puede recordar esa decisión. Cámbiala desde los permisos del sitio.</p>
              </div>
            </div>
            <div className={styles.guideGrid}>
              <div className={styles.stepsCard}>
                <div className={styles.stepRow}>
                  <span>1</span>
                  <div><strong>Abre los ajustes del sitio</strong><p>En la barra de direcciones, pulsa el icono que aparece junto a la dirección de PeakScore.</p></div>
                </div>
                <div className={styles.stepRow}>
                  <span>2</span>
                  <div><strong>Busca el micrófono</strong><p>En los permisos del sitio, localiza la opción «Micrófono» y selecciona «Permitir».</p></div>
                </div>
                <div className={styles.stepRow}>
                  <span>3</span>
                  <div><strong>Vuelve a PeakScore</strong><p>Recarga la página y activa nuevamente el micrófono desde los controles del canal.</p></div>
                </div>
                <div className={styles.tipBox}><ShieldCheck size={17} /><p>Comprueba que el dispositivo seleccionado sea el micrófono que realmente utilizas.</p></div>
              </div>
              <VideoGuideCard
                title="Cómo habilitar el micrófono"
                description="Una demostración paso a paso para recuperar el acceso desde los ajustes del navegador."
                tag="GUÍA DE AUDIO"
              />
            </div>
          </section>

          <section className={styles.guideSection} id="camara">
            <div className={styles.guideHeader}>
              <span className={styles.sectionNumber}>02</span>
              <div>
                <span className={styles.eyebrow}>PERMISO DEL DISPOSITIVO</span>
                <h2>Habilitar la cámara</h2>
                <p>El permiso de cámara es independiente del micrófono. Puedes permitir uno sin habilitar el otro.</p>
              </div>
            </div>
            <div className={styles.guideGrid}>
              <div className={styles.stepsCard}>
                <div className={styles.stepRow}>
                  <span>1</span>
                  <div><strong>Abre los permisos del sitio</strong><p>Pulsa el icono junto a la dirección de PeakScore en tu navegador.</p></div>
                </div>
                <div className={styles.stepRow}>
                  <span>2</span>
                  <div><strong>Permite el uso de la cámara</strong><p>Busca «Cámara» y cambia el permiso a «Permitir». Selecciona la cámara correcta si aparecen varias.</p></div>
                </div>
                <div className={styles.stepRow}>
                  <span>3</span>
                  <div><strong>Regresa a la llamada</strong><p>Recarga PeakScore y vuelve a activar la cámara desde los controles de vídeo.</p></div>
                </div>
                <div className={styles.tipBox}><ShieldCheck size={17} /><p>Puedes mantener la cámara apagada y participar con audio si así lo prefieres.</p></div>
              </div>
              <VideoGuideCard
                title="Cómo habilitar la cámara"
                description="Aprende a cambiar el permiso de vídeo y comprobar que tu cámara esté disponible."
                tag="GUÍA DE VÍDEO"
              />
            </div>
          </section>

          <section className={styles.browserSection} id="navegador">
            <div className={styles.sectionHeading}>
              <span className={styles.eyebrow}>CONFIGURACIÓN</span>
              <h2>Ajustes del navegador</h2>
              <p>El nombre de algunas opciones puede variar según la versión del navegador.</p>
            </div>
            <div className={styles.browserGrid}>
              <article className={styles.browserCard}>
                <div className={styles.browserTop}><Monitor size={19} /><span>ORDENADOR</span></div>
                <h3>Chrome y Edge</h3>
                <p>Abre la configuración del sitio desde el icono junto a la dirección web. Cambia Micrófono y Cámara a «Permitir».</p>
              </article>
              <article className={styles.browserCard}>
                <div className={styles.browserTop}><Monitor size={19} /><span>ORDENADOR</span></div>
                <h3>Firefox</h3>
                <p>Abre los permisos del sitio desde el icono de permisos de la barra de direcciones y elimina el bloqueo para volver a solicitar acceso.</p>
              </article>
              <article className={styles.browserCard}>
                <div className={styles.browserTop}><Smartphone size={19} /><span>MÓVIL Y TABLET</span></div>
                <h3>Safari y navegadores móviles</h3>
                <p>Revisa los permisos del sitio en los ajustes del navegador y también los permisos de micrófono y cámara del sistema.</p>
              </article>
            </div>
          </section>

          <section className={styles.troubleshootSection} id="solucion">
            <div className={styles.troubleshootIcon}><Headphones size={22} /></div>
            <div>
              <span className={styles.eyebrow}>¿NO SE SOLUCIONÓ?</span>
              <h2>Comprueba estos detalles</h2>
              <p>Revisa que el dispositivo esté conectado, que ninguna otra aplicación lo esté utilizando y que el sistema operativo permita al navegador acceder al micrófono y a la cámara.</p>
            </div>
            <a href="#permisos">Volver al inicio <ExternalLink size={14} /></a>
          </section>

          <footer className={styles.pageFooter}>
            <span>PEAKSCORE · CENTRO DE AYUDA</span>
            <span>Guías claras para volver a conectarte.</span>
          </footer>
        </div>
      </div>
    </main>
  );
}
