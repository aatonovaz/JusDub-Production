import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Sparkles, Gift } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Suspense, lazy } from "react";

const HeroOrb = lazy(() => import("@/components/HeroOrb"));

const Signup = () => {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const handleGoogleSignup = async () => {
    setError("");
    setLoading(true);
    try {
      await loginWithGoogle();
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.message || "Registration failed");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 relative overflow-hidden">


      {/* Main circular container - REVERSED layout from login */}
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.8, type: "spring" }}
        className="relative w-full max-w-5xl aspect-auto min-h-[650px] md:aspect-[16/10] rounded-[2rem] md:rounded-[3rem] overflow-hidden glass-strong glow-primary"
      >
        <div className="absolute inset-0 flex flex-col-reverse md:flex-row">
          {/* Left side - Form (swapped from login) */}
          <motion.div
            initial={{ x: -100, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.8 }}
            className="relative w-full md:w-1/2 flex items-center justify-center p-6 md:p-12"
          >
            {/* Cross diagonal accent line */}
            <div className="hidden md:block absolute top-0 right-0 w-[2px] h-full bg-gradient-to-b from-transparent via-accent/40 to-transparent"
              style={{ transform: "rotate(-10deg)", transformOrigin: "top right" }}
            />

            <div className="w-full max-w-sm">
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.5 }}
              >
                <h1 className="font-display text-3xl md:text-4xl font-bold mb-2">Create Account</h1>
                <p className="text-muted-foreground mb-6">Join the future of AI dubbing</p>
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.7 }}
                  className="flex items-center gap-2 glass rounded-xl px-4 py-2.5 mb-6 text-xs"
                >
                  <Gift className="w-4 h-4 text-accent" />
                  <span className="text-accent font-medium">Get 2 free dubbing minutes when you join!</span>
                </motion.div>
              </motion.div>

              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="mb-4 p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-sm"
                  >
                    {error}
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="space-y-4">
                <motion.button
                  onClick={handleGoogleSignup}
                  disabled={loading}
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  whileHover={{ scale: 1.02, y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  className="w-full py-3.5 rounded-xl btn-gradient text-white font-semibold flex items-center justify-center gap-2 relative overflow-hidden group disabled:opacity-50"
                >
                  <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
                  {loading ? (
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                      className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full"
                    />
                  ) : (
                    <>
                      <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
                        <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                        <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                      </svg>
                      <span>Sign up with Google</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </motion.button>
              </div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.1 }}
                className="mt-6 text-center"
              >
                <div className="text-muted-foreground text-sm mb-4">
                  By joining, you agree to our Terms of Service and Privacy Policy.
                </div>
                <p className="text-muted-foreground text-sm">
                  Already have an account?{" "}
                  <Link to="/login" className="text-primary hover:text-primary/80 font-medium transition-colors">
                    Sign in
                  </Link>
                </p>
                <Link to="/" className="inline-block mt-4 text-xs text-muted-foreground hover:text-foreground transition-colors">
                  ← Back to Home
                </Link>
              </motion.div>
            </div>
          </motion.div>

          {/* Right side - Branding / 3D (swapped from login) */}
          <motion.div
            initial={{ x: 100, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.8 }}
            className="relative w-full md:w-1/2 h-[250px] md:h-full flex flex-col items-center justify-center overflow-hidden"
          >
            {/* Diagonal overlay - reversed */}
            <div
              className="absolute inset-0 bg-gradient-to-bl from-accent/20 via-primary/10 to-transparent z-10"
              style={{ clipPath: "polygon(15% 0, 100% 0, 100% 100%, 0 100%)" }}
            />

            {/* 3D Orb */}
            <div className="relative z-20 w-full h-[200px] md:h-[300px]">
              <Suspense fallback={<div className="w-full h-full flex items-center justify-center"><Sparkles className="w-8 h-8 text-accent animate-pulse" /></div>}>
                <HeroOrb />
              </Suspense>
            </div>

            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.6 }}
              className="relative z-20 text-center px-6"
            >
              <h2 className="font-display text-2xl md:text-3xl font-bold text-gradient-hero mb-2">Join JusDub</h2>
              <p className="text-muted-foreground text-sm">AI-powered dubbing for everyone</p>
            </motion.div>

            {/* Animated gradient ring */}
            <motion.div
              className="absolute w-[300px] h-[300px] md:w-[400px] md:h-[400px] rounded-full border border-accent/20"
              animate={{ rotate: -360 }}
              transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
              style={{ top: "50%", left: "50%", transform: "translate(-50%, -50%)" }}
            />
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
};

export default Signup;
