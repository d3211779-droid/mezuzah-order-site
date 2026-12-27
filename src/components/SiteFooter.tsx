const PHONE = "053-300-6797";
const linkClass = "inline-flex min-h-11 items-center gap-1 px-2 font-semibold text-gold-deep underline underline-offset-4";

/** Contact line at the end of every customer page. */
export default function SiteFooter() {
  return (
    <footer className="border-t border-line px-4 py-6 text-center text-sm text-brown-soft">
      <p>לשאלות אפשר לפנות אלינו</p>
      <p className="mt-1 flex flex-wrap items-center justify-center gap-x-4">
        <a href="https://wa.me/972533006797" target="_blank" rel="noopener noreferrer" className={linkClass}>
          WhatsApp
        </a>
        <a href="tel:+972533006797" className={linkClass}>
          טלפון <span dir="ltr">{PHONE}</span>
        </a>
      </p>
    </footer>
  );
}
