"use client";

import { useEffect, useState } from "react";
import { parseNilaiInput } from "@/lib/nilaiInput";

interface NilaiInputProps {
  value: number;
  onCommit: (n: number) => void;
  className?: string;
  min?: number;
  max?: number;
  ariaLabel?: string;
}

export function NilaiInput({
  value,
  onCommit,
  className,
  min,
  max,
  ariaLabel,
}: NilaiInputProps) {
  const [raw, setRaw] = useState(String(value));
  const [fokus, setFokus] = useState(false);

  useEffect(() => {
    if (!fokus) setRaw(String(value));
  }, [value, fokus]);

  function clamp(n: number): number {
    if (min !== undefined && n < min) return min;
    if (max !== undefined && n > max) return max;
    return n;
  }

  function commit(rawValue: string) {
    const parsed = parseNilaiInput(rawValue);
    if (parsed === null) {
      setRaw(String(value));
      return;
    }
    const n = clamp(parsed);
    if (n !== value) onCommit(n);
    setRaw(String(n));
  }

  return (
    <input
      type="text"
      inputMode="decimal"
      value={raw}
      aria-label={ariaLabel}
      className={className}
      onChange={(e) => {
        const next = e.target.value;
        setRaw(next);
        const parsed = parseNilaiInput(next);
        if (parsed !== null) {
          const n = clamp(parsed);
          if (n !== value) onCommit(n);
        }
      }}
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
