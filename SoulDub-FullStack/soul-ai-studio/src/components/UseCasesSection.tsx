import { motion, useInView } from "framer-motion";
import { useRef } from "react";
import { Film, GraduationCap, Share2, ArrowRight, Tv, Podcast, Megaphone } from "lucide-react";
import { Link } from "react-router-dom";

const useCases = [
  {
    icon: Film,
    title: "Film & Television",
    description: "Dub movies and TV shows into any language while preserving the original actors' vocal essence.",
    color: "from-violet-500 to-purple-600",
    stat: "4K+ films dubbed",
    link: "/film-tv",
  },
  {
    icon: GraduationCap,
    title: "E-Learning",
    description: "Make educational content accessible worldwide. Dub courses with perfect clarity.",
    color: "from-cyan-500 to-blue-600",
    stat: "10K+ courses",
    link: "/e-learning",
  },
  {
    icon: Share2,
    title: "Social Media",
    description: "Scale your reach globally. Dub short-form content for TikTok, YouTube, Instagram.",
    color: "from-pink-500 to-rose-600",
    stat: "50M+ views",
    link: "/social-media",
  },
  {
    icon: Tv,
    title: "Streaming",
    description: "Localize entire series catalogs for OTT platforms with consistent voice quality.",
    color: "from-amber-500 to-orange-600",
    stat: "200+ series",
    link: "/streaming",
  },
  {
    icon: Podcast,
    title: "Podcasts",
    description: "Expand your podcast audience to new markets with natural-sounding translations.",
    color: "from-emerald-500 to-teal-600",
    stat: "1K+ podcasts",
    link: "/podcasts",
  },
  {
    icon: Megaphone,
    title: "Marketing",
    description: "Localize ad campaigns and promotional videos for global markets instantly.",
    color: "from-indigo-500 to-blue-700",
    stat: "5x ROI avg",
    link: "/marketing",
  },
];

const UseCasesSection = () => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-80px" });

  return (
    <section className="relative py-12 sm:py-16 lg:py-20 px-4 sm:px-6" ref={ref}>
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-accent/5 rounded-full blur-[160px] pointer-events-none" />

      <div className="max-w-6xl mx-auto relative z-10">
        <motion.div
          className="text-center mb-12 sm:mb-20"
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
        >
          <span className="text-accent text-sm font-semibold uppercase tracking-[0.2em] mb-4 inline-block">Use Cases</span>
          <h2 className="font-display text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold mb-5">
            Built for <span className="text-gradient">Every Industry</span>
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {useCases.map((uc, i) => (
            <motion.div
              key={i}
              className="group relative rounded-2xl p-5 sm:p-7 overflow-hidden bg-white/[0.02] border border-white/[0.06] hover:border-white/[0.12] transition-all duration-500 hover:-translate-y-1 cursor-default"
              initial={{ opacity: 0, y: 40 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: i * 0.08, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* Hover bg accent */}
              <div className={`absolute inset-0 bg-gradient-to-br ${uc.color} opacity-0 group-hover:opacity-[0.04] transition-opacity duration-500`} />

              <div className="relative z-10">
                <div className="flex items-center justify-between mb-5">
                  <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${uc.color} flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                    <uc.icon className="w-5 h-5 text-white" />
                  </div>
                  <span className="text-xs text-muted-foreground font-medium bg-white/5 px-2.5 py-1 rounded-full">{uc.stat}</span>
                </div>
                <h3 className="font-display text-lg font-bold mb-2.5">{uc.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed mb-4">{uc.description}</p>
                <Link to={uc.link} className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground group-hover:text-primary transition-colors">
                  Learn more
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform duration-300" />
                </Link>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default UseCasesSection;
