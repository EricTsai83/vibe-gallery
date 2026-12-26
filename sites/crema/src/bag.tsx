import { useEffect, useState } from "react";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import { products, type Product } from "./content";
import Dialog from "./dialog";

// Keep saved baskets when the storefront is renamed.
const storageKey = "crema:cart";
// Even a full bag restored from storage must have a safe integer subtotal.
const maxQuantity = Math.floor(
  Number.MAX_SAFE_INTEGER /
    products.reduce((sum, product) => sum + product.price, 0),
);
type Quantities = Partial<Record<Product["name"], number>>;
type Bag = ReturnType<typeof useBag>;
type Step = "bag" | "review" | "done";

function loadQuantities(): Quantities {
  const counts: Quantities = {};
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
    for (const { name } of products) {
      const quantity = saved?.[name];
      if (
        Number.isSafeInteger(quantity) &&
        quantity > 0 &&
        quantity <= maxQuantity
      ) {
        counts[name] = quantity;
      }
    }
  } catch {
    // Private browsing or invalid stored JSON. The bag still works in memory.
  }
  return counts;
}

export function useBag() {
  const [counts, setCounts] = useState(loadQuantities);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(counts));
    } catch {
      // Storage may be blocked or full.
    }
  }, [counts]);

  function change(product: Product, delta: 1 | -1) {
    setCounts((previous) => {
      const quantity = (previous[product.name] ?? 0) + delta;
      if (quantity > maxQuantity) return previous;
      const next = { ...previous };
      if (quantity <= 0) delete next[product.name];
      else next[product.name] = quantity;
      return next;
    });
  }

  const items = products.flatMap((product) => {
    const quantity = counts[product.name] ?? 0;
    return quantity
      ? [{ product, quantity, amount: product.price * quantity }]
      : [];
  });
  return {
    items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: items.reduce((sum, item) => sum + item.amount, 0),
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
    <button
      aria-label={"Shopping bag, " + count}
      aria-haspopup="dialog"
      onClick={open}
    >
      <ShoppingBag />
      {count > 0 && (
        <b className="absolute -right-1 top-0 rounded-full bg-[var(--accent)] px-1 text-xs text-[var(--paper)]">
          {count}
        </b>
      )}
    </button>
  );
}

const headings = {
  bag: "Shopping bag",
  review: "Review order",
  done: "Order preview complete",
};

export function BagDialog({ bag, close }: { bag: Bag; close: () => void }) {
  const [step, setStep] = useState<Step>("bag");

  function confirm() {
    bag.clear();
    setStep("done");
  }

  return (
    <Dialog key={step} title="Shopping bag" close={close}>
      <p className="label">Tavola shop</p>
      <h2>{headings[step]}</h2>
      {bag.items.map(({ product, quantity, amount }) => (
        <div
          key={product.name}
          className="bag-line flex items-center gap-3 py-5"
        >
          <img
            className="size-16 object-contain sm:size-24"
            src={product.image}
            alt=""
          />
          <div className="flex-1">
            {product.name}
            <div className="flex items-center gap-3 mt-1">
              {step === "bag" && (
                <button
                  aria-label={"Remove one " + product.name}
                  onClick={() => bag.change(product, -1)}
                >
                  <Minus size={18} />
                </button>
              )}
              {quantity}
              {step === "bag" && (
                <button
                  aria-label={"Add one " + product.name}
                  onClick={() => bag.change(product, 1)}
                >
                  <Plus size={18} />
                </button>
              )}
            </div>
          </div>
          <strong>€{amount}</strong>
        </div>
      ))}
      {bag.count > 0 ? (
        <>
          <p className="flex justify-between" aria-live="polite">
            Subtotal <strong>€{bag.subtotal}</strong>
          </p>
          {step === "review" && (
            <p>This is a demo checkout. No payment or order will be sent.</p>
          )}
          <button
            className="cta mt-6 w-full"
            onClick={step === "bag" ? () => setStep("review") : confirm}
          >
            {step === "bag" ? "Checkout" : "Confirm demo order"}
          </button>
          {step === "review" && (
            <button className="mt-4 underline" onClick={() => setStep("bag")}>
              Edit bag
            </button>
          )}
        </>
      ) : (
        <>
          <p>
            {step === "done"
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
