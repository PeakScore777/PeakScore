/** The NEMESIS wordmark. Drawn for this project: square strokes, open E's, and the I as a blade of light. */
export function Wordmark({ className, accentClass }: { className?: string; accentClass?: string }) {
  return (
    <svg className={className} viewBox="0 0 624 112" role="img" aria-label="NEMESIS" fill="none" stroke="currentColor" strokeWidth="17" strokeMiterlimit="8">
      <path d="M9 108V13L79 99V4" />
      <path d="M108 13H172M108 56H160M108 99H172" />
      <path d="M201 108V14L249 72L297 14V108" />
      <path d="M326 13H390M326 56H378M326 99H390" />
      <path d="M484 13H420V56H476V99H412" />
      <path className={accentClass} d="M519 4V108" strokeWidth="11" />
      <path d="M620 13H556V56H612V99H548" />
    </svg>
  );
}
