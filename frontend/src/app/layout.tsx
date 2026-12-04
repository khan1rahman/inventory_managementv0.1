import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/core/state/toast-context";
import { DrawerProvider } from "@/core/state/drawer-context";
import { AuthProvider } from "@/modules/auth/auth-context";
import { AppShell } from "@/components/layout/AppShell";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ElectroStock OS — Electronics Inventory Manager",
  description:
    "Modular Electronics Inventory Management System with Graphite & Mint layered glass UI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#0D1117] text-[#F9FAFB] font-sans">
        <ToastProvider>
          <DrawerProvider>
            <AuthProvider>
              <AppShell>{children}</AppShell>
            </AuthProvider>
          </DrawerProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
