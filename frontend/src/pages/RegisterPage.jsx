import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { retroStyles as styles } from '../utils/retroStyles';

export default function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('student');
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    const API_URL = window.location.hostname === 'localhost'
      ? 'http://localhost:5000/api/users'
      : '/api/users';

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, username, password, role })
      });

      if (response.ok) {
        alert('Account created successfully! Please log in.');
        navigate('/');
      } else {
        const errorData = await response.json();
        alert(`Registration failed: ${errorData.error || errorData.message}`);
      }
    } catch (error) {
      console.error('Registration error:', error);
      alert('Could not connect to the server.');
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <div style={styles.badge}>CREATE YOUR ACCOUNT</div>

        <form onSubmit={handleRegister} style={styles.form}>
          <div style={styles.inputGroup}>
            <label style={styles.label}>FULL NAME</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required style={styles.input} />
          </div>
          <div style={styles.inputGroup}>
            <label style={styles.label}>EMAIL</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required style={styles.input} />
          </div>
          <div style={styles.inputGroup}>
            <label style={styles.label}>USERNAME</label>
            <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} required style={styles.input} />
          </div>
          <div style={styles.inputGroup}>
            <label style={styles.label}>PASSWORD</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required style={styles.input} />
          </div>
          <div style={styles.inputGroup}>
            <label style={styles.label}>ROLE</label>
            <select value={role} onChange={(e) => setRole(e.target.value)} style={styles.input}>
              <option value="student">Student</option>
              <option value="club">Club</option>
            </select>
          </div>
          <button type="submit" style={styles.button}>CREATE ACCOUNT →</button>
        </form>

        <p style={styles.footerText}>
          Already have an account? <Link to="/" style={styles.link}>LOG IN</Link>
        </p>
      </div>
    </div>
  );
}
