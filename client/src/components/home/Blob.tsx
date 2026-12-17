import type { CSSProperties } from "react";
import { Avatar } from "../../avatar";
import type { Look } from "./looks";

/** A decorative character with a slow float. */
export function Blob({
  look,
  size,
  delay = 0,
  className = "",
  style,
}: {
  look: Look;
  size: number;
  delay?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      className={`lp-blob lp-float ${className}`}
      style={{ ...style, "--d": `${delay}s` } as CSSProperties}
      aria-hidden="true"
    >
      <Avatar seed={look.seed} slot={look.slot} size={size} />
    </span>
  );
}
