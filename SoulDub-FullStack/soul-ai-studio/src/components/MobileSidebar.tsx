import { motion } from "framer-motion";
import { X, ArrowRight, LogOut } from "lucide-react";
import { Link } from "react-router-dom";

interface Props {
  onClose: () => void;
  links: { label: string; href: string }[];
  user?: { name: string; email: string } | null;
  onLogout?: () => void;
}

const MobileSidebar = ({ onClose, links, user, onLogout }: Props) => {
  return (
    <motion.div
      className="fixed inset-0 z-[60]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* Backdrop */}
      <motion.div
        className="absolute inset-0 bg-background/80 backdrop-blur-sm"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      />

      {/* Panel */}
      <motion.div
        className="absolute right-0 top-0 bottom-0 w-[80%] max-w-sm glass-strong flex flex-col"
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", damping: 30, stiffness: 300 }}
        style={{
          borderLeft: "1px solid hsl(263 70% 55% / 0.3)",
          boxShadow: "-10px 0 60px hsl(263 70% 55% / 0.15)",
        }}
      >
        {/* Animated gradient border left edge */}
        <div className="absolute left-0 top-0 bottom-0 w-[2px] bg-gradient-to-b from-primary via-accent to-primary opacity-60" />

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5">
          <div className="flex items-center gap-2">
            <img src="/logo.png" alt="Syncliq" className="w-8 h-8 rounded-lg object-contain" />
            <span className="font-display text-xl font-bold text-gradient-hero">Syncliq</span>
          </div>
          <motion.button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors"
            whileHover={{ rotate: 90 }}
            transition={{ duration: 0.3 }}
          >
            <X className="w-5 h-5" />
          </motion.button>
        </div>

        {/* User badge (if logged in) */}
        {user && (
          <div className="mx-6 mb-4 p-3 rounded-xl glass flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white text-sm font-bold">
              {user.name?.charAt(0).toUpperCase() || "U"}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">{user.name}</p>
              <p className="text-xs text-muted-foreground truncate">{user.email}</p>
            </div>
          </div>
        )}

        {/* Links */}
        <div className="flex-1 flex flex-col gap-1 px-6 pt-2 overflow-y-auto">
          {links.map((link, i) => (
            <motion.div
              key={link.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.06, ease: [0.4, 0, 0.2, 1] }}
            >
              <Link
                to={link.href}
                onClick={onClose}
                className="block text-base font-medium text-muted-foreground hover:text-foreground py-3 border-b border-border/30 transition-colors"
              >
                {link.label}
              </Link>
            </motion.div>
          ))}
        </div>

        {/* Bottom */}
        <div className="px-6 pb-8 flex flex-col gap-3">
          {user ? (
            <>
              <Link
                to="/studio"
                onClick={onClose}
                className="btn-gradient text-primary-foreground px-6 py-3 rounded-full text-sm font-semibold text-center flex items-center justify-center gap-2"
              >
                Go to Studio
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                onClick={() => { onLogout?.(); onClose(); }}
                className="flex items-center justify-center gap-2 px-6 py-3 rounded-full text-sm font-semibold text-red-400 border border-red-400/30 hover:bg-red-400/10 transition-colors"
              >
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                onClick={onClose}
                className="text-center px-6 py-3 rounded-full text-sm font-semibold text-foreground border border-border/50 hover:bg-white/5 transition-colors"
              >
                Log in
              </Link>
              <Link
                to="/login"
                onClick={onClose}
                className="btn-gradient text-primary-foreground px-6 py-3 rounded-full text-sm font-semibold text-center flex items-center justify-center gap-2"
              >
                Get Started
                <ArrowRight className="w-4 h-4" />
              </Link>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default MobileSidebar;
