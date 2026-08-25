import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MOUAU Result Slip System",
  description: "Michael Okpara University of Agriculture, Umudike - Result Slip Generator",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}

