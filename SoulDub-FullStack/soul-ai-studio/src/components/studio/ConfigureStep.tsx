import { useState } from "react";
import { motion } from "framer-motion";
import { Globe, Mic, Music, Eye, Wand2, ArrowLeft, ArrowRight, Zap } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";

const languages = [
  "Hindi", "Telugu", "Tamil", "Bengali", "Marathi",
  "Gujarati", "Kannada", "Malayalam", "Punjabi", "Odia", "Assamese",
];

const dialectMap: Record<string, string[]> = {
  Hindi: ["Delhi", "Mumbai", "Hyderabadi", "Formal", "Hinglish"],
  Telugu: ["Telangana", "Rayalaseema", "Coastal", "Formal"],
  Tamil: ["Chennai", "Madurai", "Coimbatore", "Formal"],
  Bengali: ["Kolkata", "Dhaka", "Formal"],
  Marathi: ["Mumbai", "Pune", "Formal"],
  Gujarati: ["Ahmedabad", "Surat", "Formal"],
  Kannada: ["Bangalore", "Mysore", "Formal"],
  Malayalam: ["Kochi", "Thiruvananthapuram", "Formal"],
  Punjabi: ["Amritsar", "Ludhiana", "Formal"],
  Odia: ["Bhubaneswar", "Cuttack", "Formal"],
  Assamese: ["Guwahati", "Formal"],
};

interface Config {
  language: string;
  dialect: string;
  bgmPreservation: boolean;
  hitlMode: boolean;
  lipSync: boolean;
}

interface Props {
  onNext: (config: Config) => void;
  onBack: () => void;
}

const ConfigureStep = ({ onNext, onBack }: Props) => {
  const { user } = useAuth();
  const [language, setLanguage] = useState("Hindi");
  const [dialect, setDialect] = useState("Formal");
  const [bgmPreservation, setBgmPreservation] = useState(true);
  const [hitlMode, setHitlMode] = useState(true);
  const [lipSync, setLipSync] = useState(false);

  const credits = user?.credits || 0;
  const maxAudio = credits; // 1 credit = 1 second
  const maxLipSync = credits / 4; // 1 credit = 0.25 seconds

  const toggleCards = [
    {
      id: "bgm",
      icon: Music,
      title: "Keep the Music Alive",
      desc: "Preserve the soul of your soundtrack",
      enabled: bgmPreservation,
      toggle: () => setBgmPreservation(!bgmPreservation),
      color: "primary",
    },
    {
      id: "hitl",
      icon: Eye,
      title: "Review Before Magic",
      desc: "Perfect your transformation before the final spell",
      enabled: hitlMode,
      toggle: () => setHitlMode(!hitlMode),
      color: "accent",
    },
    {
      id: "lip",
      icon: Mic,
      title: "Apply Lip-Sync",
      desc: `Match lip movements • 4 cr/sec • Max ${maxLipSync.toFixed(1)}s. ⚠️ Multi-speaker lip-sync is experimental — may produce inconsistent results or skip if multiple faces detected.`,
      enabled: lipSync,
      toggle: () => setLipSync(!lipSync),
      color: "primary",
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="max-w-3xl mx-auto"
    >
      <div className="text-center mb-8">
        <h2 className="font-display text-3xl font-bold mb-2">Configure Settings</h2>
        <p className="text-muted-foreground">Choose your target language and dubbing options</p>
      </div>

      {/* Language & Dialect */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div>
          <label className="block text-sm font-medium mb-3 flex items-center gap-2">
            <Globe className="w-4 h-4 text-primary" /> Target Language
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {languages.map((lang) => (
              <motion.button
                key={lang}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  setLanguage(lang);
                  setDialect(dialectMap[lang]?.[dialectMap[lang].length - 1] || "Formal");
                }}
                className={`
                  px-3 py-2 rounded-xl text-xs font-medium transition-all border
                  ${language === lang
                    ? "bg-primary/20 border-primary/50 text-primary glow-subtle"
                    : "glass border-border/30 text-muted-foreground hover:border-primary/30"
                  }
                `}
              >
                {lang}
              </motion.button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-3 flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-accent" /> Dialect / Style
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(dialectMap[language] || ["Formal"]).map((d) => (
              <motion.button
                key={d}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setDialect(d)}
                className={`
                  px-3 py-2.5 rounded-xl text-xs font-medium transition-all border
                  ${dialect === d
                    ? "bg-accent/20 border-accent/50 text-accent"
                    : "glass border-border/30 text-muted-foreground hover:border-accent/30"
                  }
                `}
              >
                {d}
              </motion.button>
            ))}
          </div>
        </div>
      </div>

      {/* Toggle Cards */}
      <div className="space-y-4 mb-8">
        <h3 className="text-sm font-medium text-muted-foreground mb-2">Advanced Options</h3>
        {toggleCards.map((card, i) => (
          <motion.div
            key={card.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 * i }}
            whileHover={{ scale: 1.01, y: -2 }}
            onClick={card.toggle}
            className={`
              flex items-center gap-4 p-4 rounded-2xl glass border cursor-pointer transition-all
              ${card.enabled
                ? `border-${card.color === 'primary' ? 'primary' : 'accent'}/40 bg-${card.color === 'primary' ? 'primary' : 'accent'}/5`
                : "border-border/30"
              }
            `}
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.enabled ? 'bg-primary/20' : 'bg-muted/50'}`}>
              <card.icon className={`w-5 h-5 ${card.enabled ? 'text-primary' : 'text-muted-foreground'}`} />
            </div>
            <div className="flex-1">
              <p className="font-medium text-sm">{card.title}</p>
              <p className="text-xs text-muted-foreground">{card.desc}</p>
            </div>
            {/* Toggle */}
            <div className={`w-11 h-6 rounded-full transition-all relative ${card.enabled ? 'bg-primary' : 'bg-muted'}`}>
              <motion.div
                className="w-5 h-5 rounded-full bg-white absolute top-0.5"
                animate={{ left: card.enabled ? "22px" : "2px" }}
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
              />
            </div>
          </motion.div>
        ))}
      </div>

      {/* Credit Info Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="mb-6 p-4 rounded-2xl glass border border-primary/30 bg-primary/5"
      >
        <div className="flex items-start gap-3">
          <Zap className="w-5 h-5 text-primary mt-0.5 shrink-0" />
          <div className="text-xs space-y-1.5">
            <p className="font-semibold text-sm text-foreground">
              You have <span className="text-primary">{credits} credits</span> remaining
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
              <span>🎧 Audio-only: <strong className="text-foreground">{maxAudio}s</strong> max (1 cr/sec)</span>
              <span>👄 Lip-sync: <strong className="text-foreground">{maxLipSync.toFixed(1)}s</strong> max (4 cr/sec)</span>
            </div>
            <p className="text-muted-foreground">
              {lipSync
                ? `Your video will be trimmed to the first ${maxLipSync.toFixed(1)} seconds for lip-sync processing.`
                : `Your video will be trimmed to the first ${maxAudio} seconds for audio dubbing.`
              }
              {" "}Free tier includes a watermark.
            </p>
          </div>
        </div>
      </motion.div>

      {/* Actions */}
      <div className="flex gap-4">
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={onBack}
          className="px-6 py-3.5 rounded-xl glass border border-border/50 text-muted-foreground hover:text-foreground transition-all font-medium flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </motion.button>
        <motion.button
          whileHover={{ scale: 1.02, y: -2 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onNext({ language, dialect, bgmPreservation, hitlMode, lipSync })}
          disabled={credits <= 0}
          className={`flex-1 py-3.5 rounded-xl font-semibold flex items-center justify-center gap-2 relative overflow-hidden group
            ${credits <= 0
              ? "bg-muted text-muted-foreground cursor-not-allowed"
              : "btn-gradient text-white"
            }`}
        >
          <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
          {credits <= 0 ? "No Credits — Upgrade" : "Begin Transformation"} <ArrowRight className="w-4 h-4" />
        </motion.button>
      </div>
    </motion.div>
  );
};

export default ConfigureStep;
