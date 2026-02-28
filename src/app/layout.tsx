import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "qcal — Group Scheduling Made Simple",
  description:
    "Create branded booking pages, share your availability, and let clients book meetings with your team.",
  openGraph: {
    title: "qcal — Group Scheduling Made Simple",
    description:
      "Create branded booking pages, share your availability, and let clients book meetings with your team.",
    siteName: "qcal",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "qcal — Group Scheduling Made Simple",
    description:
      "Create branded booking pages, share your availability, and let clients book meetings with your team.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
        suppressHydrationWarning
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-zinc-900 focus:px-4 focus:py-2 focus:text-white focus:outline-none"
        >
          Skip to content
        </a>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
