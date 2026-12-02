import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { retroStyles as styles } from "../utils/retroStyles"

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    const API_URL = window.location.hostname === 'localhost' 
      ? 'http://localhost:5000/api/auth/login' 
      : '/api/auth/login';

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (response.ok) {
        localStorage.setItem('role', data.user.role);
        if (data.token) {
           localStorage.setItem('token', data.token);
        }
        navigate('/dashboard');
      } else {
        alert(`Login failed: ${data.error || 'Invalid credentials'}`);
      }
    } catch (error) {
      console.error('Login error:', error);
      alert('Could not connect to the server.');
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.badge}>WELCOME BACK!</div>
        <p style={styles.subtitle}>Log in to see what your clubs are up to.</p>
        
        <form onSubmit={handleLogin} style={styles.form}>
          <div style={styles.inputGroup}>
            <label style={styles.label}>EMAIL</label>
            <input 
              type="email" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)} 
              required 
              style={styles.input}
            />
          </div>
          <div style={styles.inputGroup}>
            <label style={styles.label}>PASSWORD</label>
            <input 
              type="password" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
              required 
              style={styles.input}
            />
          </div>
          <button type="submit" style={styles.button}>LOG IN →</button>
        </form>

        <p style={styles.footerText}>
          Need an account? <Link to="/register" style={styles.link}>CREATE ACCOUNT</Link>
        </p>
      </div>
    </div>
  );
}

