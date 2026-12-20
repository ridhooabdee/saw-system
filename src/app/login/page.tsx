import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = {
  title: "Masuk • SPK Metode SAW",
};

export default function LoginPage() {
  return <LoginForm />;
}
