import {
  kodeGalatAuth,
  pesanGalatAuth,
  statusGalatAuth,
} from "./pesanAuth";

export function salinSetCookie(target: Headers, sumber: Headers): void {
  const denganGetSetCookie = sumber as Headers & {
    getSetCookie?: () => string[];
  };
  if (typeof denganGetSetCookie.getSetCookie === "function") {
    for (const cookie of denganGetSetCookie.getSetCookie()) {
      target.append("set-cookie", cookie);
    }
    return;
  }
  const cookie = sumber.get("set-cookie");
  if (cookie) target.append("set-cookie", cookie);
}

export function jsonDenganCookie(
  data: unknown,
  sumber: Headers,
  status = 200,
): Response {
  const headers = new Headers();
  salinSetCookie(headers, sumber);
  return Response.json(data, { status, headers });
}

export function responsGalatAuth(error: unknown): Response {
  const kode = kodeGalatAuth(error) ?? "GALAT_AUTH";
  const status = statusGalatAuth(error);
  return Response.json(
    { error: { kode, pesan: pesanGalatAuth(error) } },
    { status: status && status >= 400 && status < 600 ? status : 400 },
  );
}
