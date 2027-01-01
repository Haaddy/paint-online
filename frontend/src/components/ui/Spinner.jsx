import { LoaderCircle } from "lucide-react";
import { cn } from "../../lib/cn";

export function Spinner({ size = 16, className }) {
  return (
    <LoaderCircle
      size={size}
      strokeWidth={2.4}
      className={cn("animate-spin motion-reduce:animate-none", className)}
      aria-hidden="true"
    />
  );
}
