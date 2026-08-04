"use client";

import { usePathname } from "next/navigation";
import CRTCharacter from "./CRTCharacter";
import { useFace } from "@/lib/FaceContext";

/**
 * FloatingCRT — muncul di pojok kanan bawah di semua halaman SELAIN home ("/").
 * Di home, karakter sudah ada di hero section.
 */
export default function FloatingCRT() {
  const pathname   = usePathname();
  const { customFace } = useFace();

  // Jangan tampil di home — di sana sudah ada di hero
  if (pathname === "/") return null;

  return (
    <div className="floating-crt-wrapper">
      <div className="crt-mini-float">
        <CRTCharacter mini customFace={customFace} />
      </div>
    </div>
  );
}
