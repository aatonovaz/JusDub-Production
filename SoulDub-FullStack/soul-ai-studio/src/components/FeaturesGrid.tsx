import { motion, useInView } from "framer-motion";
import { useRef } from "react";
import { Mic, Brain, Users, Zap, Globe, Shield } from "lucide-react";

const features = [
  {
    icon: Brain,
    title: "Neural Voice Cloning",
    description: "AI that captures the essence of the original speaker's voice, tone, and emotion across any language.",
    color: "from-violet-500 to-purple-600",
    glow: "group-hover:shadow-violet-500/20",
  },
  {
    icon: Users,
    title: "Human-in-the-Loop",
    description: "AI proposes, you perfect. Every translation is refined ensuring 100% accuracy and cultural relevance.",
    color: "from-cyan-500 to-blue-600",
    glow: "group-hover:shadow-cyan-500/20",
  },
  {
    icon: Mic,
    title: "Dialect-Specific Dubbing",
    description: "Support for Indian regional dialects and accents. Mumbai Hindi, Chennai Tamil, Kolkata Bengali & more.",
    color: "from-pink-500 to-rose-600",
    glow: "group-hover:shadow-pink-500/20",
  },
  {
    icon: Zap,
    title: "Lightning Fast",
    description: "Get your dubbed content in minutes, not weeks. Batch processing for entire video libraries.",
    color: "from-amber-500 to-orange-600",
    glow: "group-hover:shadow-amber-500/20",
  },
  {
    icon: Globe,
    title: "11 Inputs → 11 Outputs",
    description: "Input in 11 languages, output dubbed in 11 Indian languages: Assamese, Bengali, Gujarati, Hindi, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu.",
    color: "from-emerald-500 to-teal-600",
    glow: "group-hover:shadow-emerald-500/20",
  },
  {
    icon: Shield,
    title: "Enterprise Security",
    description: "SOC 2 compliant with end-to-end encryption. Your content never leaves secure infrastructure.",
    color: "from-indigo-500 to-blue-700",
    glow: "group-hover:shadow-indigo-500/20",
  },
];

const FeaturesGrid = () => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-80px" });

  return (
    <section className="relative pt-4 pb-12 sm:pt-6 sm:pb-16 lg:pt-8 lg:pb-20 px-6 overflow-hidden">
      {/* Background accents */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full bg-primary/5 blur-[160px] pointer-events-none" />

      <div className="max-w-6xl mx-auto relative z-10" ref={ref}>
        <motion.div
          className="text-center mb-20"
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
        >
          <motion.span
            className="inline-block text-accent text-sm font-semibold uppercase tracking-[0.2em] mb-4"
            initial={{ opacity: 0, letterSpacing: "0.05em" }}
            animate={isInView ? { opacity: 1, letterSpacing: "0.2em" } : {}}
            transition={{ duration: 1, delay: 0.2 }}
          >
            Features
          </motion.span>
          <h2 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold mb-5">
            Built for <span className="text-gradient">Perfection</span>
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto text-lg">
            Every component engineered for the highest quality dubbing experience.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {features.map((feature, i) => (
            <motion.div
              key={i}
              className={`group relative rounded-2xl p-7 sm:p-8 transition-all duration-500 cursor-default overflow-hidden bg-white/[0.02] border border-white/[0.06] hover:border-white/[0.12] hover:-translate-y-1 hover:shadow-2xl ${feature.glow}`}
              initial={{ opacity: 0, y: 40 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: i * 0.08, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* Hover gradient overlay */}
              <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-br from-white/[0.04] via-transparent to-white/[0.02]" />

              {/* Top-left corner accent */}
              <div className="absolute top-0 left-0 w-20 h-20 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                <div className={`w-full h-full bg-gradient-to-br ${feature.color} opacity-10 blur-2xl`} />
              </div>

              <div className="relative z-10">
                <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${feature.color} flex items-center justify-center mb-5 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                  <feature.icon className="w-5 h-5 text-white" />
                </div>
                <h3 className="font-display text-lg font-semibold mb-2.5 text-foreground">{feature.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesGrid;
