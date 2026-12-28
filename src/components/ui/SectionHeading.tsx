import type { ReactNode } from "react";

export function SectionHeading({
  title,
  description,
  eyebrow,
  className = "section-heading",
}: {
  title: string;
  description: string;
  eyebrow?: ReactNode;
  className?: string;
}) {
  return (
    <header className={className}>
      {eyebrow}
      <h2>{title}</h2>
      <p>{description}</p>
    </header>
  );
}
