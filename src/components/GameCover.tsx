import { useState } from "react";

export function GameCover({
  src,
  alt,
  className = "",
}: {
  src: string | null;
  alt: string;
  className?: string;
}) {
  // Remember which URL failed, not just "something failed", so a new src
  // (e.g. a corrected URL in the add form) gets its own chance to load.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!src || failedSrc === src) {
    return (
      <div
        className={`flex items-center justify-center bg-cream text-cocoa/40 text-3xl ${className}`}
      >
        🎲
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailedSrc(src)}
      className={`block object-cover object-center select-none ${className}`}
    />
  );
}
