import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ratio Coffee Academy",
    short_name: "Ratio Academy",
    description: "منصة التدريب والجاهزية — Ratio training and readiness platform",
    start_url: "/ar",
    display: "standalone",
    background_color: "#07014F",
    theme_color: "#07014F",
    lang: "ar",
    dir: "rtl",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
