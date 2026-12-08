import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { apiFetch } from "../utils/api";
import { saveSession } from "../utils/session";
import { retroStyles as styles } from "../utils/retroStyles";

interface VerifyApiResponse {
  token: string;
  user: {
    id?: string;
    _id?: string;
    role?: string;
  };
}

export default function VerifyPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const passedEmail = (location.state as { email?: string } | null)?.email ?? "";

  const [email, setEmail] = useState(passedEmail);
  const [code, setCode] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState(
    passedEmail ? `We sent a verification code to ${passedEmail}.` : ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  async function handleVerify(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");
    setStatusMsg("");

    const res = await apiFetch<VerifyApiResponse>("api/auth/verify-email", {
      method: "POST",
      body: { email: email.trim(), code: code.trim() },
    });

    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Invalid or expired verification code.");
      return;
    }

    const userId = String(res.data?.user?.id ?? res.data?.user?._id ?? "");
    const role = res.data?.user?.role === "club" ? "club" : "student";

    if (!res.data?.token || !userId) {
      setErrorMsg("Verification succeeded, but session data was incomplete.");
      return;
    }

    saveSession({ token: res.data.token, id: userId, role });
    navigate(role === "club" ? "/club-dashboard" : "/user-dashboard", { replace: true });
  }

  async function handleResend() {
    if (!email.trim()) {
      setErrorMsg("Enter your email address first to resend a code.");
      return;
    }

    setResending(true);
    setErrorMsg("");
    setStatusMsg("");

    const res = await apiFetch<null>("api/auth/resend-verification", {
      method: "POST",
      body: { email: email.trim() },
    });

    setResending(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Could not resend verification code.");
      return;
    }

    setStatusMsg("If that account is unverified, a new code has been sent.");
  }

  return (
    <main style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.badge}>VERIFY YOUR EMAIL</h1>
        <p style={styles.subtitle}>
          Enter the verification code sent to your inbox.
        </p>

        {statusMsg && (
          <div
            role="status"
            aria-live="polite"
            style={{ ...styles.banner, backgroundColor: "#E6F4EA", width: "100%" }}
          >
            {statusMsg}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            aria-live="polite"
            style={{ ...styles.banner, backgroundColor: "#FCE8E6", width: "100%" }}
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleVerify} style={styles.form}>
          <div style={styles.inputGroup}>
            <label htmlFor="verify-email" style={styles.label}>
              EMAIL
            </label>
            <input
              id="verify-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={styles.input}
            />
          </div>

          <div style={styles.inputGroup}>
            <label htmlFor="verify-code" style={styles.label}>
              VERIFICATION CODE
            </label>
            <input
              id="verify-code"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
              style={styles.input}
            />
          </div>

          <button type="submit" disabled={submitting} style={styles.button}>
            {submitting ? "VERIFYING..." : "VERIFY & CONTINUE →"}
          </button>

          <button
            type="button"
            onClick={() => void handleResend()}
            disabled={resending}
            style={styles.buttonLight}
          >
            {resending ? "SENDING..." : "RESEND CODE"}
          </button>
        </form>

        <p style={styles.footerText}>
          Already verified?{" "}
          <Link to="/" style={styles.link}>
            LOG IN
          </Link>
        </p>
      </div>
    </main>
  );
}
