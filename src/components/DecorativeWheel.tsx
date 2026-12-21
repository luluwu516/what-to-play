import { arcPath, SLICE_COLORS } from "@/lib/wheel";

// SIZE is just the SVG viewBox/coordinate space; the rendered size is driven
// by the host element's responsive width (see `wheel-host` classes below), so
// the wheel shrinks on phones to keep the "Spin" button above the fold.
const SIZE = 280;
const RADIUS = SIZE / 2 - 8;
const CX = SIZE / 2;
const CY = SIZE / 2;

const SLICES = 8;

export function DecorativeWheel() {
  const slice = 360 / SLICES;
  return (
    <div className="wheel-host relative cursor-pointer w-48 sm:w-72 aspect-square">
      <div
        aria-hidden
        className="absolute rounded-full border-2 border-cocoa bg-white shadow-[5px_5px_0_0_var(--cocoa)]"
        style={{ left: 5, top: 5, right: 5, bottom: 5 }}
      />
      <div
        className="absolute left-1/2 -translate-x-1/2 -top-1 z-20"
        style={{
          width: 0,
          height: 0,
          borderLeft: "14px solid transparent",
          borderRight: "14px solid transparent",
          borderTop: "28px solid var(--cocoa)",
          filter: "drop-shadow(0 2px 0 white)",
        }}
      />
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="wheel-spin relative z-10 w-full h-full"
      >
        {Array.from({ length: SLICES }, (_, i) => {
          const start = -90 + i * slice;
          const end = -90 + (i + 1) * slice;
          return (
            <path
              key={i}
              d={arcPath(CX, CY, RADIUS, start, end)}
              fill={SLICE_COLORS[i % SLICE_COLORS.length]}
              stroke="var(--cocoa)"
              strokeWidth={2}
            />
          );
        })}
        <circle
          cx={CX}
          cy={CY}
          r={22}
          fill="var(--cocoa)"
          stroke="white"
          strokeWidth={3}
        />
      </svg>
    </div>
  );
}
