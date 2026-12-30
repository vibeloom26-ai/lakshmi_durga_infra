import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  DimensionLine,
  EASE,
  Reveal,
  SplitText,
  TiltCard,
} from "@/components/motion";
import { productGroups, belongsTo, photoUrl, type Product } from "@/lib/platform/catalogue";
import { productExamples, type ProductExample } from "@/lib/platform/product-examples";
import { company } from "@/lib/platform/data";
import { useLiveCatalogue } from "@/lib/platform/live-catalogue";
import { PublicLayout } from "./layout";
import { ServicesShowcase } from "./services-showcase";
import { ManagedImage, ManagedMaskImage, useManagedImageUrl } from "./managed-image";

const categoryIconPositions = ["7%", "35%", "63%", "92%"];

function CatalogueContact() {
  return (
    <section className="catalogue-contact">
      <div>
        <h2>Need help choosing the right solution?</h2>
        <p>Tell us about your project and the finishes you are considering.</p>
      </div>
      <Link className="catalogue-button" to="/" hash="contact" hashScrollIntoView={false}>
        Contact us <ArrowRight size={16} />
      </Link>
    </section>
  );
}

export function ProductsGallery({ embedded = false }: { embedded?: boolean }) {
  const { products, waiting, unavailable } = useLiveCatalogue();
  if (waiting || !products.length)
    return (
      <section id="products" className="product-catalogue catalogue-intro">
        <p role="status">
          {unavailable
            ? "The catalogue could not be loaded."
            : waiting
              ? "Loading products..."
              : "No products are currently published."}
        </p>
      </section>
    );
  return <Gallery embedded={embedded} products={products} />;
}

function Gallery({ embedded, products }: { embedded: boolean; products: Product[] }) {
  const Title = embedded ? "h2" : "h1";
  const ProductName = embedded ? "h3" : "h2";
  const [selected, select] = useState<Product[0]>();
  // Counts tab changes, so the visible cards re-deal only when a tab is chosen.
  const [shuffle, setShuffle] = useState(0);
  const active = Math.max(
    0,
    products.findIndex((product) => product[0] === selected),
  );
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; horizontal: boolean } | null>(null);
  const suppressClick = useRef(false);
  const count = products.length;
  const current = products[active] ?? products[0]!;
  const managedArt = useManagedImageUrl("/images/product-category-icons.png");
  // Without an admin-uploaded sheet, use the lighter WebP copy.
  const categoryArt =
    managedArt === "/images/product-category-icons.png"
      ? "/images/product-category-icons.webp"
      : managedArt;
  const latestProducts = useRef(products);
  useEffect(() => {
    latestProducts.current = products;
  }, [products]);
  const setActive = (index: number) => select(products[index]?.[0]);
  const move = (direction: number) => setActive((active + direction + count) % count);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    let last = -Infinity;
    let total = 0;
    let moved = false;
    function onWheel(event: WheelEvent) {
      const horizontal = event.deltaX || (event.shiftKey ? event.deltaY : 0);
      if (
        event.ctrlKey ||
        !horizontal ||
        (!event.shiftKey && Math.abs(horizontal) <= Math.abs(event.deltaY) * 1.25)
      )
        return;
      event.preventDefault();
      if (event.timeStamp - last > 140) {
        total = 0;
        moved = false;
      }
      last = event.timeStamp;
      if (moved) return;
      total += horizontal * (event.deltaMode === 0 ? 1 : 16);
      if (Math.abs(total) >= 65) {
        const direction = Math.sign(total);
        select((slug) => {
          const list = latestProducts.current;
          const index = Math.max(
            0,
            list.findIndex((item) => item[0] === slug),
          );
          return list[(index + direction + list.length) % list.length]?.[0];
        });
        moved = true;
      }
    }
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [count]);

  return (
    <div className="product-catalogue" style={{ "--category-art": `url("${categoryArt}")` } as CSSProperties}>
      <section id="products" aria-labelledby="catalogue-title">
        <div className="catalogue-intro">
          <Title id="catalogue-title">
            <SplitText text="Materials that shape spaces." />
          </Title>
          <DimensionLine label={`${products.length} products`} />
          <Reveal as="p" y={16} delay={0.3}>
            Explore architectural materials, interior systems, and exterior finishes.
          </Reveal>
        </div>
        <nav className="catalogue-categories" aria-label="Product categories">
          {productGroups.map(([label, categories], index) => {
            const first = products.findIndex((product) => belongsTo(product, categories));
            if (first < 0) return null;
            const pressed = belongsTo(current, categories);
            return (
              <button
                key={label}
                type="button"
                aria-pressed={pressed}
                onClick={() => {
                  if (!pressed) setShuffle((n) => n + 1);
                  setActive(first);
                }}
                aria-label={label}
                title={label}
              >
                {pressed && (
                  <motion.span
                    layoutId="catalogue-tab-pill"
                    className="catalogue-category-pill"
                    transition={{ duration: 0.7, ease: EASE }}
                    aria-hidden="true"
                  />
                )}
                <span
                  className="catalogue-category-icon"
                  style={
                    {
                      "--category-art-position": categoryIconPositions[index] + " 71%",
                    } as CSSProperties
                  }
                  aria-hidden="true"
                />
                <span className="catalogue-category-label" aria-hidden="true">
                  {label}
                </span>
              </button>
            );
          })}
        </nav>
        <div className="catalogue-frame">
          <div
            className="catalogue-stage"
            ref={stage}
            role="region"
            tabIndex={0}
            aria-label="Product gallery. Use the left and right arrow keys to browse."
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
              event.preventDefault();
              move(event.key === "ArrowRight" ? 1 : -1);
              event.currentTarget.focus();
            }}
            onPointerDown={(event) => {
              if (!event.isPrimary || event.button !== 0) return;
              suppressClick.current = false;
              drag.current = {
                id: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                horizontal: false,
              };
            }}
            onPointerMove={(event) => {
              const start = drag.current;
              if (!start || start.id !== event.pointerId || start.horizontal) return;
              const x = Math.abs(event.clientX - start.x);
              const y = Math.abs(event.clientY - start.y);
              if (x > 12 && x > y * 1.25) {
                start.horizontal = true;
                event.currentTarget.setPointerCapture(event.pointerId);
              } else if (y > 10 && y > x) drag.current = null;
            }}
            onPointerUp={(event) => {
              const start = drag.current;
              if (!start || start.id !== event.pointerId) return;
              drag.current = null;
              if (!start.horizontal) return;
              suppressClick.current = true;
              const distance = event.clientX - start.x;
              if (Math.abs(distance) > 33) move(distance < 0 ? 1 : -1);
            }}
            onPointerCancel={() => {
              drag.current = null;
            }}
            onClickCapture={(event) => {
              if (suppressClick.current && event.detail) {
                event.preventDefault();
                event.stopPropagation();
              }
              suppressClick.current = false;
            }}
          >
            {products.map((product, index) => {
              const relative = index - active;
              const offset = relative - Math.round(relative / count) * count;
              const distance = Math.abs(offset);
              const style = {
                "--offset": offset,
                "--angle": -offset * 13 + "deg",
                // Side cards sit at 0.88 of the centre card, at half opacity.
                "--scale": distance === 0 ? 1.3 : distance === 1 ? 1.3 * 0.88 : 1,
                opacity: distance > 2 ? 0 : distance === 0 ? 1 : distance === 1 ? 0.5 : 0.28,
                zIndex: 5 - Math.min(distance, 5),
              } as CSSProperties;
              return (
                <Link
                  to="/products/$slug"
                  params={{ slug: product[0] }}
                  key={product[0]}
                  className={"catalogue-card glass-edge" + (distance > 1 ? " far" : "")}
                  style={style}
                  aria-current={index === active ? "true" : undefined}
                  aria-label={(index === active ? "View " : "Center ") + product[1]}
                  tabIndex={index === active ? 0 : -1}
                  inert={distance > 2}
                  onClick={(event) => {
                    if (
                      index === active ||
                      event.ctrlKey ||
                      event.metaKey ||
                      event.altKey ||
                      event.shiftKey
                    )
                      return;
                    event.preventDefault();
                    setActive(index);
                  }}
                >
                  <TiltCard className="catalogue-card-tilt" disabled={distance !== 0}>
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span
                        key={distance > 2 ? "still" : shuffle}
                        className="catalogue-card-art"
                        initial={{ opacity: 0, scale: 0.95, y: 14 }}
                        animate={{
                          opacity: 1,
                          scale: 1,
                          y: 0,
                          transition: { duration: 0.8, ease: EASE, delay: 0.06 * distance },
                        }}
                        exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.3, ease: EASE } }}
                      >
                        <ManagedMaskImage
                          source={photoUrl(product)}
                          alt={`${product[1]} sample finish`}
                          loading="lazy"
                          decoding="async"
                          draggable={false}
                        />
                      </motion.span>
                    </AnimatePresence>
                  </TiltCard>
                </Link>
              );
            })}
          </div>
          <button
            type="button"
            className="catalogue-arrow previous"
            aria-label="Previous product"
            onClick={() => move(-1)}
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            className="catalogue-arrow next"
            aria-label="Next product"
            onClick={() => move(1)}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="catalogue-caption" aria-live="polite" aria-atomic="true">
          <div key={current[0]} className="catalogue-text-reveal">
            <p>{current[2]}</p>
            <ProductName>{current[1]}</ProductName>
            <p>{current[4]}</p>
          </div>
          <Link to="/products/$slug" params={{ slug: current[0] }}>
            View product <ChevronRight size={16} />
          </Link>
        </div>
        <progress
          className="catalogue-progress"
          aria-label="Position in the collection"
          value={active + 1}
          max={count}
        />
      </section>
    </div>
  );
}

/** Home page order: the services carousel, how we work, the catalogue, then whatever follows. */
export function ProductsAndServices({
  embedded = false,
  afterShowcase,
  afterServices,
}: {
  embedded?: boolean;
  /** Placed straight after the services carousel. */
  afterShowcase?: ReactNode;
  afterServices?: ReactNode;
}) {
  return (
    <div className="catalogue-services-flow">
      <ServicesShowcase />
      {afterShowcase}
      <ProductsGallery embedded={embedded} />
      {afterServices}
    </div>
  );
}

/** The Products page shows the product and material catalogue only. */
export function ProductsPage() {
  return (
    <PublicLayout>
      <ProductsGallery />
      <div className="product-catalogue">
        <CatalogueContact />
      </div>
    </PublicLayout>
  );
}

export const productEnquiry = (name: string) =>
    "https://wa.me/91" +
    company.whatsapp +
    "?text=" +
    encodeURIComponent("Hello, I would like to enquire about " + name + ".");

export function ProductPage({ product: initial }: { product: Product }) {
  const { products, waiting, unavailable } = useLiveCatalogue();
  const product = products.find((item) => item[0] === initial[0]);
  if (!product)
    return (
      <PublicLayout>
        <section className="section">
          <h1>
            {unavailable
              ? "The catalogue could not be loaded."
              : waiting
                ? "Loading product..."
                : "Product unavailable"}
          </h1>
          <Link to="/products">Browse products</Link>
        </section>
      </PublicLayout>
    );
  const [slug, name, category, , description] = product;
  const related = products.filter((item) => item[0] !== slug);
  const group = productGroups.find(([, categories]) => belongsTo(product, categories));
  const ordered = group
    ? [
        ...related.filter((item) => belongsTo(item, group[1])),
        ...related.filter((item) => !belongsTo(item, group[1])),
      ]
    : related;
  const whatsapp = productEnquiry(name);
  const examples = productExamples[slug] ?? [];
  return (
    <PublicLayout>
      <div className="product-catalogue">
        <article className="catalogue-detail">
          <nav aria-label="Breadcrumb">
            <Link to="/">Home</Link> / <Link to="/products">Products</Link> / {category}
          </nav>
          <div className="catalogue-detail-grid">
            <ManagedMaskImage
              frameClassName="catalogue-detail-frame"
              className="catalogue-detail-image"
              source={photoUrl(product)}
              alt={name}
            />
            <div>
              <p className="catalogue-tag">{category}</p>
              <h1>{name}</h1>
              <p>{description}</p>
              <details>
                <summary>Finishes and specifications</summary>
                <p>
                  Ask us about available finishes, dimensions, and installation options for your
                  project.
                </p>
              </details>
              <div className="catalogue-actions">
                <a className="catalogue-button" href={whatsapp} target="_blank" rel="noopener">
                  Enquire about this product <ArrowRight size={16} />
                </a>
                <Link to="/" hash="contact" hashScrollIntoView={false}>
                  Contact the studio
                </Link>
              </div>
            </div>
          </div>
          {examples.length > 0 && <ProductShowcase photos={examples} />}
          <section aria-labelledby="related-heading">
            <h2 id="related-heading">Related products</h2>
            <div className="catalogue-related">
              {ordered.slice(0, 4).map((item) => (
                <Link key={item[0]} className="glass-edge" to="/products/$slug" params={{ slug: item[0] }}>
                  <ManagedImage source={photoUrl(item)} alt={`${item[1]} sample finish`} loading="lazy" />
                  <span>{item[1]}</span>
                </Link>
              ))}
            </div>
          </section>
        </article>
        <CatalogueContact />
      </div>
    </PublicLayout>
  );
}

// Photo showcase on a product page: one large photo with smaller ones beside it,
// each opening full-screen. No captions or credits are shown (see product-examples.ts).
function ProductShowcase({ photos }: { photos: readonly ProductExample[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const count = photos.length;
  const step = (by: number) => setOpen((i) => (i === null ? i : (i + by + count) % count));
  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open === null]);
  const current = open === null ? null : photos[open];
  return (
    <>
      <div className="catalogue-examples-grid" data-count={count}>
        {photos.map((photo, i) => (
          <button
            key={photo.src}
            type="button"
            className="catalogue-example"
            onClick={() => setOpen(i)}
            aria-label={`View larger: ${photo.alt}`}
          >
            <img
              src={photo.src}
              alt={photo.alt}
              width={photo.width}
              height={photo.height}
              loading="lazy"
              decoding="async"
            />
          </button>
        ))}
      </div>
      {current && (
        <div
          className="lightbox catalogue-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={current.alt}
          onClick={() => setOpen(null)}
        >
          <button
            type="button"
            className="catalogue-lightbox-button catalogue-lightbox-close"
            onClick={() => setOpen(null)}
            aria-label="Close"
            autoFocus
          >
            <X size={22} />
          </button>
          <img
            src={current.src}
            alt={current.alt}
            width={current.width}
            height={current.height}
            onClick={(e) => e.stopPropagation()}
          />
          {count > 1 && (
            <>
              <button
                type="button"
                className="catalogue-lightbox-button catalogue-lightbox-prev"
                onClick={(e) => {
                  e.stopPropagation();
                  step(-1);
                }}
                aria-label="Previous photo"
              >
                <ChevronLeft size={26} />
              </button>
              <button
                type="button"
                className="catalogue-lightbox-button catalogue-lightbox-next"
                onClick={(e) => {
                  e.stopPropagation();
                  step(1);
                }}
                aria-label="Next photo"
              >
                <ChevronRight size={26} />
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
