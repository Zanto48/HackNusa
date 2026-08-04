"use client";

import { useEffect, useRef, useState, useCallback } from "react";

/* ================================================================
   CRT Monitor Character — Cursor-Following + Emotion System
   ================================================================ */
interface CRTCharacterProps {
  mini?: boolean;
  label?: string;
  customFace?: string;      // user-defined face text / emoji
}

type Mood = "happy" | "angry" | "recovering";

export default function CRTCharacter({ mini = false, label, customFace = "" }: CRTCharacterProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const [rotateX, setRotateX]         = useState(0);
  const [rotateY, setRotateY]         = useState(0);
  const [glitch, setGlitch]           = useState(false);
  const [scanlinePos, setScanlinePos] = useState(0);
  const [isHovered, setIsHovered]     = useState(false);
  const [mood, setMood]               = useState<Mood>("happy");
  const moodTimerRef                  = useRef<ReturnType<typeof setTimeout> | null>(null);

  const targetRotRef  = useRef({ x: 0, y: 0 });
  const currentRotRef = useRef({ x: 0, y: 0 });
  const animFrameRef  = useRef<number>(0);

  /* ---- Default faces (upright, not sideways ASCII) ---- */
  const defaultFaces: Record<Mood, { emoji: string; color: string }> = {
    happy:      { emoji: "😊",  color: "#4ade80" },
    angry:      { emoji: "😡",  color: "#f87171" },
    recovering: { emoji: "😵",  color: "#facc15" },
  };

  // If user set a custom face, use it (keep mood color still)
  const currentFace = customFace.trim()
    ? { emoji: customFace.trim(), color: defaultFaces[mood].color }
    : defaultFaces[mood];

  /* ---- Click → angry for 3s ---- */
  const handleClick = useCallback(() => {
    if (moodTimerRef.current) clearTimeout(moodTimerRef.current);

    setMood("angry");
    setGlitch(true);
    setTimeout(() => setGlitch(false), 250);

    moodTimerRef.current = setTimeout(() => {
      setMood("recovering");
      setTimeout(() => setMood("happy"), 700);
    }, 3000);
  }, []);

  useEffect(() => () => {
    if (moodTimerRef.current) clearTimeout(moodTimerRef.current);
  }, []);

  /* ---- Cursor Tracking ---- */
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width  / 2);
      const dy = e.clientY - (r.top  + r.height / 2);
      const mY = mini ? 12 : 20;
      const mX = mini ? 8  : 14;
      targetRotRef.current = {
        x: -(dy / (window.innerHeight / 2)) * mX,
        y:  (dx / (window.innerWidth  / 2)) * mY,
      };
    };
    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, [mini]);

  /* ---- Smooth Lerp ---- */
  useEffect(() => {
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const tick = () => {
      currentRotRef.current.x = lerp(currentRotRef.current.x, targetRotRef.current.x, 0.07);
      currentRotRef.current.y = lerp(currentRotRef.current.y, targetRotRef.current.y, 0.07);
      setRotateX(currentRotRef.current.x);
      setRotateY(currentRotRef.current.y);
      animFrameRef.current = requestAnimationFrame(tick);
    };
    animFrameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animFrameRef.current);
  }, []);

  /* ---- Scanline ---- */
  useEffect(() => {
    const t = setInterval(() => setScanlinePos(p => (p + 2) % 100), 30);
    return () => clearInterval(t);
  }, []);

  /* ---- Occasional glitch (happy only) ---- */
  useEffect(() => {
    const t = setInterval(() => {
      if (mood === "happy" && Math.random() < 0.1) {
        setGlitch(true);
        setTimeout(() => setGlitch(false), 130);
      }
    }, 3000);
    return () => clearInterval(t);
  }, [mood]);

  /* ====================================================================
     MINI VERSION
  ==================================================================== */
  if (mini) {
    return (
      <div
        ref={containerRef}
        className="crt-mini-wrapper"
        onClick={handleClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        style={{ cursor: "pointer" }}
      >
        {/* Head */}
        <div
          className={`crt-mini-head${glitch ? " crt-mini-glitch" : ""}${isHovered ? " crt-mini-hovered" : ""}`}
          style={{ transform: `rotateX(${rotateX}deg) rotateY(${rotateY}deg)` }}
        >
          <div className="crt-mini-frame">
            <div className="crt-mini-bezel">
              <div className={`crt-mini-screen${glitch ? " glitch-active" : ""}`}>
                <div className="crt-mini-content">
                  <div
                    className="crt-mini-face-emoji"
                    style={{ filter: `drop-shadow(0 0 4px ${currentFace.color})` }}
                  >
                    {currentFace.emoji}
                  </div>
                </div>
                <div className="crt-mini-scanline" style={{ top: `${scanlinePos}%` }} />
                <div className="crt-mini-scanlines" />
                <div className="crt-mini-glare" />
              </div>
            </div>
            <div className="crt-mini-bottom">
              <div className="crt-mini-led" style={{ background: currentFace.color, boxShadow: `0 0 4px ${currentFace.color}` }} />
              <div className="crt-mini-vents"><span /><span /></div>
            </div>
          </div>
        </div>

        {/* Neck */}
        <div className="crt-mini-neck" />

        {/* Body */}
        <div className="crt-mini-body">
          <div className="crt-mini-torso">
            <div className="crt-mini-arm crt-mini-arm-left" />
            <div className="crt-mini-arm crt-mini-arm-right" />
          </div>
          <div className="crt-mini-legs">
            <div className="crt-mini-leg" />
            <div className="crt-mini-leg" />
          </div>
        </div>

        {label && <div className="crt-mini-label">{label}</div>}
        <div className="crt-mini-shadow" />
      </div>
    );
  }

  /* ====================================================================
     FULL VERSION
  ==================================================================== */
  return (
    <div
      ref={containerRef}
      className="crt-character-wrapper"
      onClick={handleClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{ cursor: "pointer" }}
    >
      {/* ① HEAD — top */}
      <div
        className={`crt-head${glitch ? " crt-glitch" : ""}${isHovered ? " crt-hovered" : ""}`}
        style={{ transform: `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`, transition: "transform 0.05s linear" }}
      >
        <div className="crt-monitor-frame">
          <div className="crt-bezel">
            <div className={`crt-screen${glitch ? " glitch-active" : ""}`}>
              {/* ── FACE ── upright emoji / custom text, centered */}
              <div className="crt-screen-content">
                <div
                  className={`crt-face-emoji${mood === "angry" ? " crt-face-angry-anim" : mood === "recovering" ? " crt-face-recover-anim" : ""}`}
                  style={{ filter: `drop-shadow(0 0 8px ${currentFace.color})` }}
                >
                  {currentFace.emoji}
                </div>
              </div>

              <div className="crt-scanline-sweep" style={{ top: `${scanlinePos}%` }} />
              <div className="crt-scanlines" />
              <div className="crt-glare" />
              <div className="crt-cursor" style={{ background: currentFace.color, boxShadow: `0 0 6px ${currentFace.color}` }} />
            </div>
          </div>

          <div className="crt-monitor-details">
            <div className="crt-power-led" style={{ background: currentFace.color, boxShadow: `0 0 6px ${currentFace.color}` }} />
            <div className="crt-vents"><span /><span /><span /></div>
          </div>
        </div>
        <div className="crt-monitor-shadow" />
      </div>

      {/* ② NECK */}
      <div className="crt-neck" />

      {/* ③ BODY — torso + tangan (sebagai sibling, bukan child torso) */}
      <div className="crt-body">
        {/* Tangan kiri — di luar torso agar tidak terpotong */}
        <div
          className="crt-arm crt-arm-left"
          style={mood === "angry" ? { animation: "crt-arm-angry-left 0.35s ease-in-out infinite" } : {}}
        />
        {/* Tangan kanan */}
        <div
          className="crt-arm crt-arm-right"
          style={mood === "angry" ? { animation: "crt-arm-angry-right 0.35s ease-in-out infinite" } : {}}
        />

        {/* Torso — hanya badan, tidak berisi tangan */}
        <div className="crt-torso">
          <div className="crt-torso-inner" />
          <div className="crt-body-glow" />
        </div>

        <div className="crt-legs">
          <div className="crt-leg crt-leg-left" />
          <div className="crt-leg crt-leg-right" />
        </div>
      </div>

      {/* Particles — red when angry */}
      <div className="crt-particles">
        {[...Array(6)].map((_, i) => (
          <div
            key={i}
            className="crt-particle"
            style={{
              "--delay": `${i * 0.8}s`,
              "--angle": `${i * 60}deg`,
              ...(mood === "angry" && {
                background: "rgba(248,113,113,0.6)",
                boxShadow:  "0 0 8px rgba(248,113,113,0.8)",
              }),
            } as React.CSSProperties}
          />
        ))}
      </div>

      <div className="crt-ground-shadow" />

      {/* Hover hint */}
      {isHovered && mood === "happy" && (
        <div className="crt-click-hint">klik untuk reaksi!</div>
      )}
    </div>
  );
}
