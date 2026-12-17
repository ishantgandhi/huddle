import type { ReactNode } from "react";
import { Blob } from "./Blob";
import type { Look } from "./looks";

/** Card wrapper that lets a character peek out from behind the card. */
export function Cell({
  peek,
  children,
  className = "",
}: {
  peek?: { look: Look; size?: number; side?: "left" | "right"; delay?: number };
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`lp-cell reveal ${className}`}>
      {peek && (
        <Blob
          look={peek.look}
          size={peek.size ?? 56}
          delay={peek.delay}
          className={`lp-peek lp-peek-${peek.side ?? "right"}`}
        />
      )}
      {children}
    </div>
  );
}
