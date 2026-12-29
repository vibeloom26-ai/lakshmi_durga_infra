import { createFileRoute } from "@tanstack/react-router";
import { ProductsPage } from "@/components/site/products";
import { pageHead } from "@/lib/platform/metadata";

export const Route = createFileRoute("/products/")({
  head: () => pageHead(
      "Products & Materials",
      "Explore wallpapers, flooring, blinds, ceilings, doors, modular kitchens and greenery from Lakshmi Durga Infrastructure.",
      { path: "/products" },
    ),
  component: ProductsPage,
});
