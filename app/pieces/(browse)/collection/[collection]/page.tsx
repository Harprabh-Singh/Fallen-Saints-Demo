import { notFound } from "next/navigation";
import { COLLECTIONS } from "@/lib/collections";
import { GarmentRail } from "../../../garment-rail";

export function generateStaticParams() {
  return COLLECTIONS.map(({ id }) => ({ collection: id }));
}

type Props = { params: Promise<{ collection: string }> };

async function getCollection(params: Props["params"]) {
  const { collection } = await params;
  return COLLECTIONS.find(c => c.id === collection) ?? notFound();
}

export async function generateMetadata({ params }: Props) {
  const { id, name } = await getCollection(params);
  return { title: { absolute: name + " | Fallen Saints" }, alternates: { canonical: "/pieces/collection/" + id } };
}

export default async function CollectionPage({ params }: Props) {
  const collection = await getCollection(params);
  return <GarmentRail collection={collection.id} />;
}
