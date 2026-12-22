import { KOS_LOGO_PATHS } from "@/components/KosLogo";
import { nameSeed, posterFor } from "@/lib/live-colour";

/** A square with the KOS corners. */
const cut = (x: number, y: number, side: number, corner = side * 0.24) =>
  `M${x} ${y}h${side - corner}l${corner} ${corner}v${side - corner}h${corner - side}l${-corner} ${-corner}z`;

/**
 * Artwork for a project without a picture, drawn from its name out of the
 * logo's own shapes. The same name always gets the same drawing.
 */
export function DrawnArt({
  name,
  initials = true,
}: {
  name: string;
  initials?: boolean;
}) {
  const poster = posterFor(name);
  const kind = Math.floor(nameSeed(name) / 8) % 5;
  const { shape, spark, ink } = poster;
  return (
    <span
      aria-hidden
      className="relative block h-full w-full overflow-hidden [container-type:size]"
      style={{ background: poster.field }}
    >
      <svg
        viewBox="0 0 400 400"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
      >
        {kind === 0 ? (
          <>
            <g data-layer="far" fill="none" stroke={shape} strokeWidth="26">
              <path d={cut(150, 40, 330)} />
              <path d={cut(210, 100, 210)} />
            </g>
            <path data-layer="near" d={cut(268, 158, 94)} fill={spark} />
          </>
        ) : kind === 1 ? (
          <>
            <g data-layer="far" fill={shape}>
              <path d={cut(60, 250, 120)} />
              <path d={cut(160, 130, 160)} />
            </g>
            <path data-layer="near" d={cut(270, 40, 104)} fill={spark} />
          </>
        ) : kind === 2 ? (
          <>
            <g data-layer="far" fill={shape}>
              <path
                d={KOS_LOGO_PATHS[1]}
                transform="translate(120 -10) scale(3.4)"
              />
            </g>
            <path data-layer="near" d={cut(284, 262, 84)} fill={spark} />
          </>
        ) : kind === 3 ? (
          <>
            <g data-layer="far" fill={shape}>
              {[-120, 0, 120, 240, 360].map((x) => (
                <path key={x} d={`M${x} 460l520-520h58l-520 520z`} />
              ))}
            </g>
            <path data-layer="near" d={cut(236, 150, 120)} fill={spark} />
          </>
        ) : (
          <>
            <g data-layer="far" fill={shape}>
              <path
                fillRule="evenodd"
                d={KOS_LOGO_PATHS[2]}
                transform="translate(-230 -20) scale(2.9 3.4)"
              />
            </g>
            <path data-layer="near" d={cut(300, 60, 74)} fill={spark} />
          </>
        )}
      </svg>
      {initials ? (
        <span
          className="absolute left-[9cqmin] top-1/2 -translate-y-1/2 text-[46cqmin] font-semibold leading-none tracking-[-0.06em]"
          style={{ color: ink }}
        >
          {[...name.trim()].slice(0, 2).join("").toUpperCase()}
        </span>
      ) : null}
    </span>
  );
}
