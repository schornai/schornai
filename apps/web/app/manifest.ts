import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    description: "schorn.ai App",
    display: "standalone",
    icons: [{ sizes: "512x512", src: "/brand/squared.png", type: "image/png" }],
    name: "schorn.ai App",
    short_name: "schorn.ai App",
    start_url: "/",
  };
}
