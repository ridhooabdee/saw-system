"use client";

import { useEffect, useRef, useState } from "react";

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
  const fokusRef = useRef(false);
  const nilaiRef = useRef(value);

  useEffect(() => {
    if (value === nilaiRef.current) return;
    nilaiRef.current = value;
    if (!fokusRef.current) setRaw(value);
  }, [value]);

  function commit(next: string) {
    const bersih = next.trim();
    if (!bersih) {
      setRaw(value);
      return;
    }
    if (bersih !== value) {
      nilaiRef.current = bersih;
      onCommit(bersih);
    }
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
