
// Helper login related modules 
import { useState, type FormEvent, type ChangeEvent } from "react";
import { useNavigate, Link } from 'react-router-dom';
import { retroStyles as styles } from '../utils/retroStyles';
import { apiFetch, type AuthResponse } from "../utils/api";
import { saveSession } from "../utils/session";

export default function LoginForm() {
  // login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);

  async function handleLogin(event: FormEvent): Promise<void> {
    event.preventDefault();
    setIsLoading(true);
    setMessage("");
    setSuccessMessage("");

    try {
      const response = await apiFetch<AuthResponse>("api/auth/login", {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: {email, password }
      });

      // LoginForm.tsx
      // from demo
      if (!response.ok) {
        // log in but not verified
        // forces verification
        if (response.status === 403) {
          navigate("/verify-email", { state: { email: email.trim() } });
          return;
        }
        setMessage(response.error ?? "Invalid credentials");
      } else {
        startSession(response.data);
        setSuccessMessage("Logged In! Redirecting...");
        navigate("/dashboard");
      }
    } catch (error: unknown) {
      setMessage((error as Error).toString());
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.badge}>
          WELCOME BACK!
        </h1>
        <p style={styles.subtitle}>
          Log in to see what your clubs are up to.
        </p>
        
        <form onSubmit={handleLogin} style={styles.form}>
          <div style={styles.inputGroup}>
            <label htmlFor="email" style={styles.label}>
              EMAIL
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={styles.input}
            />
          </div>
          <div style={styles.inputGroup}>
            <label htmlFor="password" style={styles.label}>
              PASSWORD
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={styles.input}
            />
          </div>

          <button type="submit" style={styles.button}>
            LOG IN →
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

        {/*Feedback Message */}
        <span
          id="loginResult"
          className={
            message
              ? "alert alert-danger mt-4 mb-0 d-block text-center fw-medium"
              : "d-none"
          }
          role={message ? "alert" : undefined}
          aria-live="polite"
        >
          {message}
        </span>

        {successMessage && (
          <div
            id="registerResult"
            className="alert alert-success mt-4 mb-0 text-center fw-medium"
            role="status"
            aria-live="polite"
          >
            <i className="bi bi-check-circle-fill me-2"></i>
            {successMessage}
          </div>
        )}

      </div>
    </div>
  );

}



