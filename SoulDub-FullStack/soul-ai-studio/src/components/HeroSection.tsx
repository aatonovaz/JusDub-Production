import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useRef, useState, useEffect } from "react";
import { Link } from "react-router-dom";

const words = ["Break", "Language", "Barriers", "With", "Soul."];

const stats = [
  { value: "11", label: "Output Languages" },
  { value: "Any", label: "Input Language" },
  { value: "99.99%", label: "Accuracy" },
  { value: "10x", label: "Faster" },
];

const HeroSection = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  // Persist sound preference across page navigations
  const [muted, setMuted] = useState(() => {
    const saved = localStorage.getItem('jusdub_muted');
    return saved === null ? false : saved === 'true';
  });

  // Sync video element mute state with our persisted state on mount
  useEffect(() => {
    if (videoRef.current) {
      const video = videoRef.current;

      // Try to play unmuted first (sound ON by default)
      video.muted = false;
      const playPromise = video.play();

      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            // Autoplay with sound succeeded - keep sound on
            setMuted(false);
            localStorage.setItem('jusdub_muted', 'false');
          })
          .catch(() => {
            // Autoplay with sound blocked by browser - fallback to muted
            video.muted = true;
            setMuted(true);
            localStorage.setItem('jusdub_muted', 'true');
            video.play().catch(() => { });
          });
      }
    }
  }, []);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });

  const videoScale = useTransform(scrollYProgress, [0, 1], [1, 1.15]);
  const videoOpacity = useTransform(scrollYProgress, [0, 0.8], [1, 0.3]);
  const textY = useTransform(scrollYProgress, [0, 0.5], [0, -60]);



  return (
    <section ref={sectionRef} className="relative min-h-screen overflow-hidden">
      {/* Full-screen Video Background — bottom cropped to hide Veo logo */}
      {/* Background Gradient - replaced video */}
      <motion.div
        className="absolute inset-0 -bottom-[80px] bg-background"
        style={{ scale: videoScale, opacity: videoOpacity }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-primary/10 via-background to-background" />
      </motion.div>

      {/* Small Start Dubbing button — bottom-left over video */}






      {/* Content */}
      <motion.div
        className="relative z-10 min-h-screen flex flex-col justify-start px-4 sm:px-6 lg:px-12 max-w-7xl mx-auto"
        style={{ y: textY }}
      >
        <div className="w-full pt-20 sm:pt-24 lg:pt-28 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Left Column: Text */}
          <div className="max-w-3xl">
            {/* Badge */}
            <motion.div
              initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ delay: 0.3, duration: 0.6 }}
              className="inline-flex items-center gap-2 glass rounded-full px-4 sm:px-5 py-2 mb-6 sm:mb-8 text-xs font-medium text-foreground/80 border border-primary/20"
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-accent" />
              </span>
              AI-Powered Dubbing Studio
            </motion.div>

            {/* Headline */}
            <h1 className="font-display text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl 2xl:text-8xl font-bold leading-[0.92] mb-4 sm:mb-6 tracking-tight">
              {words.map((word, i) => (
                <motion.span
                  key={i}
                  className={`inline-block mr-2 sm:mr-3 lg:mr-4 ${i === words.length - 1 ? "text-gradient-hero" : ""}`}
                  initial={{ opacity: 0, y: 40, filter: "blur(12px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{
                    delay: 0.5 + i * 0.12,
                    duration: 0.7,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  {word}
                </motion.span>
              ))}
            </h1>

            {/* Subtitle */}
            <motion.p
              className="text-base sm:text-lg lg:text-xl text-foreground/70 max-w-xl mb-8 sm:mb-10 leading-relaxed"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.2, duration: 0.6 }}
            >
              India's first AI dubbing platform. Input in any language, output in 11 Indian languages with dialect-specific accuracy — Assamese, Bengali, Gujarati, Hindi, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu.
            </motion.p>

            {/* Start Dubbing Button */}
            <Link to="/studio" className="inline-block mt-4 sm:mt-6 mb-8 sm:mb-12">
              <motion.div
                className="inline-flex items-center gap-1.5 bg-primary/90 hover:bg-primary text-white text-sm font-semibold px-5 py-2.5 rounded-full backdrop-blur-sm shadow-lg shadow-primary/30 transition-colors"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.5, duration: 0.5 }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                Start Dubbing
                <ArrowRight className="w-4 h-4" />
              </motion.div>
            </Link>
          </div>

          {/* Right Column: Hero Image */}
          <motion.div
            className="relative justify-self-center -mt-4 lg:-mt-12 xl:-mt-20"
            initial={{ opacity: 0, x: 50, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            transition={{ delay: 0.8, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="relative rounded-2xl lg:rounded-3xl overflow-hidden border border-white/10 shadow-2xl shadow-primary/20 w-full mx-auto">
              <div className="absolute inset-0 bg-gradient-to-tr from-primary/20 to-transparent mix-blend-overlay z-10" />
              <img
                src="/supawork-f1710cc8fcbb4357a7325285ac5007fb.gif"
                alt="Digital Earth India Map Animation"
                className="w-full h-48 sm:h-64 lg:h-96 object-cover rounded-2xl lg:rounded-3xl hover:scale-105 transition-transform duration-700"
              />
            </div>
            {/* Floating Elements */}
            <motion.div
              className="absolute -top-6 -right-6 w-24 h-24 bg-accent/20 rounded-full blur-2xl"
              animate={{ scale: [1, 1.2, 1], opacity: [0.5, 0.8, 0.5] }}
              transition={{ duration: 4, repeat: Infinity }}
            />
            <motion.div
              className="absolute -bottom-10 -left-10 w-32 h-32 bg-primary/20 rounded-full blur-3xl"
              animate={{ scale: [1, 1.3, 1], opacity: [0.3, 0.6, 0.3] }}
              transition={{ duration: 5, repeat: Infinity, delay: 1 }}
            />
          </motion.div>
        </div>

        {/* Stats bar at bottom */}
        <motion.div
          className="w-full mt-auto mb-2 sm:mb-4"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.8, duration: 0.7 }}
        >
          <div className="max-w-7xl mx-auto glass rounded-xl sm:rounded-2xl px-4 sm:px-6 py-4 sm:py-5 border border-white/5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {stats.map((stat, i) => (
                <motion.div
                  key={i}
                  className="text-center sm:text-left"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 2 + i * 0.1 }}
                >
                  <div className="font-display text-xl sm:text-2xl lg:text-3xl font-bold text-gradient">{stat.value}</div>
                  <div className="text-xs text-muted-foreground mt-0.5 uppercase tracking-wider">{stat.label}</div>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </section>
  );
};

export default HeroSection;
