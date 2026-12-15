"use client";

import {useState} from "react";
import Link from "next/link";
import {createClient} from "@/utils/supabase/client";
import {homePath} from "@/lib/app-role";
import {isBootstrapSuperuserEmail} from "@/lib/bootstrap-superuser";
import {toast} from "sonner";
import styles from "./auth.module.css";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{email?: string; password?: string; general?: string}>({});

  const resolveRedirectPath = async (supabase: ReturnType<typeof createClient>, signedInEmail: string) => {
    const params = new URLSearchParams(window.location.search);
    const redirectTo = params.get("redirectTo");
    if (redirectTo) return redirectTo;
    if (isBootstrapSuperuserEmail(signedInEmail)) return "/dashboard/videos";

    const {
      data: {user},
    } = await supabase.auth.getUser();
    let role = "user";
    if (user) {
      const {data: profile} = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
      role = (profile?.role as string | undefined) ?? "user";
    }
    return homePath(role);
  };

  const validateForm = () => {
    const newErrors: {email?: string; password?: string} = {};
    let isValid = true;

    if (!email) {
      newErrors.email = "Email is required";
      isValid = false;
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = "Email is invalid";
      isValid = false;
    }

    if (!password) {
      newErrors.password = "Password is required";
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setIsLoading(true);
    setErrors({});

    try {
      // Create a Supabase client for this request
      const supabase = createClient();

      // Use Supabase for authentication with cookie-based session
      const {error} = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        const lower = error.message.toLowerCase();
        if (lower.includes("email not confirmed")) {
          setErrors({general: "Your email is not confirmed yet. Try registering again or contact support."});
        } else if (error.message.includes("credentials")) {
          setErrors({general: "Invalid email or password"});
        } else {
          setErrors({general: error.message});
        }
        toast.error("Login failed", {
          description: error.message,
        });
      } else {
        toast.success("Login successful");

        const redirectPath = await resolveRedirectPath(supabase, email);

        // Log for debugging
        console.log("Authentication successful, redirecting to:", redirectPath);

        // Force a full page reload to ensure the session is properly recognized
        // This is critical for Next.js App Router with Supabase authentication
        window.location.href = redirectPath;
      }
    } catch {
      setErrors({general: "An unexpected error occurred"});
      toast.error("Login failed", {
        description: "An unexpected error occurred",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={styles.panel}>
      <div className={styles.card}>
        <div className={styles.header}>
          <h1 className={styles.title}>Sign in</h1>
          <p className={styles.lede}>Enter your email and password to continue.</p>
        </div>

        <form onSubmit={handleSubmit} className={styles.form} noValidate>
          {errors.general ? <div className={styles.alert}>{errors.general}</div> : null}

          <div className={styles.field}>
            <label htmlFor="email" className={styles.label}>
              Email
            </label>
            <input
              id="email"
              className={styles.input}
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isLoading}
              aria-invalid={Boolean(errors.email)}
            />
            {errors.email ? <p className={styles.fieldError}>{errors.email}</p> : null}
          </div>

          <div className={styles.field}>
            <div className={styles.labelRow}>
              <label htmlFor="password" className={styles.label}>
                Password
              </label>
              <a href="/forgot-password" className={styles.forgot}>
                Forgot password?
              </a>
            </div>
            <input
              id="password"
              className={styles.input}
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isLoading}
              aria-invalid={Boolean(errors.password)}
            />
            {errors.password ? <p className={styles.fieldError}>{errors.password}</p> : null}
          </div>

          <button type="submit" className={styles.btn} disabled={isLoading}>
            {isLoading ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <div className={styles.footer}>
          <p>
            Don&apos;t have an account?{" "}
            <Link href="/register" className={styles.footerLink}>
              Sign up
            </Link>
          </p>
          <p>
            <Link href="/terms" target="_blank" rel="noopener noreferrer" className={styles.footerLink}>
              Terms and conditions
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
