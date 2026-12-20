"use client";

import { useEffect, useRef, useState } from "react";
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
  const fokusRef = useRef(false);
  const nilaiRef = useRef(value);

  useEffect(() => {
    if (value === nilaiRef.current) return;
    nilaiRef.current = value;
    if (!fokusRef.current) setRaw(String(value));
  }, [value]);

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
    if (n !== value) {
      nilaiRef.current = n;
      onCommit(n);
    }
    setRaw(n === parsed ? rawValue.trim() : String(n));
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
          if (n !== value) {
            nilaiRef.current = n;
            onCommit(n);
          }
        }
      }}
      onFocus={() => {
        fokusRef.current = true;
      }}
      onBlur={(e) => {
        fokusRef.current = false;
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
