export default function manifest() {
  return {
    name: "Bajaj Canteen Operations OS 2.0",
    short_name: "Bajaj Ops",
    description:
      "Bajaj Auto Akurdi Industrial Complex — Daily Checksheets, Meal Counters, Kettle Tea Logistics, Overtime & Automated Reports",
    start_url: "/mobile-preview",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F8FAFC",
    theme_color: "#1E1B4B",
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any maskable",
      },
    ],
  };
}
