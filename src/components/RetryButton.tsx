"use client";

export default function RetryButton() {
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="mt-6 inline-flex min-h-12 items-center justify-center rounded-lg bg-gold-deep px-8 font-bold text-white transition hover:bg-gold-darker"
    >
      נסו שוב
    </button>
  );
}
