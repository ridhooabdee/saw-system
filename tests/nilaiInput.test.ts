import { describe, expect, it } from "vitest";
import { parseNilaiInput } from "@/lib/nilaiInput";

describe("parseNilaiInput", () => {
  it.each(["", "   ", "-", ".", "-.", "abc", "1.", "1.2.3", "1e3", "--1", "1,5,2", "1.5,2"])(
    "mengembalikan null untuk input belum valid %j",
    (raw) => {
      expect(parseNilaiInput(raw)).toBeNull();
    },
  );

  it.each([
    ["0", 0],
    [" 12 ", 12],
    ["1,5", 1.5],
    ["-3.25", -3.25],
    [".5", 0.5],
    ["1.234", 1.234],
    ["100", 100],
  ])("mengubah %j menjadi angka %d", (raw, expected) => {
    expect(parseNilaiInput(raw)).toBe(expected);
  });
});
