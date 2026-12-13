import type { MetadataRoute } from "next";
import { PIECES } from "@/lib/pieces";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE.url, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE.url}/pieces`, changeFrequency: "weekly", priority: 0.9 },
    ...PIECES.map(piece => ({ url: `${SITE.url}/pieces/${piece.id}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    { url: `${SITE.url}/our-story`, changeFrequency: "monthly", priority: 0.7 },
  ];
}
