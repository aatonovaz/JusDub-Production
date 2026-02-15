import { motion, useInView } from "framer-motion";
import { useRef, useState, useEffect } from "react";
import { ArrowRight, CheckCircle2, Edit3, Clock } from "lucide-react";
import { Link } from "react-router-dom";

const mockLines = [
  { time: "00:03", original: "एआई के भविष्य में आपका स्वागत है", translated: "AI ಭವಿಷ್ಯಕ್ಕೆ ಸುಸ್ವಾಗತ", status: "approved" },
  { time: "00:07", original: "हमारी तकनीक आपकी भाषा बोलती है", translated: "ನಮ್ಮ ತಂತ್ರಜ್ಞಾನ ನಿಮ್ಮ ಭಾಷೆಯನ್ನು ಮಾತನಾಡುತ್ತದೆ", status: "editing" },
  { time: "00:12", original: "स्वाभाविक भावना और लहजे के साथ", translated: "ಸಹಜ ಭಾವನೆ ಮತ್ತು ಧ್ವನಿಯೊಂದಿಗೆ", status: "pending" },
];

const statusConfig = {
  approved: { icon: CheckCircle2, color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20" },
  editing: { icon: Edit3, color: "text-primary", bg: "bg-primary/10 border-primary/20" },
  pending: { icon: Clock, color: "text-muted-foreground", bg: "bg-white/5 border-white/10" },
};

const HITLSection = () => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-80px" });
  const [cursorVisible, setCursorVisible] = useState(true);

  useEffect(() => {
    const interval = setInterval(() => setCursorVisible((v) => !v), 530);
    return () => clearInterval(interval);
  }, []);

  return (
    <section className="relative py-12 sm:py-16 lg:py-20 px-4 sm:px-6 overflow-hidden" ref={ref}>
      {/* Accent blobs */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/5 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-accent/5 rounded-full blur-[150px] pointer-events-none" />

      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-20 items-center relative z-10">
        {/* Left: Mock Studio UI */}
        <motion.div
          className="relative"
          initial={{ opacity: 0, x: -50 }}
          animate={isInView ? { opacity: 1, x: 0 } : {}}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="rounded-2xl overflow-hidden bg-white/[0.02] border border-white/[0.08] shadow-2xl shadow-primary/5">
            {/* Title bar */}
            <div className="flex items-center gap-2 px-5 py-3.5 border-b border-white/[0.06] bg-white/[0.02]">
              <div className="flex gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-500/70" />
                <div className="w-3 h-3 rounded-full bg-yellow-500/70" />
                <div className="w-3 h-3 rounded-full bg-green-500/70" />
              </div>
              <span className="text-xs text-muted-foreground ml-3 font-mono">Syncliq Studio — Review Mode</span>
            </div>

            {/* Segments */}
            <div className="p-4 space-y-3">
              {mockLines.map((line, i) => {
                const cfg = statusConfig[line.status as keyof typeof statusConfig];
                const Icon = cfg.icon;
                return (
                  <motion.div
                    key={i}
                    className="rounded-xl p-4 bg-white/[0.02] border border-white/[0.06] hover:border-white/[0.12] transition-colors"
                    initial={{ opacity: 0, x: -20 }}
                    animate={isInView ? { opacity: 1, x: 0 } : {}}
                    transition={{ delay: 0.4 + i * 0.15, duration: 0.5 }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-mono text-muted-foreground bg-white/5 px-2 py-0.5 rounded">{line.time}</span>
                      <span className={`text-[10px] font-medium px-2.5 py-1 rounded-full border flex items-center gap-1 ${cfg.bg} ${cfg.color}`}>
                        <Icon className="w-3 h-3" />
                        {line.status}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mb-1">{line.original}</p>
                    <p className="text-sm font-medium text-foreground">
                      {line.translated}
                      {line.status === "editing" && cursorVisible && <span className="text-primary ml-0.5">|</span>}
                    </p>
                  </motion.div>
                );
              })}
            </div>

            {/* Bottom action bar */}
            <div className="flex items-center justify-between px-5 py-3 border-t border-white/[0.06] bg-white/[0.01]">
              <span className="text-xs text-muted-foreground">3 segments • 1 approved</span>
              <div className="flex gap-2">
                <span className="text-xs px-3 py-1 rounded-lg bg-white/5 text-muted-foreground">Reset</span>
                <span className="text-xs px-3 py-1 rounded-lg bg-primary text-white font-medium">Approve All</span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Right: Text */}
        <motion.div
          initial={{ opacity: 0, x: 50 }}
          animate={isInView ? { opacity: 1, x: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="text-accent text-sm font-semibold uppercase tracking-[0.2em]">Human-in-the-Loop</span>
          <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-bold mt-4 mb-6 leading-[1.1]">
            AI proposes.{" "}
            <span className="text-gradient-hero">You perfect.</span>
          </h2>
          <p className="text-muted-foreground mb-8 leading-relaxed text-lg">
            Our AI generates translations, but you have full control. Edit, approve, or refine every segment.
            The perfect blend of machine speed and human quality.
          </p>

          <div className="space-y-4 mb-10">
            {["Edit translations in real-time", "Approve or reject per segment", "Audio preview before finalizing"].map((item, i) => (
              <motion.div
                key={i}
                className="flex items-center gap-3"
                initial={{ opacity: 0, x: 20 }}
                animate={isInView ? { opacity: 1, x: 0 } : {}}
                transition={{ delay: 0.6 + i * 0.1 }}
              >
                <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-3 h-3 text-primary" />
                </div>
                <span className="text-sm text-muted-foreground">{item}</span>
              </motion.div>
            ))}
          </div>

          <Link to="/studio">
            <motion.div
              className="inline-flex items-center gap-2 btn-gradient rounded-xl px-6 py-3 font-semibold text-sm text-white relative overflow-hidden group shadow-lg shadow-primary/20"
              whileHover={{ scale: 1.03, y: -1 }}
              whileTap={{ scale: 0.98 }}
            >
              <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
              <span className="relative z-10">Try the Studio</span>
              <ArrowRight className="w-4 h-4 relative z-10 group-hover:translate-x-0.5 transition-transform" />
            </motion.div>
          </Link>
        </motion.div>
      </div>
    </section>
  );
};

export default HITLSection;
