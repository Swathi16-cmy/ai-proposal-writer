import React from "react";
import { STATUS_META } from "../lib/format";

export default function StatusStamp({ status, large = false }) {
  const label = STATUS_META[status]?.label || status;
  return <span className={`stamp stamp-${status} ${large ? "stamp-large" : ""}`}>{label}</span>;
}
