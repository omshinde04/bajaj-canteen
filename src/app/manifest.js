export default function manifest() {
  return {
    name: "Savora Canteen — Bajaj Auto Plant II",
    short_name: "Savora Canteen",
    description:
      "Savora Canteen at Bajaj Auto Plant II — Daily Checksheets, Meal Counters, Kettle Tea Logistics, Overtime & Automated Reports",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#0A2540",
    theme_color: "#0A2540",
    icons: [
      {
        src: "/icons/savora-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any maskable",
      },
      {
        src: "/icons/savora-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any maskable",
      },
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
