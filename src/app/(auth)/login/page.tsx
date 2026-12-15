import {Metadata} from "next";
import {LoginForm} from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Sign in | Saivd",
  description: "Sign in to your Saivd account",
};

export default function LoginPage() {
  return <LoginForm />;
}
