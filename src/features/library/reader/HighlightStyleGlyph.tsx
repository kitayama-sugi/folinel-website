import type { MarkStyle } from "../api";

export function HighlightStyleGlyph({
  style,
  color,
}: {
  style: MarkStyle;
  color: string;
}) {
  if (style === "background") {
    return (
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="2"
          y="3"
          width="16"
          height="14"
          rx="4"
          fill={color}
          fillOpacity="0.32"
        />
        <path
          d="M6.4 13.8L9.65 5.8H10.5L13.75 13.8M7.55 11.15H12.6"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (style === "underline") {
    return (
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M6.4 12.6L9.65 4.8H10.5L13.75 12.6M7.55 10.05H12.6"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line
          x1="3.5"
          y1="15.8"
          x2="16.5"
          y2="15.8"
          stroke={color}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6.4 12.4L9.65 4.6H10.5L13.75 12.4M7.55 9.85H12.6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3 15.8C4.1 14.5 5.2 14.5 6.3 15.8C7.4 17.1 8.5 17.1 9.6 15.8C10.7 14.5 11.8 14.5 12.9 15.8C14 17.1 15.1 17.1 16.2 15.8C16.6 15.3 17 15.1 17.3 15.1"
        stroke={color}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
