import localFont from "next/font/local";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-admin-sans",
  display: "swap",
});

const outfit = localFont({
  src: "./fonts/Outfit-Variable.woff2",
  variable: "--font-outfit",
  display: "swap",
});

const fredoka = localFont({
  src: "./fonts/Fredoka-Variable.woff2",
  variable: "--font-fredoka",
  display: "swap",
});

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata = {
  title: "Mie Elon Musk Cikarang - Sensasi Pedas No. 1 di Cikarang",
  description:
    "Website resmi Mie Elon Musk Cikarang (Jababeka & Lippo Cikarang). Cek daftar menu mie pedas level 0-8, snack krispi lumer, minuman segar khas Mie Elon Musk, dan info outlet resmi.",
  keywords: [
    "Mie Elon Musk Cikarang",
    "Mie Elon Musk Jababeka",
    "Mie Elon Musk Lippo Cikarang",
    "Menu Mie Elon Musk",
    "Mie Elon Musk Level Pedas",
    "Fusion Cheese Bites Cikarang",
  ],
  authors: [{ name: "Mie Elon Musk Cikarang Team" }],
};

import { SmoothScrollProvider } from "@/components/providers/smooth-scroll-provider";
import AuthProvider from "@/components/providers/auth-provider";
import { CustomerAuthProvider } from "@/components/providers/customer-auth-provider";

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={`${outfit.variable} ${fredoka.variable} ${inter.variable}`}>
      <body className="font-sans antialiased text-elon-black selection:bg-elon-black selection:text-elon-yellow">
        <AuthProvider>
          <CustomerAuthProvider>
            <SmoothScrollProvider>
              {children}
            </SmoothScrollProvider>
          </CustomerAuthProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
