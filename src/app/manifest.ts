import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "OpenShelf",
    short_name: "OpenShelf",
    description: "A free digital library, open to everyone.",
    start_url: "/",
    display: "standalone",
    background_color: "#f8f7f2",
    theme_color: "#315848",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
