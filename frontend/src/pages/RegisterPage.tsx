import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../utils/api";
import { retroStyles as styles } from "../utils/retroStyles";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"student" | "club">("student");
  const [description, setDescription] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  async function handleRegister(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);

    const trimmedEmail = email.trim();
    const res = await apiFetch<{ message: string }>("api/users", {
      method: "POST",
      body: {
        role,
        name: name.trim(),
        email: trimmedEmail,
        password,
        ...(role === "club" ? { description: description.trim() } : {}),
      },
    });

    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? "Registration failed.");
      return;
    }

    navigate("/verify-email", { state: { email: trimmedEmail } });
  }

  return (
    <main style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.badge}>CREATE YOUR ACCOUNT</h1>

        {errorMsg && (
          <div
            role="alert"
            aria-live="polite"
            style={{ ...styles.banner, backgroundColor: "#FCE8E6" }}
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleRegister} style={styles.form}>
          <div style={styles.inputGroup}>
            <label htmlFor="reg-name" style={styles.label}>
              {role === "club" ? "CLUB NAME" : "FULL NAME"}
            </label>
            <input
              id="reg-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              style={styles.input}
            />
          </div>

          <div style={styles.inputGroup}>
            <label htmlFor="reg-email" style={styles.label}>
              EMAIL
            </label>
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={styles.input}
            />
          </div>

          <div style={styles.inputGroup}>
            <label htmlFor="reg-password" style={styles.label}>
              PASSWORD (MIN 8 CHARACTERS)
            </label>
            <input
              id="reg-password"
              type="password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={styles.input}
            />
          </div>          

          <div style={styles.inputGroup}>
            <label htmlFor="reg-role" style={styles.label}>
              ROLE
            </label>
            <select
              id="reg-role"
              value={role}
              onChange={(e) => setRole(e.target.value as "student" | "club")}
              style={styles.input}
            >
              <option value="student">Student</option>
              <option value="club">Club</option>
            </select>
          </div>

          {role === "club" && (
            <div style={styles.inputGroup}>
              <label htmlFor="reg-description" style={styles.label}>
                CLUB DESCRIPTION
              </label>
              <textarea
                id="reg-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                style={styles.input}
              />
            </div>
          )}

          <button type="submit" disabled={submitting} style={styles.button}>
            {submitting ? "CREATING..." : "CREATE ACCOUNT →"}
          </button>
        </form>

        <p style={styles.footerText}>
          Already have an account?{" "}
          <Link to="/" style={styles.link}>
            LOG IN
          </Link>
        </p>
      </div>
    </main>
  );
}
