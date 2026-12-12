import { Icon } from "./Icon";

/** The ViralLens mark: a gradient tile with a sparkle. Also used as the assistant avatar. */
export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm ${className}`}
      aria-hidden="true"
    >
      <Icon name="sparkles" className="h-[60%] w-[60%]" />
    </span>
  );
}
