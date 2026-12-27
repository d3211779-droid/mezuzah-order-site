import type { ReactNode } from "react";

type Props = {
  id?: string;
  step: number;
  title: string;
  hint?: string;
  error?: string;
  children: ReactNode;
};

/** One numbered step of the order. The steps sit on one surface, separated by a thin line. */
export default function SectionCard({ id, step, title, hint, error, children }: Props) {
  return (
    <section
      id={id}
      tabIndex={id ? -1 : undefined}
      aria-labelledby={id ? `${id}-title` : undefined}
      aria-describedby={id && error ? `${id}-error` : undefined}
      className="scroll-mt-16 p-4 outline-none sm:p-6"
    >
      <h2 id={id ? `${id}-title` : undefined} className="text-xl font-bold">
        <span className="text-gold-deep">{step}.</span> {title}
      </h2>
      {hint && <p className="mt-1 text-sm text-brown-soft">{hint}</p>}
      <div className="mt-4">{children}</div>
      {error && (
        <p id={id ? `${id}-error` : undefined} role="alert" className="mt-4 text-sm font-medium text-error">
          {error}
        </p>
      )}
    </section>
  );
}
