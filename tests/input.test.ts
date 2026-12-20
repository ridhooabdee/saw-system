// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NilaiInput } from "@/components/app/NilaiInput";
import { TeksInput } from "@/components/app/TeksInput";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

let container: HTMLDivElement | null = null;
let root: Root | null = null;

function render(el: React.ReactElement): HTMLInputElement {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(el);
  });
  return container.querySelector("input")!;
}

function ketik(input: HTMLInputElement, nilai: string): void {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  setter?.call(input, nilai);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

afterEach(() => {
  if (root) {
    act(() => root!.unmount());
    root = null;
  }
  container?.remove();
  container = null;
});

describe("NilaiInput", () => {
  it("mempertahankan fokus dan ketikan antara tanpa commit nilai tidak valid", () => {
    const onCommit = vi.fn();
    const input = render(createElement(NilaiInput, { value: 1, onCommit }));

    act(() => input.focus());
    expect(document.activeElement).toBe(input);

    act(() => ketik(input, "0."));
    expect(input.value).toBe("0.");
    expect(onCommit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(input);

    act(() => ketik(input, "-"));
    expect(input.value).toBe("-");
    expect(onCommit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(input);

    act(() => ketik(input, "1,5"));
    expect(onCommit).toHaveBeenCalledWith(1.5);
    expect(input.value).toBe("1,5");
    expect(document.activeElement).toBe(input);
  });

  it("mengembalikan nilai lama saat blur input tidak valid", () => {
    const onCommit = vi.fn();
    const input = render(createElement(NilaiInput, { value: 2, onCommit }));

    act(() => input.focus());
    act(() => ketik(input, "-"));
    expect(input.value).toBe("-");

    act(() => input.blur());
    expect(input.value).toBe("2");
    expect(onCommit).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(input);
  });

  it("commit nilai final saat blur dan Enter menurunkan fokus", () => {
    function Wrapper() {
      const [nilai, setNilai] = useState(1);
      return createElement(NilaiInput, {
        value: nilai,
        onCommit: (n: number) => setNilai(n),
      });
    }

    const input = render(createElement(Wrapper));

    act(() => input.focus());
    act(() => ketik(input, "3,5"));
    expect(input.value).toBe("3,5");

    act(() => {
      input.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });
    expect(document.activeElement).not.toBe(input);
    expect(input.value).toBe("3,5");
  });
});

describe("TeksInput", () => {
  it("tidak commit saat mengetik dan commit hasil trim saat blur", () => {
    const onCommit = vi.fn();
    const input = render(
      createElement(TeksInput, { value: "Lama", onCommit }),
    );

    act(() => input.focus());
    act(() => ketik(input, "  Baru  "));
    expect(input.value).toBe("  Baru  ");
    expect(onCommit).not.toHaveBeenCalled();

    act(() => input.blur());
    expect(onCommit).toHaveBeenCalledWith("Baru");
    expect(input.value).toBe("Baru");
  });

  it("mengembalikan nilai lama saat blur kosong dan Enter commit", () => {
    function Wrapper() {
      const [teks, setTeks] = useState("Lama");
      return createElement(TeksInput, {
        value: teks,
        onCommit: (v: string) => setTeks(v),
      });
    }

    const input = render(createElement(Wrapper));

    act(() => input.focus());
    act(() => ketik(input, "   "));
    act(() => input.blur());
    expect(input.value).toBe("Lama");

    act(() => input.focus());
    act(() => ketik(input, "  Baru  "));
    expect(input.value).toBe("  Baru  ");

    act(() => {
      input.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });
    expect(document.activeElement).not.toBe(input);
    expect(input.value).toBe("Baru");
  });
});
