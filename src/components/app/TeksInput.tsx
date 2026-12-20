"use client";

import { useEffect, useState } from "react";

export function TeksInput({
  value,
  onCommit,
  className,
  ariaLabel,
  maxLength,
}: {
  value: string;
  onCommit: (nilai: string) => void;
  className?: string;
  ariaLabel?: string;
  maxLength?: number;
}) {
  const [raw, setRaw] = useState(value);
  const [fokus, setFokus] = useState(false);

  useEffect(() => {
    if (!fokus) setRaw(value);
  }, [value, fokus]);

  function commit(next: string) {
    const bersih = next.trim();
    if (!bersih) {
      setRaw(value);
      return;
    }
    if (bersih !== value) onCommit(bersih);
    setRaw(bersih);
  }

  return (
    <input
      type="text"
      value={raw}
      maxLength={maxLength}
      aria-label={ariaLabel}
      className={className}
      onChange={(e) => setRaw(e.target.value)}
      onFocus={() => setFokus(true)}
      onBlur={(e) => {
        setFokus(false);
        commit(e.target.value);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.nativeEvent.isComposing) {
          e.currentTarget.blur();
        }
      }}
    />
  );
}
