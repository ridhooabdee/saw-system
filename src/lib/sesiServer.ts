import { headers } from "next/headers";
import { getAuth } from "./auth";

export async function ambilSesiServer() {
  return getAuth().api.getSession({ headers: await headers() });
}
