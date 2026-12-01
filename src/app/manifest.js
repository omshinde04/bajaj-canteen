export default function manifest() {
  return {
    name: "Bajaj Canteen Operations OS 2.0",
    short_name: "Bajaj Ops",
    description:
      "Bajaj Auto Akurdi Industrial Complex — Daily Checksheets, Meal Counters, Kettle Tea Logistics, Overtime & Automated Reports",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#F4F5F7",
    theme_color: "#0A2540",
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
