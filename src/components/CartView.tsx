"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useCart } from "@/lib/cart/context";
import { PROBLEM_TEXT, resolveCart, type ResolvedLine } from "@/lib/cart/resolve";
import { MAX_LINES, MAX_QUANTITY, type CartLine } from "@/lib/cart/store";
import { useCatalog } from "@/lib/catalog/context";
import { formatPrice } from "@/lib/money";
import { ItemDetails, ItemThumb, PromoNote, UnitPrice } from "./CartItemParts";
import Skeleton from "./Skeleton";

const stepButton =
  "flex h-11 w-11 items-center justify-center rounded-lg border border-field bg-white text-xl font-bold transition hover:border-gold-deep aria-disabled:cursor-not-allowed aria-disabled:opacity-40";

/** The last removed line, kept so it can be put back. */
type Removed = { line: CartLine; index: number; name: string };

function RemovedNotice({ name, onUndo }: { name: string; onUndo: () => void }) {
  return (
    <div
      role="status"
      data-removed-notice
      className="flex flex-wrap items-center justify-between gap-x-3 rounded-xl bg-white px-4 py-2 text-start"
    >
      <span className="text-sm">המזוזה &quot;{name}&quot; הוסרה מהסל</span>
      <button
        type="button"
        autoFocus
        onClick={onUndo}
        className="inline-flex min-h-11 items-center rounded-lg px-2 font-bold text-gold-deep underline underline-offset-4"
      >
        ביטול ההסרה
      </button>
    </div>
  );
}

function CartItemCard({ item, onRemove }: { item: ResolvedLine; onRemove: (name: string) => void }) {
  const cart = useCart();
  const { line } = item;
  const name = item.model?.name ?? (line.modelName || "הדגם");

  return (
    <li data-cart-item={line.key} tabIndex={-1} className={`rounded-xl border bg-white p-4 outline-none ${item.problem ? "border-error/50" : "border-line"}`}>
      <div className="flex gap-4">
        <ItemThumb item={item} />
        <div className="min-w-0 flex-1">
          <ItemDetails item={item} />
          <div className="mt-2">
            <UnitPrice item={item} />
          </div>
        </div>
      </div>

      {item.problem ? (
        <p role="alert" data-item-problem className="mt-3 rounded-xl bg-[#fbeceb] px-3 py-2 text-sm font-medium text-error">
          {PROBLEM_TEXT[item.problem]} יש להסיר אותו כדי להמשיך.
        </p>
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2" role="group" aria-label={`כמות – ${name}`}>
            <button
              type="button"
              aria-label="הקטנת כמות"
              // aria-disabled, not disabled: a disabled button would drop the keyboard focus
              aria-disabled={line.quantity <= 1}
              onClick={() => line.quantity > 1 && cart.setQuantity(line.key, line.quantity - 1)}
              className={stepButton}
            >
              −
            </button>
            <span data-quantity aria-live="polite" className="min-w-10 text-center text-lg font-bold tabular-nums">
              {line.quantity}
            </span>
            <button
              type="button"
              aria-label="הגדלת כמות"
              aria-disabled={line.quantity >= MAX_QUANTITY}
              onClick={() => line.quantity < MAX_QUANTITY && cart.setQuantity(line.key, line.quantity + 1)}
              className={stepButton}
            >
              +
            </button>
          </div>
          <p className="text-sm text-brown-soft">
            סה״כ לפריט:{" "}
            <strong data-line-total className="text-lg text-brown">
              {formatPrice(item.lineTotalAgorot ?? 0)}
            </strong>
          </p>
        </div>
      )}
      {line.quantity >= MAX_QUANTITY && !item.problem && (
        <p className="mt-2 text-xs text-brown-soft">הגעתם למקסימום של {MAX_QUANTITY} יחידות מאותה מזוזה.</p>
      )}

      <div className="mt-3 border-t border-line pt-2">
        <button
          type="button"
          onClick={() => onRemove(name)}
          className="inline-flex min-h-11 items-center rounded-lg px-1 text-sm font-semibold text-error underline-offset-4 hover:underline"
        >
          הסר מהסל
        </button>
      </div>
    </li>
  );
}

export default function CartView() {
  const cart = useCart();
  const catalog = useCatalog();
  const [removed, setRemoved] = useState<Removed | null>(null);

  const remove = (line: CartLine, name: string) => {
    setRemoved({ line, name, index: cart.lines.findIndex((l) => l.key === line.key) });
    cart.remove(line.key);
  };
  // shown where the removed card was, so it is right where the customer is looking
  const notice = removed && (
    <RemovedNotice
      name={removed.name}
      onUndo={() => {
        cart.restore(removed.line, removed.index);
        setRemoved(null);
        // the undo button is gone now, so continue from the item it brought back
        const key = removed.line.key;
        requestAnimationFrame(() =>
          document.querySelector<HTMLElement>(`[data-cart-item="${CSS.escape(key)}"]`)?.focus({ preventScroll: true }),
        );
      }}
    />
  );

  if (!cart.ready) return <Skeleton label="טוען את הסל…" shape="list" />;

  if (cart.lines.length === 0) {
    return (
      <div className="mx-auto max-w-md space-y-4">
      {notice}
        <div data-cart-empty className="rounded-xl border border-line bg-white p-8 text-center">
          <h2 className="text-xl font-bold">הסל שלכם ריק</h2>
          <p className="mt-2 text-brown-soft">בחרו דגם, צבע ומילוי והוסיפו את המזוזה לסל.</p>
          <Link
            href="/"
            className="mt-6 inline-flex min-h-12 items-center justify-center rounded-lg bg-gold-deep px-8 font-bold text-white transition hover:bg-gold-darker"
          >
            לבחירת מזוזה
          </Link>
        </div>
      </div>
    );
  }

  const { items, totalAgorot, hasProblems, units: promoUnits } = resolveCart(cart.lines, catalog);
  const units = cart.lines.reduce((sum, l) => sum + l.quantity, 0);
  const rows: ReactNode[] = items.map((item) => (
    <CartItemCard key={item.line.key} item={item} onRemove={(name) => remove(item.line, name)} />
  ));
  if (notice) rows.splice(Math.min(removed!.index, rows.length), 0, <li key="removed">{notice}</li>);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div>
        <div className="mb-4 empty:hidden">
          <PromoNote promo={catalog.promo} units={promoUnits} />
        </div>
        <ul className="space-y-4">
          {rows}
        </ul>
        <Link href="/" className="mt-4 inline-flex min-h-11 items-center font-semibold text-gold-deep">
          + הוספת מזוזה נוספת
        </Link>
        <p className="text-xs text-brown-soft">
          עד {MAX_LINES} מוצרים שונים בסל ו-{MAX_QUANTITY} יחידות מכל מוצר.
        </p>
        <p className="mt-2 text-sm text-brown-soft">איסוף עצמי בתיאום מראש.</p>
      </div>

      <section
        aria-label="סיכום ההזמנה"
        data-cart-summary
        className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white p-4 shadow-[0_-4px_16px_rgba(60,48,40,0.08)] lg:sticky lg:top-16 lg:rounded-xl lg:border lg:p-6 lg:shadow-none"
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 lg:block">
          <div>
            <p className="text-sm text-brown-soft">
              סה״כ להזמנה {units > 1 && `(${units} יחידות)`}
            </p>
            <p className="flex flex-wrap items-baseline gap-x-2">
              <strong data-cart-total aria-live="polite" className="text-2xl font-bold">
                {formatPrice(totalAgorot)}
              </strong>
              <span className="text-sm text-brown-soft">כולל מע״מ</span>
            </p>
          </div>
          {hasProblems ? (
            <div className="lg:mt-4">
              <p role="alert" className="mb-2 hidden text-sm font-medium text-error lg:block">
                יש להסיר את הפריטים שאינם זמינים כדי להמשיך.
              </p>
              <span
                aria-disabled="true"
                className="flex min-h-14 shrink-0 whitespace-nowrap cursor-not-allowed items-center justify-center rounded-lg bg-line px-6 text-lg font-bold text-brown-soft"
              >
                המשך להזמנה
              </span>
            </div>
          ) : (
            <Link
              href="/checkout"
              className="flex min-h-14 shrink-0 whitespace-nowrap items-center justify-center rounded-lg bg-gold-deep px-6 text-lg font-bold text-white transition hover:bg-gold-darker lg:mt-4"
            >
              המשך להזמנה
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}
