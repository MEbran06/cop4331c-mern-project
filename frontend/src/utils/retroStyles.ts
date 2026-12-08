import type { CSSProperties } from "react";

export const retroStyles: Record<string, CSSProperties> = {
  container: {
    backgroundColor: '#D1D1D1',
    minHeight: '100vh',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    padding: '1rem'
  },
  card: {
    backgroundColor: '#FFFFFF',
    color: '#000000',
    border: '3px solid #000000',
    boxShadow: '6px 6px 0px #000000',
    width: '100%',
    maxWidth: '400px',
    padding: '2rem',
    boxSizing: 'border-box',
    marginTop: 0
  },
  badge: {
    backgroundColor: '#FFCC00',
    color: '#000000',
    fontWeight: '900',
    fontSize: '1.5rem',
    padding: '0.5rem 1rem',
    display: 'inline-block',
    border: '2px solid #000000',
    marginBottom: '1rem',
    letterSpacing: '1px'
  },
  subtitle: {
    fontSize: '0.9rem',
    color: '#333',
    marginBottom: '1.5rem'
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.2rem'
  },
  inputGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.4rem'
  },
  label: {
    color: '#000000',
    fontSize: '0.75rem',
    fontWeight: 'bold',
    letterSpacing: '0.5px'
  },
  input: {
    color: '#000000',
    padding: '0.75rem',
    border: '2px solid #000000',
    fontSize: '1rem',
    outline: 'none',
    backgroundColor: '#FAFAFA'
  },
  button: {
    backgroundColor: '#FFCC00',
    color: '#000000',
    fontWeight: '900',
    padding: '0.9rem',
    border: '2px solid #000000',
    cursor: 'pointer',
    boxShadow: '3px 3px 0px #000000',
    marginTop: '0.5rem',
    fontSize: '1rem',
    letterSpacing: '1px'
  },
  footerText: {
    marginTop: '1.5rem',
    fontSize: '0.85rem',
    textAlign: 'center'
  },
  link: {
    color: '#000000',
    fontWeight: 'bold',
    textDecoration: 'underline'
  }
}
