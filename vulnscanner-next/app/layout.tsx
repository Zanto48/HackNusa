import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";

export const metadata: Metadata = {
  title: "VulnScanner AI — Web Security Intelligence Platform",
  description:
    "Platform AI keamanan web untuk mendeteksi vulnerability, bug, dan celah keamanan secara otomatis dengan sistem multi-agent.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body className="bg-grid">
        <Navbar />
        {children}
        <div className="toast-container" id="toastContainer" />
      </body>
    </html>
  );
}
