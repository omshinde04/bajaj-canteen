import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { PwaPlatformProvider } from "@/components/PwaPlatformProvider";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["300", "400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500"],
});

export const metadata = {
  title: "Bajaj Canteen Operations OS 2.0",
  description: "Enterprise Operational Management & Administration Portal",
  manifest: "/manifest.webmanifest",
  applicationName: "Bajaj Ops",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Bajaj Ops",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: "/icons/icon.svg",
    apple: "/icons/icon.svg",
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
      <body className="min-h-full flex flex-col bg-[#F4F5F7] text-slate-900 antialiased font-sans">
        <PwaPlatformProvider>{children}</PwaPlatformProvider>
      </body>
    </html>
  );
}
