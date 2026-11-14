import type { CSSProperties } from "react";

export const buttonStyle: CSSProperties = {
  borderRadius: 999,
  border: "1px solid var(--scene-line-strong)",
  padding: "10px 18px",
  background: "rgba(255,255,255,0.045)",
  color: "var(--scene-text)",
  cursor: "pointer",
  fontSize: 14,
  fontWeight: 600,
  transition: "background 160ms ease, border-color 160ms ease, transform 160ms ease",
};

export const primaryButtonStyle: CSSProperties = {
  ...buttonStyle,
  background: "linear-gradient(115deg, #8058db, #d74d83)",
  border: "none",
  fontWeight: 700,
  boxShadow: "0 9px 24px rgba(181, 74, 163, 0.22)",
};

export const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 12px",
  borderRadius: 14,
  border: "1px solid var(--scene-line-strong)",
  background: "rgba(10,8,15,0.72)",
  color: "var(--scene-text)",
  fontSize: 16,
  fontFamily: "inherit",
};

export const cardStyle: CSSProperties = {
  borderRadius: "var(--scene-radius-md)",
  padding: 20,
  background: "var(--scene-surface)",
  border: "1px solid var(--scene-line)",
  display: "grid",
  gap: 12,
  boxShadow: "0 12px 36px rgba(0,0,0,0.18)",
};

export const linkButtonStyle: CSSProperties = {
  background: "none",
  border: "none",
  color: "var(--scene-muted)",
  opacity: 0.75,
  textDecoration: "underline",
  cursor: "pointer",
  padding: 0,
  fontSize: 13,
};

export function formatDate(value: Date) {
  return value.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
