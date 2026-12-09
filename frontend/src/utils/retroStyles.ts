import type { CSSProperties } from "react";

const FONT_STACK = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const BORDER_THICK = "3px solid #000000";
const BORDER_THIN = "2px solid #000000";

const boxBase: CSSProperties = {
  backgroundColor: "#FFFFFF",
  color: "#000000",
  border: BORDER_THICK,
  boxShadow: "6px 6px 0px #000000",
  boxSizing: "border-box",
};

const btnBase: CSSProperties = {
  padding: "0.75rem 1rem",
  fontWeight: 800,
  border: BORDER_THIN,
  cursor: "pointer",
};

export const retroStyles: Record<string, CSSProperties> = {
  // Page shells
  container: {
    backgroundColor: "#D1D1D1",
    minHeight: "100vh",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    fontFamily: FONT_STACK,
    padding: "1rem",
    boxSizing: "border-box",
  },
  pageContainer: {
    backgroundColor: "#D1D1D1",
    minHeight: "100vh",
    fontFamily: FONT_STACK,
    padding: "2rem 1rem",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    boxSizing: "border-box",
  },
  sectionWidth: {
    width: "100%",
    maxWidth: "600px",
  },

  // Cards & surfaces
  card: {
    ...boxBase,
    width: "100%",
    maxWidth: "400px",
    padding: "2rem",
  },
  panel: {
    ...boxBase,
    width: "100%",
    maxWidth: "600px",
  },
  darkPanel: {
    ...boxBase,
    width: "100%",
    maxWidth: "600px",
    backgroundColor: "#000000",
    color: "#FFCC00",
    boxShadow: "6px 6px 0px #FFCC00",
    padding: "1.5rem",
  },
  cardHeaderYellow: {
    backgroundColor: "#FFCC00",
    borderBottom: BORDER_THICK,
    padding: "0.5rem 1rem",
    fontWeight: 900,
    fontSize: "0.85rem",
    letterSpacing: "1px",
    color: "#000000",
  },

  // Typography & badges
  badge: {
    backgroundColor: "#FFCC00",
    color: "#000000",
    fontWeight: 900,
    fontSize: "1.5rem",
    padding: "0.5rem 1rem",
    display: "inline-block",
    border: BORDER_THICK,
    boxShadow: "4px 4px 0px #000000",
    marginTop: 0,
    marginBottom: "1rem",
    letterSpacing: "1px",
    textTransform: "uppercase",
  },
  title: {
    margin: 0,
    fontSize: "1.2rem",
    fontWeight: 900,
    textTransform: "uppercase",
    color: "#000000",
  },
  subtitle: {
    fontSize: "0.9rem",
    color: "#333333",
    margin: "0.2rem 0",
  },

  // Forms & inputs
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "1rem",
  },
  inputGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "0.35rem",
  },
  label: {
    fontSize: "0.75rem",
    fontWeight: "bold",
    color: "#000000",
    letterSpacing: "0.5px",
    textAlign: "right"
  },
  input: {
    boxSizing: "border-box",
    width: "100%",
    fontFamily: FONT_STACK,
    color: "#000000",
    backgroundColor: "#FFFFFF",
    padding: "0.65rem 0.75rem",
    border: BORDER_THIN,
    fontSize: "0.95rem",
    lineHeight: 1.35,
    outline: "none",
  },
  // Buttons
  button: {
    ...btnBase,
    backgroundColor: "#FFCC00",
    color: "#000000",
    fontWeight: 900,
    padding: "0.9rem",
    boxShadow: "3px 3px 0px #000000",
    fontSize: "1rem",
    letterSpacing: "1px",
  },
  buttonDark: {
    ...btnBase,
    backgroundColor: "#000000",
    color: "#FFFFFF",
  },
  buttonLight: {
    ...btnBase,
    backgroundColor: "#FFFFFF",
    color: "#000000",
  },

  // Banners & links
  banner: {
    width: "100%",
    maxWidth: "600px",
    color: "#000000",
    border: BORDER_THIN,
    padding: "0.75rem 1rem",
    marginBottom: "1rem",
    fontWeight: 700,
    boxSizing: "border-box",
  },
  footerText: {
    marginTop: "1.5rem",
    fontSize: "0.85rem",
    color: "#000000",
    textAlign: "center",
  },
  link: {
    color: "#000000",
    fontWeight: "bold",
    textDecoration: "underline",
  },
};
