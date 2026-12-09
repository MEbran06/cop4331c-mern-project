import { useState, type FormEvent, type ReactNode } from "react";
import { retroStyles as styles } from "../utils/retroStyles";
import { dashboardLayout } from "./DashboardShell";

export interface PasswordChangeProps {
  topFields?: ReactNode;
  newPasswordLabel?: string;
  confirmPasswordLabel?: string;
  submitLabel?: string;
  submittingLabel?: string;
  minLength?: number;
  disabled?: boolean;
  onSubmitPasswords: (passwords: {
    newPassword: string;
    confirmPassword: string;
  }) => Promise<boolean> | boolean;
  onValidationError?: (msg: string) => void;
  leftAction?: ReactNode;
}

export default function PasswordChange({
  topFields,
  newPasswordLabel = "NEW PASSWORD (MIN 8 CHARACTERS)",
  confirmPasswordLabel = "CONFIRM NEW PASSWORD",
  submitLabel = "UPDATE PASSWORD",
  submittingLabel = "UPDATING...",
  minLength = 8,
  disabled = false,
  onSubmitPasswords,
  onValidationError,
  leftAction,
}: PasswordChangeProps) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (newPassword.length < minLength) {
      onValidationError?.(`Password must be at least ${minLength} characters.`);
      return;
    }

    if (newPassword !== confirmPassword) {
      onValidationError?.("New passwords do not match.");
      return;
    }

    setSubmitting(true);
    const ok = await onSubmitPasswords({ newPassword, confirmPassword });
    setSubmitting(false);

    if (ok) {
      setNewPassword("");
      setConfirmPassword("");
      setShowNewPassword(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} style={{ ...styles.form, marginTop: "0.75rem" }}>
      <div style={dashboardLayout.rightAlignedBlock}>
        {topFields}

        <label style={{ ...styles.label, width: "100%" }}>
          {newPasswordLabel}
          <div style={{ position: "relative", width: "100%", marginTop: "0.25rem" }}>
            <button
              type="button"
              aria-label="Hold to preview password"
              title="Hold to preview password"
              onMouseDown={() => setShowNewPassword(true)}
              onMouseUp={() => setShowNewPassword(false)}
              onMouseLeave={() => setShowNewPassword(false)}
              onTouchStart={() => setShowNewPassword(true)}
              onTouchEnd={() => setShowNewPassword(false)}
              onBlur={() => setShowNewPassword(false)}
              style={{
                position: "absolute",
                left: "0.5rem",
                top: "50%",
                transform: "translateY(-50%)",
                background: "#FFFFFF",
                border: "2px solid #000000",
                cursor: "pointer",
                padding: "0.2rem 0.45rem",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                lineHeight: 1,
              }}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#000000"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </button>

            <input
              type={showNewPassword ? "text" : "password"}
              minLength={minLength}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              style={{
                ...styles.input,
                width: "100%",
                boxSizing: "border-box",
                textAlign: "right",
                paddingLeft: "2.75rem",
              }}
            />
          </div>
        </label>

        <div style={dashboardLayout.spacer} />

        <label style={{ ...styles.label, width: "100%" }}>
          {confirmPasswordLabel}
          <input
            type="password"
            minLength={minLength}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            style={{
              ...styles.input,
              width: "100%",
              boxSizing: "border-box",
              textAlign: "right",
            }}
          />
        </label>
      </div>

      <div style={dashboardLayout.spacer} />

      <div
        style={{
          display: "flex",
          justifyContent: leftAction ? "space-between" : "flex-end",
          flexWrap: "wrap",
          gap: "0.75rem",
        }}
      >
        {leftAction}
        <button
          type="submit"
          disabled={disabled || submitting}
          style={dashboardLayout.uniformBtn}
        >
          {submitting ? submittingLabel : submitLabel}
        </button>
      </div>
    </form>
  );
}
