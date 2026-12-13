import type { Metadata } from "next";
import { Suspense } from "react";
import "./studio.css";
import { notFound } from "next/navigation";
import { WORLDS } from "@/lib/collections";
import { FittingRoom } from "./fitting-room";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return WORLDS.map(({ piece }) => ({ slug: piece.id }));
}

async function pieceIndex({ params }: Props) {
  const { slug } = await params;
  const index = WORLDS.findIndex(({ piece }) => piece.id === slug);
  if (index < 0) notFound();
  return index;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { piece } = WORLDS[await pieceIndex(props)];
  return {
    title: { absolute: piece.name + " | Fallen Saints" },
    alternates: { canonical: "/pieces/" + piece.id },
    robots: { index: false, follow: false },
  };
}

async function Piece(props: Props) {
  const index = await pieceIndex(props);
  return <FittingRoom key={index} index={index} />;
}

export default function Preview(props: Props) {
  return <Suspense fallback={<div className="fit-root fit-wait" role="status">Getting dressed…</div>}>
    <Piece {...props} />
  </Suspense>;
}
