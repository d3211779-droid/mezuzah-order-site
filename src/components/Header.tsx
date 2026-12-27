/** Short title above the order screen: the order itself has to be the first thing customers see. */
export default function Header() {
  return (
    <header className="px-4 pb-4 pt-5 text-center md:pt-7">
      <h1 className="text-2xl font-bold text-brown md:text-3xl">מזוזות מעוצבות בהתאמה אישית</h1>
      <p className="mt-1 text-sm text-brown-soft">
        {/* inline blocks: a narrow screen breaks between the facts, never inside one */}
        <span className="mx-1.5 inline-block">מודפסות בתלת־ממד לפי הבחירה שלכם</span>{" "}
        <span className="mx-1.5 inline-block">16 ס״מ · לקלף 12 ס״מ</span>
      </p>
    </header>
  );
}
