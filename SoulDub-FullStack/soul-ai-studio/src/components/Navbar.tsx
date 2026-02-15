import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, ArrowRight, LogOut } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { ModeToggle } from "@/components/ModeToggle";

// Navigation links (Studio removed - handled by CTA button)
const baseLinks = [
  { label: "Demo", href: "/demo" },
  { label: "Pricing", href: "/pricing" },
  { label: "Docs", href: "/docs" },
  { label: "Our Team", href: "/team" },
];

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // Build nav links based on auth state
  const navLinks = user
    ? [...baseLinks, { label: "Dashboard", href: "/dashboard" }]
    : [...baseLinks, { label: "Login", href: "/login" }];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close dropdown on route change
  useEffect(() => {
    setDropdownOpen(false);
  }, [location.pathname]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/");
    setDropdownOpen(false);
  };

  return (
    <>
      <ScrollProgress />

      <motion.header
        initial={{ y: -80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: [0.4, 0, 0.2, 1] }}
        className="fixed top-0 left-0 right-0 z-50 w-full"
      >
        <nav
          className={`
            relative transition-all duration-500 px-4 sm:px-6 py-3 border-b border-white/5
            ${scrolled
              ? "glass-strong backdrop-blur-2xl bg-[hsl(var(--glass-bg)/0.9)] shadow-lg"
              : "glass bg-background/50 backdrop-blur-sm"
            }
          `}
        >
          <div className="max-w-7xl mx-auto flex items-center justify-between" ref={dropdownRef}>
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2 group shrink-0">
              <motion.img
                src="/logo.png"
                alt="Syncliq"
                className="w-8 h-8 rounded-lg object-contain"
                whileHover={{ rotate: 10, scale: 1.1 }}
                transition={{ type: "spring", stiffness: 300 }}
              />
              <span className="font-display text-lg font-bold text-gradient-hero tracking-tight">
                Syncliq
              </span>
            </Link>

            <div className="flex items-center gap-4">
              {/* Desktop Links */}
              <div className="hidden md:flex items-center gap-6 mr-4">
                {navLinks.map((link) => (
                  <Link
                    key={link.label}
                    to={link.href}
                    className={`text-sm font-medium transition-colors ${location.pathname === link.href
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground"
                      }`}
                  >
                    {link.label}
                  </Link>
                ))}
                {user && (
                  <button
                    onClick={handleLogout}
                    className="text-sm font-medium text-red-400 hover:text-red-300 transition-colors flex items-center gap-1"
                  >
                    <LogOut className="w-3 h-3" />
                    Sign Out
                  </button>
                )}
                <ModeToggle />
              </div>

              {/* Mobile Menu Trigger & Dropdown (Keep existing dropdown logic for mobile if needed, or simplify) */}
              {/* We can keep the dropdown for mobile only, or just use the button as before but styled differently */}

              <div className="md:hidden relative flex items-center gap-2">
                <ModeToggle />
                <button
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors border border-white/10"
                >
                  <span className="text-xs sm:text-sm">Menu</span>
                  <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${dropdownOpen ? "rotate-180" : ""}`} />
                </button>

                {/* Dropdown menu */}
                <AnimatePresence>
                  {dropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      transition={{ duration: 0.15 }}
                      className="absolute top-full right-0 mt-2 w-48 glass-strong rounded-xl py-2 shadow-xl border border-white/10"
                    >
                      {navLinks.map((link) => (
                        <Link
                          key={link.label}
                          to={link.href}
                          onClick={() => setDropdownOpen(false)}
                          className={`block px-4 py-2.5 text-sm font-medium transition-colors ${location.pathname === link.href
                            ? "text-primary bg-primary/10"
                            : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                            }`}
                        >
                          {link.label}
                        </Link>
                      ))}
                      <div className="my-2 border-t border-white/10" />
                      {user ? (
                        <button
                          onClick={handleLogout}
                          className="w-full text-left px-4 py-2.5 text-sm font-medium text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors flex items-center gap-2"
                        >
                          <LogOut className="w-4 h-4" />
                          Sign Out
                        </button>
                      ) : (
                        <Link
                          to="/login"
                          onClick={() => setDropdownOpen(false)}
                          className="block px-4 py-2.5 text-sm font-medium text-primary hover:bg-primary/10 transition-colors"
                        >
                          Get Started
                        </Link>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* CTA Button */}
              <Link
                to={user ? "/studio" : "/login"}
                className="hidden md:inline-flex items-center gap-1 btn-gradient text-primary-foreground px-4 py-2 rounded-lg text-sm font-semibold relative overflow-hidden group shadow-lg shadow-primary/20"
              >
                <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
                <span className="relative z-10">{user ? "Open Studio" : "Get Started"}</span>
                <ArrowRight className="w-3 h-3 relative z-10 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          </div>
        </nav>
      </motion.header>
    </>
  );
};

const ScrollProgress = () => {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      setWidth(total > 0 ? (window.scrollY / total) * 100 : 0);
    };
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return <div className="scroll-progress" style={{ width: `${width}%` }} />;
};

export default Navbar;
