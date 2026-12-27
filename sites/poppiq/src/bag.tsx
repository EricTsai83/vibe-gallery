import { useEffect, useState } from "react";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import { flavors, thumbnail, type Flavor } from "./catalog";
import Dialog from "./dialog";

const key = "poppiq:cart";
type Quantities = Partial<Record<Flavor["name"], number>>;

function readBag(): Quantities {
  const counts: Quantities = {};
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? "{}");
    for (const { name, price } of flavors) {
      const quantity = data?.[name];
      if (
        Number.isSafeInteger(quantity) &&
        quantity > 0 &&
        Number.isSafeInteger(quantity * price)
      ) {
        counts[name] = quantity;
      }
    }
  } catch {
    // Invalid or inaccessible saved data should not block the shop.
  }
  return counts;
}

export function useBag() {
  const [counts, setCounts] = useState(readBag);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(counts));
    } catch {
      // Session only when storage is disabled.
    }
  }, [counts]);

  function change({ name, price }: Flavor, delta: 1 | -1) {
    setCounts((previous) => {
      const quantity = (previous[name] ?? 0) + delta;
      if (!Number.isSafeInteger(quantity * price)) return previous;
      const next = { ...previous };
      if (quantity > 0) next[name] = quantity;
      else delete next[name];
      return next;
    });
  }

  const items = flavors.flatMap((flavor) => {
    const quantity = counts[flavor.name];
    return quantity
      ? [{ flavor, quantity, subtotal: quantity * flavor.price }]
      : [];
  });
  return {
    items,
    count: items.reduce((n, item) => n + item.quantity, 0),
    total: items.reduce((n, item) => n + item.subtotal, 0),
    change,
    clear: () => setCounts({}),
  };
}

export function BagButton({
  count,
  open,
}: {
  count: number;
  open: () => void;
}) {
  return (
    <button aria-label={"Shopping bag, " + count} onClick={open}>
      <ShoppingBag />
      {count > 0 && (
        <b className="absolute -right-2 top-0 rounded-full bg-current px-1 text-xs">
          <span style={{ color: "var(--paper)" }}>{count}</span>
        </b>
      )}
    </button>
  );
}

const titles = {
  bag: "Shopping bag",
  review: "Review order",
  done: "Order preview complete",
};

export function BagDialog({
  bag,
  close,
}: {
  bag: ReturnType<typeof useBag>;
  close: () => void;
}) {
  const [view, show] = useState<keyof typeof titles>("bag");

  function checkout() {
    if (view === "bag") return show("review");
    bag.clear();
    show("done");
  }

  return (
    <Dialog key={view} title={titles[view]} close={close}>
      {bag.items.map(({ flavor, quantity, subtotal }) => (
        <div
          key={flavor.name}
          className="flex items-center gap-3 border-b py-5"
        >
          <img
            className="size-16 object-cover sm:size-24"
            src={thumbnail(flavor)}
            alt=""
          />
          <div className="flex-1">
            {flavor.name}
            <div className="flex items-center gap-3 mt-1">
              {view === "bag" && (
                <button
                  aria-label={"Remove one " + flavor.name}
                  onClick={() => bag.change(flavor, -1)}
                >
                  <Minus size={18} />
                </button>
              )}
              {quantity}
              {view === "bag" && (
                <button
                  aria-label={"Add one " + flavor.name}
                  onClick={() => bag.change(flavor, 1)}
                >
                  <Plus size={18} />
                </button>
              )}
            </div>
          </div>
          <strong>${subtotal}</strong>
        </div>
      ))}
      {bag.count > 0 ? (
        <>
          <p className="flex justify-between">
            Subtotal <strong>${bag.total}</strong>
          </p>
          {view === "review" && (
            <p>This is a demo checkout. No payment or order will be sent.</p>
          )}
          <button className="cta mt-6 w-full" onClick={checkout}>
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
          <button className="cta mt-5" onClick={close}>
            Continue browsing
          </button>
        </>
      )}
    </Dialog>
  );
}
