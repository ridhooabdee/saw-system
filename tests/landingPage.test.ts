import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { LandingPage } from "@/components/landing/LandingPage";

vi.mock("next/link", async () => {
  const React = await import("react");
  return {
    default: (props: {
      href: string;
      children?: React.ReactNode;
      className?: string;
    }) =>
      React.createElement(
        "a",
        { href: props.href, className: props.className },
        props.children,
      ),
  };
});

function daftarTautan(html: string): { href: string; teks: string }[] {
  const hasil: { href: string; teks: string }[] = [];
  const pola = /<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g;
  let cocok: RegExpExecArray | null;
  while ((cocok = pola.exec(html)) !== null) {
    const teks = cocok[2]
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    hasil.push({ href: cocok[1], teks });
  }
  return hasil;
}

describe("LandingPage", () => {
  it("menampilkan tautan Login ke /login dan Daftar ke /register tanpa label lama", () => {
    const html = renderToStaticMarkup(createElement(LandingPage));
    const tautan = daftarTautan(html);

    expect(tautan).toContainEqual({ href: "/login", teks: "Login" });
    expect(tautan).toContainEqual({ href: "/register", teks: "Daftar" });
    expect(tautan).not.toContainEqual(
      expect.objectContaining({ teks: "Halaman Login" }),
    );
    expect(tautan).not.toContainEqual(
      expect.objectContaining({ teks: "Masuk" }),
    );
    expect(html).not.toContain("Halaman Login");
  });

  it("mengarahkan CTA utama Mulai Sekarang ke halaman pendaftaran", () => {
    const html = renderToStaticMarkup(createElement(LandingPage));
    const tautan = daftarTautan(html);

    expect(tautan).toContainEqual({
      href: "/register",
      teks: "Mulai Sekarang",
    });
    expect(tautan).not.toContainEqual({
      href: "/app",
      teks: "Mulai Sekarang",
    });
  });

  it("tidak menampilkan contoh kasus atau data seed palsu di kartu pratinjau", () => {
    const html = renderToStaticMarkup(createElement(LandingPage));

    for (const terlarang of [
      "Beasiswa 1000 Anak Negeri",
      "Contoh Kasus Bawaan",
      "data awal 8 kriteria",
      "Alternatif A2",
      "Vi = 0.6833",
    ]) {
      expect(html).not.toContain(terlarang);
    }
    expect(html).toContain("Data dimulai kosong");
  });
});
