/** Drawn on a 391 x 123 canvas. The winner image paints the same shapes. */
export const KOS_LOGO_PATHS = [
  "M0 0H30V66L25 71H0Z",
  "M102 0H123V22L84 62L123 101V123H101L62 84L23 123H1V101Z",
  "M135 0H226V28H258V123H164V94H135ZM169 31L164 36V88L169 93H221L226 88V36L221 31Z",
  "M270 0H289L391 102V123H371L270 22ZM320 0H391V28H320ZM270 94H340V123H270Z",
];

/** The KOS wordmark. Takes its colour from the surrounding text. */
export function KosLogo({ className = "h-[18px]" }: { className?: string }) {
  return (
    <svg
      role="img"
      aria-label="KOS"
      viewBox="0 0 391 123"
      fill="currentColor"
      className={`kos-logo w-auto shrink-0 overflow-visible ${className}`}
    >
      {KOS_LOGO_PATHS.map((d) => (
        <path key={d} fillRule="evenodd" d={d} />
      ))}
    </svg>
  );
}
