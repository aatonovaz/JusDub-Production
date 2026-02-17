import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Sparkles } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Suspense, lazy } from "react";

const HeroOrb = lazy(() => import("@/components/HeroOrb"));

const Login = () => {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { loginWithGoogle, user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  // Redirect if already logged in
  useEffect(() => {
    if (user && !authLoading) {
      console.log("Login: User already authenticated, redirecting to dashboard");
      navigate("/dashboard");
    }
  }, [user, authLoading, navigate]);

  const handleGoogleLogin = async () => {
    setError("");
    setLoading(true);
    try {
      await loginWithGoogle();
      navigate("/dashboard");
    } catch (err: any) {
      setError(err.message || "Login failed");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 relative overflow-hidden">
      {/* Main circular container */}
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.8, type: "spring" }}
        className="relative w-full max-w-5xl aspect-auto min-h-[600px] md:aspect-[16/10] rounded-[2rem] md:rounded-[3rem] overflow-hidden glass-strong glow-primary"
      >
        {/* Diagonal clip */}
        <div className="absolute inset-0 flex flex-col md:flex-row">
          {/* Left side - Branding / 3D */}
          <motion.div
            initial={{ x: -100, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.8 }}
            className="relative w-full md:w-1/2 h-auto min-h-[220px] md:h-full flex flex-col items-center justify-center overflow-hidden py-4 md:py-0"
          >
            {/* Diagonal overlay */}
            <div
              className="absolute inset-0 bg-gradient-to-br from-primary/20 via-accent/10 to-transparent z-10"
              style={{ clipPath: "polygon(0 0, 100% 0, 85% 100%, 0 100%)" }}
            />

            {/* India Map Animation */}
            <div className="relative z-20 w-full h-[160px] md:h-[350px] px-4 flex items-center justify-center">
              <img
                src="/supawork-f1710cc8fcbb4357a7325285ac5007fb.gif"
                alt="Digital Earth India Map Animation"
                className="w-full h-full object-contain rounded-2xl filter hover:scale-105 transition-transform duration-700"
              />
            </div>

            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.6 }}
              className="relative z-20 text-center px-6 py-2"
            >
              <h2 className="font-display text-xl md:text-3xl font-bold text-gradient-hero mb-1">Welcome Back</h2>
              <p className="text-muted-foreground text-xs md:text-sm">Continue your dubbing journey</p>
            </motion.div>

            {/* Animated gradient ring */}
            <motion.div
              className="absolute w-[300px] h-[300px] md:w-[400px] md:h-[400px] rounded-full border border-primary/20"
              animate={{ rotate: 360 }}
              transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
              style={{ top: "50%", left: "50%", transform: "translate(-50%, -50%)" }}
            />
          </motion.div>

          {/* Right side - Form */}
          <motion.div
            initial={{ x: 100, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.8 }}
            className="relative w-full md:w-1/2 flex items-center justify-center p-6 md:p-12"
          >
            {/* Cross diagonal accent line */}
            <div className="hidden md:block absolute top-0 left-0 w-[2px] h-full bg-gradient-to-b from-transparent via-primary/40 to-transparent"
              style={{ transform: "rotate(10deg)", transformOrigin: "top left" }}
            />

            <div className="w-full max-w-sm">
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.5 }}
              >
                <h1 className="font-display text-3xl md:text-4xl font-bold mb-2">Sign In</h1>
                <p className="text-muted-foreground mb-8">Access the studio with Google</p>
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

              <div className="space-y-5">
                <motion.button
                  onClick={handleGoogleLogin}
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
                      <span>Sign in with Google</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </motion.button>
              </div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1 }}
                className="mt-8 text-center"
              >
                <div className="text-muted-foreground text-sm mb-4">
                  By signing in, you agree to our{" "}
                  <Link to="/terms" target="_blank" className="text-primary underline underline-offset-2 hover:text-primary/80">Terms of Service</Link>
                  {" "}and{" "}
                  <Link to="/privacy" target="_blank" className="text-primary underline underline-offset-2 hover:text-primary/80">Privacy Policy</Link>.
                </div>

                <Link to="/" className="inline-block mt-4 text-xs text-muted-foreground hover:text-foreground transition-colors">
                  ← Back to Home
                </Link>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
};

export default Login;
