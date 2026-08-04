"use client";

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";

const STORAGE_KEY = "crt_custom_face";

interface FaceContextValue {
  customFace: string;
  setCustomFace: (v: string) => void;
}

const FaceContext = createContext<FaceContextValue>({
  customFace: "",
  setCustomFace: () => {},
});

export function FaceProvider({ children }: { children: ReactNode }) {
  const [customFace, setFace] = useState("");

  /* Baca dari localStorage saat mount */
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) ?? "";
      setFace(saved);
    } catch {}
  }, []);

  /* Simpan ke localStorage setiap kali berubah */
  const setCustomFace = useCallback((v: string) => {
    setFace(v);
    try { localStorage.setItem(STORAGE_KEY, v); } catch {}
  }, []);

  return (
    <FaceContext.Provider value={{ customFace, setCustomFace }}>
      {children}
    </FaceContext.Provider>
  );
}

export function useFace() {
  return useContext(FaceContext);
}
