import { useEffect, useState } from "react";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import Dialog from "./dialog";

type Product = { name: string; price: number; image: string };
const key = "poppiq:cart";
type Quantities = Record<string, number>;

export function useBag(products: Product[]) {
  const [counts, set] = useState<Quantities>(() => {
    try {
      const data = JSON.parse(localStorage.getItem(key) ?? "{}");
      return Object.fromEntries(
        products
          .filter((p) => Number.isSafeInteger(data[p.name]) && data[p.name] > 0)
          .map((p) => [p.name, data[p.name]]),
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
  const items = products.filter((p) => counts[p.name] > 0);
  const count = items.reduce((n, p) => n + counts[p.name], 0);
  const total = items.reduce((n, p) => n + p.price * counts[p.name], 0);
  function change(p: Product, delta: number) {
    set((prev) => ({
      ...prev,
      [p.name]: Math.max(0, (prev[p.name] || 0) + delta),
    }));
  }
  return {
    add(p: Product) {
      change(p, 1);
      show("bag");
    },
    trigger: (
      <button aria-label={"Shopping bag, " + count} onClick={() => show("bag")}>
        <ShoppingBag />
        {count > 0 && (
          <b className="absolute -right-2 top-0 rounded-full bg-current px-1 text-xs">
            <span style={{ color: "var(--paper)" }}>{count}</span>
          </b>
        )}
      </button>
    ),
    panel: view && (
      <Dialog key={view} title="Shopping bag" close={() => show(null)}>
        <h2>
          {view === "done"
            ? "Order preview complete"
            : view === "review"
              ? "Review order"
              : "Shopping bag"}
        </h2>
        {items.map((p) => (
          <div key={p.name} className="flex items-center gap-3 border-b py-5">
            <img
              className="size-16 object-cover sm:size-24"
              src={p.image}
              alt=""
            />
            <div className="flex-1">
              {p.name}
              <div className="flex items-center gap-3 mt-1">
                {view === "bag" && (
                  <button
                    aria-label={"Remove one " + p.name}
                    onClick={() => change(p, -1)}
                  >
                    <Minus size={18} />
                  </button>
                )}
                {counts[p.name]}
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
            <strong>${p.price * counts[p.name]}</strong>
          </div>
        ))}
        {count > 0 ? (
          <>
            <p className="flex justify-between">
              Subtotal <strong>${total}</strong>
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
