import {Metadata} from "next";
import {RegisterForm} from "@/components/auth/RegisterForm";

export const metadata: Metadata = {
  title: "Sign up | Saivd",
  description: "Create a new Saivd account",
};

export default function RegisterPage() {
  return <RegisterForm />;
}
