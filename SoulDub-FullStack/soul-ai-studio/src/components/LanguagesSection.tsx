import { motion, useInView } from "framer-motion";
import { useRef, useState } from "react";
import { ChevronDown, Globe } from "lucide-react";

const regionColors: Record<string, { bg: string; text: string; accent: string }> = {
  North: { bg: "bg-orange-500/10", text: "text-orange-400", accent: "border-orange-500/20" },
  South: { bg: "bg-cyan-500/10", text: "text-cyan-400", accent: "border-cyan-500/20" },
  East: { bg: "bg-emerald-500/10", text: "text-emerald-400", accent: "border-emerald-500/20" },
  West: { bg: "bg-pink-500/10", text: "text-pink-400", accent: "border-pink-500/20" },
};

const languages = [
  // 11 Indian Output Languages with dialects (any input language supported)
  { name: "Assamese", flag: "🇮🇳", region: "East", dialects: ["Standard", "Kamrupi"] },
  { name: "Bengali", flag: "🇮🇳", region: "East", dialects: ["Kolkata", "Bangladesh", "Sylheti"] },
  { name: "Gujarati", flag: "🇮🇳", region: "West", dialects: ["Surat", "Ahmedabad", "Kathiawadi"] },
  { name: "Hindi", flag: "🇮🇳", region: "North", dialects: ["Khariboli", "Awadhi", "Bhojpuri", "Rajasthani"] },
  { name: "Kannada", flag: "🇮🇳", region: "South", dialects: ["Bangalore", "Mysore", "Mangalore", "Dharwad"] },
  { name: "Malayalam", flag: "🇮🇳", region: "South", dialects: ["Trivandrum", "Kochi", "Malabar"] },
  { name: "Marathi", flag: "🇮🇳", region: "West", dialects: ["Mumbai", "Pune", "Vidarbha", "Konkan"] },
  { name: "Odia", flag: "🇮🇳", region: "East", dialects: ["Standard", "Sambalpuri", "Cuttack"] },
  { name: "Punjabi", flag: "🇮🇳", region: "North", dialects: ["Majhi", "Malwai", "Doabi", "Pothohari"] },
  { name: "Tamil", flag: "🇮🇳", region: "South", dialects: ["Chennai", "Madurai", "Coimbatore", "Sri Lankan"] },
  { name: "Telugu", flag: "🇮🇳", region: "South", dialects: ["Coastal", "Rayalaseema", "Telangana"] },
];

const LanguagesSection = () => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-80px" });

  return (
    <section className="relative py-12 sm:py-16 lg:py-20 px-4 sm:px-6" ref={ref}>
      {/* Subtle globe glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-primary/5 blur-[120px] pointer-events-none" />

      {/* Interactive India Map Background */}
      {/* India Map Background */}
      <div className="absolute inset-0 flex items-center justify-center opacity-30 pointer-events-none select-none overflow-hidden">
        <img
          src="/India_Background.jpg"
          alt="India Map Background"
          className="w-full h-full object-cover object-center scale-105"
        />
      </div>

      {/* Gradient Overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-background via-transparent to-background" />

      <div className="max-w-5xl mx-auto relative z-10">
        <motion.div
          className="text-center mb-14"
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
        >
          <motion.span
            className="text-primary text-xs font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2"
            animate={isInView ? { letterSpacing: "0.25em" } : {}}
            transition={{ delay: 0.3, duration: 1.2 }}
          >
            <Globe className="w-3.5 h-3.5" />
            Languages
          </motion.span>
          <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-bold mt-4 mb-4">
            Made for <span className="text-gradient">Bharat</span>
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Input your content in any language. We dub it into 11 Indian languages with regional dialect support — from Mumbai Hindi to Chennai Tamil, every nuance captured.
          </p>
        </motion.div>

        {/* Region legend */}
        <motion.div
          className="flex flex-wrap justify-center gap-3 mb-10"
          initial={{ opacity: 0 }}
          animate={isInView ? { opacity: 1 } : {}}
          transition={{ delay: 0.3, duration: 0.5 }}
        >
          {Object.entries(regionColors).map(([region, colors]) => (
            <span key={region} className={`text-xs px-3 py-1 rounded-full border ${colors.accent} ${colors.text} ${colors.bg}`}>
              {region}
            </span>
          ))}
        </motion.div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {languages.map((lang, i) => (
            <LanguagePill key={lang.name} lang={lang} i={i} isInView={isInView} />
          ))}
        </div>

        {/* Bottom note */}
        <motion.p
          className="text-center text-sm text-muted-foreground mt-10"
          initial={{ opacity: 0 }}
          animate={isInView ? { opacity: 1 } : {}}
          transition={{ delay: 0.8, duration: 0.5 }}
        >
          Input: Any language worldwide • Output: 11 Indian languages with dialect support
        </motion.p>
      </div>
    </section>
  );
};

const LanguagePill = ({
  lang,
  i,
  isInView,
}: {
  lang: { name: string; flag: string; region: string; dialects: string[] };
  i: number;
  isInView: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const colors = regionColors[lang.region] || regionColors.Global;

  return (
    <motion.div
      className={`group rounded-xl overflow-hidden cursor-pointer transition-all duration-300 bg-white/[0.02] border border-white/[0.06] hover:${colors.accent}`}
      initial={{ opacity: 0, y: 20 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ delay: i * 0.05, duration: 0.4 }}
      onClick={() => setOpen(!open)}
      whileHover={{ y: -2, boxShadow: "0 8px 30px rgba(0,0,0,0.2)" }}
    >
      <div className="flex items-center justify-between p-3 sm:p-4">
        <div className="flex items-center gap-2.5">
          <span className="text-lg">{lang.flag}</span>
          <div>
            <div className="font-medium text-sm">{lang.name}</div>
            <div className={`text-xs ${colors.text}`}>{lang.region}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-muted-foreground hidden sm:block">
            {lang.dialects.length}
          </span>
          <motion.div animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }}>
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
          </motion.div>
        </div>
      </div>

      <motion.div
        initial={false}
        animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }}
        transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
        className="overflow-hidden"
      >
        <div className="px-3 sm:px-4 pb-3 flex flex-wrap gap-1.5">
          {lang.dialects.map((d) => (
            <span
              key={d}
              className={`text-xs ${colors.bg} ${colors.text} px-2 py-0.5 rounded-full border ${colors.accent}`}
            >
              {d}
            </span>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default LanguagesSection;
