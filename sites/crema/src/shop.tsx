import { products, type Product } from "./content";
import DeferredImage from "./deferred-image";
import Seal from "./seal";

export default function Shop({ add }: { add: (product: Product) => void }) {
  return (
    <section className="shop" id="shop">
      <div className="awning" aria-hidden="true" />
      <div className="shop-intro">
        <p className="label">The shop</p>
        <h2>
          Tavola
          <br />
          <em>at home.</em>
        </h2>
        <Seal />
      </div>
      {products.map((product) => (
        <article key={product.name}>
          <DeferredImage src={product.image} alt={product.name} />
          <h3>{product.name}</h3>
          <p>{product.detail}</p>
          <button
            className="cta"
            aria-haspopup="dialog"
            onClick={() => add(product)}
          >
            Add to bag · €{product.price}
          </button>
        </article>
      ))}
    </section>
  );
}
