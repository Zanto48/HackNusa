import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import { FaceProvider } from "@/lib/FaceContext";
import FloatingCRT from "@/components/FloatingCRT";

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
        <FaceProvider>
          <Navbar />
          {children}
          {/* Floating CRT: tampil di halaman selain home */}
          <FloatingCRT />
          <div className="toast-container" id="toastContainer" />
        </FaceProvider>
      </body>
    </html>
  );
}
