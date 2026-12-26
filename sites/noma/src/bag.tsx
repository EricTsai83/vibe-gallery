import { useEffect, useState } from "react";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import Dialog from "./dialog";
import { price, type Piece } from "./catalog";
import Photo from "./photo";

const key = "noma:cart";
type Quantities = Record<string, number>;

export function useBag(products: Piece[]) {
  const [counts, set] = useState<Quantities>(() => {
    try {
      const data = JSON.parse(localStorage.getItem(key) ?? "{}");
      return Object.fromEntries(
        products.flatMap(({ id, name, price }) => {
          // Read existing bags once, then persist by stable product ID.
          const quantity = data[id] ?? data[name];
          return Number.isSafeInteger(quantity) &&
            quantity > 0 &&
            quantity * price <= Number.MAX_SAFE_INTEGER
            ? [[id, quantity]]
            : [];
        }),
      );
    } catch {
      return {};
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(counts));
    } catch {
      /* Session only when storage is disabled */
    }
  }, [counts]);
  const [view, show] = useState<"bag" | "review" | "done" | null>(null);
  const items = products.filter((p) => counts[p.id] > 0);
  const count = items.reduce((n, p) => n + counts[p.id], 0);
  const total = items.reduce((n, p) => n + p.price * counts[p.id], 0);
  function change(p: Piece, delta: number) {
    set((prev) => ({
      ...prev,
      [p.id]: Math.max(0, (prev[p.id] || 0) + delta),
    }));
  }
  return {
    add(p: Piece) {
      change(p, 1);
      show("bag");
    },
    trigger: (
      <button aria-label={"Shopping bag, " + count} onClick={() => show("bag")}>
        <ShoppingBag size={19} strokeWidth={1.5} /> <span>Bag ({count})</span>
      </button>
    ),
    panel: view && (
      <Dialog
        key={view}
        className="bag"
        title="Shopping bag"
        close={() => show(null)}
      >
        <h2>
          {view === "done"
            ? "Order preview complete"
            : view === "review"
              ? "Review order"
              : "Shopping bag"}
        </h2>
        {items.map((p) => (
          <div key={p.id} className="bag-row">
            <Photo
              thumbnail
              className="size-16 object-cover sm:size-24"
              src={p.image}
              alt=""
            />
            <div className="flex-1">
              {p.name}
              <div className="quantity">
                {view === "bag" && (
                  <button
                    aria-label={"Remove one " + p.name}
                    onClick={() => change(p, -1)}
                  >
                    <Minus size={18} />
                  </button>
                )}
                {counts[p.id]}
                {view === "bag" && (
                  <button
                    aria-label={"Add one " + p.name}
                    onClick={() => change(p, 1)}
                  >
                    <Plus size={18} />
                  </button>
                )}
              </div>
            </div>
            <strong>{price(p.price * counts[p.id])}</strong>
          </div>
        ))}
        {count > 0 ? (
          <>
            <p className="subtotal">
              Subtotal <strong aria-live="polite">{price(total)}</strong>
            </p>
            {view === "review" && (
              <p>This is a demo checkout. No payment or order will be sent.</p>
            )}
            <button
              className="cta mt-6 w-full"
              onClick={() => {
                if (view === "bag") show("review");
                else {
                  show("done");
                  set({});
                }
              }}
            >
              {view === "bag" ? "Checkout" : "Confirm demo order"}
            </button>
            {view === "review" && (
              <button className="mt-4 underline" onClick={() => show("bag")}>
                Edit bag
              </button>
            )}
          </>
        ) : (
          <>
            <p>
              {view === "done"
                ? "Thank you for trying the store. No order was placed."
                : "Your bag is empty."}
            </p>
            <button className="cta mt-5" onClick={() => show(null)}>
              Continue browsing
            </button>
          </>
        )}
      </Dialog>
    ),
  };
}
