"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [activeSection, setActiveSection] = useState<"home" | "cara-kerja">("home");
  const [menuOpen, setMenuOpen] = useState(false);

  // Close mobile menu on route change
  useEffect(() => { setMenuOpen(false); }, [pathname]);

  // Prevent body scroll when mobile menu open
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [menuOpen]);

  // Intersection Observer for active section
  useEffect(() => {
    if (pathname !== "/") return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.target.id === "cara-kerja") {
            if (entry.isIntersecting) setActiveSection("cara-kerja");
            else if (entry.boundingClientRect.top > 0) setActiveSection("home");
          }
        });
      },
      { threshold: 0.15, rootMargin: "-64px 0px 0px 0px" }
    );
    const el = document.getElementById("cara-kerja");
    if (el) observer.observe(el);
    return () => observer.disconnect();
  }, [pathname]);

  const handleCaraKerja = (e: React.MouseEvent) => {
    e.preventDefault();
    setMenuOpen(false);
    setActiveSection("cara-kerja");
    if (pathname === "/") {
      document.getElementById("cara-kerja")?.scrollIntoView({ behavior: "smooth" });
    } else {
      router.push("/#cara-kerja");
    }
  };

  const handleHome = (e?: React.MouseEvent) => {
    setMenuOpen(false);
    setActiveSection("home");
    if (pathname === "/") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      e?.preventDefault();
    }
  };

  const isHome      = pathname === "/" && activeSection === "home";
  const isCaraKerja = pathname === "/" && activeSection === "cara-kerja";
  const isRiwayat   = pathname === "/history";

  return (
    <>
      <nav className="navbar">
        {/* Logo */}
        <Link href="/" className="navbar-brand" onClick={handleHome}>
          <span className="brand-icon">VS</span>
          Vuln<span className="brand-accent">Scanner</span> AI
        </Link>

        {/* Desktop Center Nav */}
        <ul className="navbar-center">
          <li><Link href="/" className={isHome ? "active" : ""} onClick={handleHome}>Home</Link></li>
          <li><a href="/#cara-kerja" className={isCaraKerja ? "active" : ""} onClick={handleCaraKerja}>Cara Kerja</a></li>
          <li><Link href="/history" className={isRiwayat ? "active" : ""}>Riwayat</Link></li>
        </ul>

        {/* Hamburger (mobile only) */}
        <button
          className={`hamburger${menuOpen ? " open" : ""}`}
          onClick={() => setMenuOpen(o => !o)}
          aria-label="Toggle menu"
        >
          <span /><span /><span />
        </button>

        <div className="navbar-right" />
      </nav>

      {/* Mobile Menu Overlay */}
      {menuOpen && (
        <div className="mobile-menu-overlay" onClick={() => setMenuOpen(false)}>
          <div className="mobile-menu" onClick={e => e.stopPropagation()}>
            <Link href="/" className={`mobile-nav-link${isHome ? " active" : ""}`} onClick={handleHome}>
              Home
            </Link>
            <a href="/#cara-kerja" className={`mobile-nav-link${isCaraKerja ? " active" : ""}`} onClick={handleCaraKerja}>
              Cara Kerja
            </a>
            <Link href="/history" className={`mobile-nav-link${isRiwayat ? " active" : ""}`} onClick={() => setMenuOpen(false)}>
              Riwayat
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
