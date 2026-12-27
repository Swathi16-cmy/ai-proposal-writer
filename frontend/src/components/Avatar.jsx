import React from "react";
import { initials, avatarStyle } from "../lib/format";

export default function Avatar({ name, size = 36 }) {
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38, ...avatarStyle(name) }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}
