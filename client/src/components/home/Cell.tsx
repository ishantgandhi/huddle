import type { CSSProperties, ReactNode } from "react";
import { Blob } from "./Blob";
import type { Look } from "./looks";

/** Card wrapper with a character sitting on the card edge. */
export function Cell({
  peek,
  children,
  className = "",
}: {
  peek?: {
    look: Look;
    size?: number;
    /** Horizontal position as % of card width. Falls back to side. */
    x?: number;
    side?: "left" | "right";
    from?: "top" | "bottom";
    delay?: number;
  };
  children: ReactNode;
  className?: string;
}) {
  const from = peek?.from ?? "top";
  const sideClass =
    peek?.x == null ? `lp-peek-${peek?.side ?? "right"}` : "";
  const style: CSSProperties | undefined =
    peek?.x != null ? { left: `${peek.x}%` } : undefined;

  return (
    <div className={`lp-cell reveal ${className}`}>
      {peek && (
        <Blob
          look={peek.look}
          size={peek.size ?? 56}
          delay={peek.delay}
          className={`lp-peek ${from === "bottom" ? "lp-peek-bottom" : ""} ${sideClass}`.trim()}
          style={style}
        />
      )}
      {children}
    </div>
  );
}
