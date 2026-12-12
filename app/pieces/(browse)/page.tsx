import type { Metadata } from "next";
import { Catalogue } from "../../pieces-4/catalogue";

export const metadata: Metadata = {
  title: { absolute: "The Pieces | Fallen Saints" },
  description: "Browse the Fallen Saints garment rail. Explore the collections, inspect the artwork, and see each piece on the model.",
  alternates: { canonical: "/pieces" },
  openGraph: {
    title: "The Pieces | Fallen Saints",
    description: "Browse the garment rail and see every piece on the model.",
    url: "/pieces",
    images: [{ url: "/catalogue/bad-influence.avif", width: 1024, height: 1024, alt: "Bad Influence oversized tee by Fallen Saints" }],
  },
};

export default function PiecesPage() {
  return <Catalogue />;
}
