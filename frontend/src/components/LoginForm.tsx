
import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { apiFetch } from "../utils/api";
import { saveSession } from "../utils/session";
import { retroStyles as styles } from "../utils/retroStyles";

interface LoginApiResponse {
  token: string;
  user: {
    id?: string;
    _id?: string;
    role?: string;
  };
}

export default function LoginForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const initialBanner = (location.state as { statusMsg?: string } | null)?.statusMsg ?? "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState(initialBanner);
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setMessage("");

    const trimmedEmail = email.trim();
    const res = await apiFetch<LoginApiResponse>("api/auth/login", {
      method: "POST",
      body: { email: trimmedEmail, password },
    });

    setSubmitting(false);

    if (!res.ok) {
      if (res.status === 403) {
        navigate("/verify-email", { state: { email: trimmedEmail } });
        return;
      }
      setMessage(res.error ?? "Invalid email or password");
      return;
    }

    const userId = String(res.data?.user?.id ?? res.data?.user?._id ?? "");
    const role = res.data?.user?.role === "club" ? "club" : "student";

    if (!res.data?.token || !userId) {
      setMessage("Login succeeded, but session data was incomplete.");
      return;
    }

    saveSession({ token: res.data.token, id: userId, role });
    navigate(role === "club" ? "/club-dashboard" : "/user-dashboard");
  }

  return (
    <div style={styles.card}>
      <h1 style={styles.badge}>LOG IN</h1>

      {message && (
        <div
          role="status"
          aria-live="polite"
          style={{ ...styles.banner, backgroundColor: "#FCE8E6", width: "100%" }}
        >
          {message}
        </div>
      )}

      <form onSubmit={handleLogin} style={styles.form}>
        <div style={styles.inputGroup}>
          <label htmlFor="login-email" style={styles.label}>
            EMAIL
          </label>
          <input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={styles.input}
          />
        </div>

        <div style={styles.inputGroup}>
          <label htmlFor="login-password" style={styles.label}>
            PASSWORD
          </label>
          <input
            id="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            style={styles.input}
          />
        </div>

        <button type="submit" disabled={submitting} style={styles.button}>
          {submitting ? "LOGGING IN..." : "LOG IN →"}
        </button>
      </form>

      <p style={styles.footerText}>
        <Link to="/forgot-password" style={styles.link}>
          FORGOT PASSWORD?
        </Link>
        <br />
        <br />
        Need an account?{" "}
        <Link to="/register" style={styles.link}>
          CREATE ACCOUNT
        </Link>
      </p>
    </div>
  );
}
