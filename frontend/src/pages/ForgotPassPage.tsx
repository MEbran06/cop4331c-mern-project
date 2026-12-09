import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import PasswordChange from "../components/PasswordChange";
import { dashboardLayout } from "../components/DashboardShell";
import { apiFetch } from "../utils/api";
import { retroStyles as styles } from "../utils/retroStyles";

type ResetStep = "request" | "verify" | "reset";

export default function ForgotPassPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<ResetStep>("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  async function handleRequestCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");
    setSendingCode(true);

    const res = await apiFetch<null>("api/auth/forgot-password", {
      method: "POST",
      body: { email: email.trim() },
    });

    setSendingCode(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Could not send password reset code.");
      return;
    }

    setStatusMsg("If an account exists for that email, a reset code has been sent.");
    setStep("verify");
  }

  async function handleVerifyCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");
    setVerifyingCode(true);

    const res = await apiFetch<{ resetToken?: string }>("api/auth/verify-reset-code", {
      method: "POST",
      body: {
        email: email.trim(),
        code: code.trim(),
      },
    });

    setVerifyingCode(false);

    if (!res.ok || !res.data?.resetToken) {
      setErrorMsg(res.error ?? "Invalid or expired reset code.");
      return;
    }

    setResetToken(res.data.resetToken);
    setStatusMsg("Reset code verified. Enter your new password.");
    setStep("reset");
  }

  return (
    <main style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.badge}>RESET PASSWORD</h1>
        <p style={styles.subtitle}>
          {step === "request" && "Enter your email to receive a password reset code."}
          {step === "verify" && "Enter your email and the reset code to verify your request."}
          {step === "reset" && "Code verified. Choose a new password for your account."}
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

        {step === "request" && (
          <form onSubmit={(e) => void handleRequestCode(e)} style={styles.form}>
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

            <button type="submit" disabled={sendingCode} style={dashboardLayout.uniformBtn}>
              {sendingCode ? "SENDING..." : "SEND RESET CODE →"}
            </button>
          </form>
        )}

        {step === "verify" && (
          <form onSubmit={(e) => void handleVerifyCode(e)} style={styles.form}>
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
                RESET CODE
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

            <div style={dashboardLayout.row}>
              <button
                type="submit"
                disabled={verifyingCode}
                style={{ ...dashboardLayout.uniformBtn, flex: 1 }}
              >
                {verifyingCode ? "VERIFYING..." : "VERIFY CODE →"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg("");
                  setStatusMsg("");
                  setStep("request");
                }}
                style={dashboardLayout.uniformBtnLight}
              >
                BACK
              </button>
            </div>
          </form>
        )}

        {step === "reset" && (
          <PasswordChange
            submitLabel="RESET PASSWORD →"
            submittingLabel="RESETTING..."
            onValidationError={(msg) => {
              setStatusMsg("");
              setErrorMsg(msg);
            }}
            topFields={
              <>
                <label style={{ ...styles.label, width: "100%" }}>
                  EMAIL
                  <input
                    type="email"
                    value={email}
                    readOnly
                    style={{
                      ...styles.input,
                      width: "100%",
                      boxSizing: "border-box",
                      textAlign: "left",
                      backgroundColor: "#EFEFEF",
                    }}
                  />
                </label>
                <div style={dashboardLayout.spacer} />
                <label style={{ ...styles.label, width: "100%" }}>
                  RESET CODE
                  <input
                    type="text"
                    value={code}
                    readOnly
                    style={{
                      ...styles.input,
                      width: "100%",
                      boxSizing: "border-box",
                      textAlign: "left",
                      backgroundColor: "#EFEFEF",
                    }}
                  />
                </label>
                <div style={dashboardLayout.spacer} />
              </>
            }
            onSubmitPasswords={async ({ newPassword }) => {
              setErrorMsg("");
              setStatusMsg("");
              const res = await apiFetch<null>("api/auth/reset-password", {
                method: "POST",
                body: {
                  token: resetToken,
                  newPassword,
                },
              });
              if (!res.ok) {
                setErrorMsg(res.error ?? "Invalid or expired reset token.");
                return false;
              }
              navigate("/", { replace: true });
              return true;
            }}
          />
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
