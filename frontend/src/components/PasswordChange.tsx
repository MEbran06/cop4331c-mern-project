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

export interface LeftEyePasswordFieldProps {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  minLength?: number;
  required?: boolean;
  labelStyle?: React.CSSProperties;
}

export function LeftEyePasswordField({
  id,
  label,
  value,
  onChange,
  minLength,
  required = true,
  labelStyle,
}: LeftEyePasswordFieldProps) {
  const [revealed, setRevealed] = useState(false);

  return (
    <label htmlFor={id} style={{ ...styles.label, width: "100%", ...labelStyle }}>
      {label}
      <div style={{ position: "relative", width: "100%", marginTop: "0.25rem" }}>
        <button
          type="button"
          aria-label={`Preview ${label.toLowerCase()}`}
          title="Hold or click to preview password"
          onMouseDown={() => setRevealed(true)}
          onMouseUp={() => setRevealed(false)}
          onMouseLeave={() => setRevealed(false)}
          onTouchStart={() => setRevealed(true)}
          onTouchEnd={() => setRevealed(false)}
          onClick={() => setRevealed((prev) => !prev)}
          onBlur={() => setRevealed(false)}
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
          id={id}
          type={revealed ? "text" : "password"}
          minLength={minLength}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
          style={{
            ...styles.input,
            width: "100%",
            boxSizing: "border-box",
            textAlign: "left",
            paddingLeft: "2.75rem",
          }}
        />
      </div>
    </label>
  );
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
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} style={{ ...styles.form, marginTop: "0.75rem" }}>
      <div style={dashboardLayout.rightAlignedBlock}>
        {topFields}

        <LeftEyePasswordField
          label={newPasswordLabel}
          minLength={minLength}
          value={newPassword}
          onChange={setNewPassword}
        />

        <div style={dashboardLayout.spacer} />

        <LeftEyePasswordField
          label={confirmPasswordLabel}
          minLength={minLength}
          value={confirmPassword}
          onChange={setConfirmPassword}
        />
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
