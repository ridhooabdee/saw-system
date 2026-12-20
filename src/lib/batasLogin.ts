export const BATAS_PERCOBAAN_LOGIN = 5;
export const JENDELA_LOGIN_MS = 15 * 60 * 1000;

interface Entri {
  mulai: number;
  jumlah: number;
}

const catatan = new Map<string, Entri>();

export function cekBatasLogin(
  kunci: string,
  sekarang: number = Date.now(),
): { boleh: boolean; sisaDetik: number } {
  const entri = catatan.get(kunci);
  if (!entri) return { boleh: true, sisaDetik: 0 };
  if (sekarang - entri.mulai >= JENDELA_LOGIN_MS) {
    catatan.delete(kunci);
    return { boleh: true, sisaDetik: 0 };
  }
  if (entri.jumlah >= BATAS_PERCOBAAN_LOGIN) {
    return {
      boleh: false,
      sisaDetik: Math.max(
        1,
        Math.ceil((entri.mulai + JENDELA_LOGIN_MS - sekarang) / 1000),
      ),
    };
  }
  return { boleh: true, sisaDetik: 0 };
}

export function catatGagalLogin(
  kunci: string,
  sekarang: number = Date.now(),
): void {
  const entri = catatan.get(kunci);
  if (!entri || sekarang - entri.mulai >= JENDELA_LOGIN_MS) {
    catatan.set(kunci, { mulai: sekarang, jumlah: 1 });
  } else {
    entri.jumlah += 1;
  }

  if (catatan.size > 1000) {
    for (const [k, e] of catatan) {
      if (sekarang - e.mulai >= JENDELA_LOGIN_MS) catatan.delete(k);
    }
    if (catatan.size > 1000) {
      const tertua = catatan.keys().next().value;
      if (tertua !== undefined) catatan.delete(tertua);
    }
  }
}

export function resetBatasLogin(kunci?: string): void {
  if (kunci === undefined) catatan.clear();
  else catatan.delete(kunci);
}
