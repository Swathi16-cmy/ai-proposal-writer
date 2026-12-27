import React from "react";
import Icon from "./Icon";
import { useTheme } from "../context/ThemeContext";

export default function ThemeToggle({ className = "" }) {
  const { resolved, toggle } = useTheme();
  const next = resolved === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      className={`icon-btn theme-toggle ${className}`}
      onClick={toggle}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
    >
      <span className={`theme-toggle-icon ${resolved}`}>
        <Icon name={resolved === "dark" ? "sun" : "moon"} size={18} />
      </span>
    </button>
  );
}
