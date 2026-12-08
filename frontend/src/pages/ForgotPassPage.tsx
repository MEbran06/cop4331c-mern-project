import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../utils/api";
import { retroStyles as styles } from "../utils/retroStyles";

type Step = "request" | "verify" | "reset";

export default function ForgotPasswordPage() {
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [errorMsg, setErrorMsg] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleRequestCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");
    setStatusMsg("");

    const res = await apiFetch<{ message: string }>("api/auth/forgot-password", {
      method: "POST",
      body: { email: email.trim() },
    });

    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to send reset code.");
      return;
    }

    setStatusMsg("If that email exists, a reset code has been sent.");
    setStep("verify");
  }

  async function handleVerifyCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");
    setStatusMsg("");

    const res = await apiFetch<{ resetToken: string }>("api/auth/verify-reset-code", {
      method: "POST",
      body: { email: email.trim(), code: code.trim() },
    });

    setSubmitting(false);

    if (!res.ok || !res.data?.resetToken) {
      setErrorMsg(res.error ?? "Invalid or expired code.");
      return;
    }

    setResetToken(res.data.resetToken);
    setStatusMsg("Code verified. Choose a new password.");
    setStep("reset");
  }

  async function handleResetPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");

    if (newPassword !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setSubmitting(true);

    const res = await apiFetch<{ message: string }>("api/auth/reset-password", {
      method: "POST",
      body: { token: resetToken, newPassword },
    });

    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Could not reset password.");
      return;
    }

    navigate("/", {
      state: { statusMsg: "Password reset! Log in with your new password." },
    });
  }

  return (
    <main style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.badge}>RESET PASSWORD</h1>

        {statusMsg && (
          <div
            role="status"
            aria-live="polite"
            style={{ ...styles.banner, backgroundColor: "#E6F4EA" }}
          >
            {statusMsg}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            aria-live="polite"
            style={{ ...styles.banner, backgroundColor: "#FCE8E6" }}
          >
            {errorMsg}
          </div>
        )}

        {step === "request" && (
          <form onSubmit={handleRequestCode} style={styles.form}>
            <p style={styles.subtitle}>
              Enter your account email to receive a password reset code.
            </p>
            <div style={styles.inputGroup}>
              <label htmlFor="forgot-email" style={styles.label}>
                EMAIL
              </label>
              <input
                id="forgot-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                style={styles.input}
              />
            </div>
            <button type="submit" disabled={submitting} style={styles.button}>
              {submitting ? "SENDING..." : "SEND RESET CODE →"}
            </button>
          </form>
        )}

        {step === "verify" && (
          <form onSubmit={handleVerifyCode} style={styles.form}>
            <p style={styles.subtitle}>
              Enter the code sent to <strong>{email}</strong>.
            </p>
            <div style={styles.inputGroup}>
              <label htmlFor="reset-code" style={styles.label}>
                RESET CODE
              </label>
              <input
                id="reset-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                style={styles.input}
              />
            </div>
            <button type="submit" disabled={submitting} style={styles.button}>
              {submitting ? "VERIFYING..." : "VERIFY CODE →"}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep("request");
                setErrorMsg("");
                setStatusMsg("");
              }}
              style={styles.buttonLight}
            >
              CHANGE EMAIL
            </button>
          </form>
        )}

        {step === "reset" && (
          <form onSubmit={handleResetPassword} style={styles.form}>
            <div style={styles.inputGroup}>
              <label htmlFor="new-password" style={styles.label}>
                NEW PASSWORD (MIN 8 CHARACTERS)
              </label>
              <input
                id="new-password"
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                style={styles.input}
              />
            </div>

            <div style={styles.inputGroup}>
              <label htmlFor="confirm-password" style={styles.label}>
                CONFIRM NEW PASSWORD
              </label>
              <input
                id="confirm-password"
                type="password"
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                style={styles.input}
              />
            </div>

            <button type="submit" disabled={submitting} style={styles.button}>
              {submitting ? "UPDATING..." : "UPDATE PASSWORD →"}
            </button>
          </form>
        )}

        <p style={styles.footerText}>
          Remembered your password?{" "}
          <Link to="/" style={styles.link}>
            LOG IN
          </Link>
        </p>
      </div>
    </main>
  );
}
