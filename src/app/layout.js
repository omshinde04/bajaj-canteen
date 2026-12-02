import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { PwaPlatformProvider } from "@/components/PwaPlatformProvider";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-app-sans",
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-app-mono",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata = {
  title: "Savora Canteen — Bajaj Auto Plant II",
  description: "Savora Canteen Operations & Food Safety Governance Portal",
  manifest: "/manifest.webmanifest",
  applicationName: "Savora Canteen",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Savora Canteen",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/savora-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#0A2540",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable} h-full`}
    >
      <body className="min-h-full flex flex-col bg-canvas text-slate-900 antialiased font-sans">
        <PwaPlatformProvider>{children}</PwaPlatformProvider>
      </body>
    </html>
  );
}
