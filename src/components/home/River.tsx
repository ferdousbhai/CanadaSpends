"use client";

import { useRouter } from "next/navigation";
import type { Flow } from "@/lib/home/budgetView";
import {
  RIVER_WIDTH,
  layoutRiver,
  linesPath,
  ribbonPath,
  type RiverLayout,
} from "@/lib/home/river";
import { cn } from "@/lib/utils";

const OUTER_COLOR: Record<Flow["kind"], string> = {
  revenue: "var(--color-lake-400)",
  deficit: "var(--color-auburn-600)",
  spending: "var(--color-linen-300)",
  surplus: "var(--color-pine-400)",
};
const CONFLUENCE_COLOR = "var(--color-linen-50)";

interface BankProps {
  id: string;
  flows: Flow[];
  layout: RiverLayout;
  side: "in" | "out";
  activeId: string | null;
  onActivate: (id: string | null) => void;
  href: (path: string) => string;
}

/** One side of the river, drawn from the confluence outward. */
export function RiverBank({
  id,
  flows,
  layout: { bands, height, stackTop },
  side,
  activeId,
  onActivate,
  href,
}: BankProps) {
  const router = useRouter();

  return (
    <svg
      viewBox={`0 0 ${RIVER_WIDTH} ${height}`}
      preserveAspectRatio="none"
      width="100%"
      height={height}
      aria-hidden="true"
      className={cn("block", side === "in" ? "river-in" : "river-out")}
      onPointerLeave={(e) => {
        if (e.pointerType !== "touch") onActivate(null);
      }}
    >
      <defs>
        {(side === "in"
          ? (["revenue", "deficit"] as const)
          : (["spending", "surplus"] as const)
        ).map((kind) => (
          <linearGradient
            key={kind}
            id={`${id}-${kind}`}
            gradientUnits="userSpaceOnUse"
            x1="0"
            x2={RIVER_WIDTH}
          >
            <stop offset="0" stopColor={CONFLUENCE_COLOR} />
            <stop offset="0.75" stopColor={OUTER_COLOR[kind]} />
          </linearGradient>
        ))}
      </defs>
      <g
        transform={
          side === "in" ? `translate(${RIVER_WIDTH} 0) scale(-1 1)` : undefined
        }
      >
        {flows.map((flow, i) => {
          const band = bands[i];
          const paint = `url(#${id}-${flow.kind})`;
          const active = activeId === flow.id;
          const dimmed = activeId !== null && !active;
          return (
            <g
              key={flow.id}
              className="cursor-pointer transition-opacity duration-200"
              opacity={dimmed ? 0.22 : 1}
              onPointerEnter={(e) => {
                if (e.pointerType !== "touch") onActivate(flow.id);
              }}
              onClick={(e) => {
                // A tap selects; the label beside the band is the link.
                if ((e.nativeEvent as PointerEvent).pointerType === "touch") {
                  onActivate(active ? null : flow.id);
                } else {
                  router.push(href(flow.href));
                }
              }}
            >
              <path
                d={ribbonPath(band)}
                fill={paint}
                fillOpacity={active ? 0.5 : 0.16}
                stroke="transparent"
                strokeWidth={8}
                vectorEffect="non-scaling-stroke"
                pointerEvents="all"
              />
              <path
                d={linesPath(band, stackTop)}
                fill="none"
                stroke={paint}
                strokeWidth={active ? 1.6 : 1.15}
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export function layoutBank(
  flows: Flow[],
  options: Omit<Parameters<typeof layoutRiver>[1], "total">,
) {
  const total = flows.reduce((sum, f) => sum + f.amountBillions, 0);
  return layoutRiver(
    flows.map((f) => f.amountBillions),
    { ...options, total },
  );
}
