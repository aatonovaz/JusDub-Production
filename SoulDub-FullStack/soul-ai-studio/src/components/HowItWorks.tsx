import { motion, useInView } from "framer-motion";
import { useRef } from "react";
import { Upload, Cpu, UserCheck, Download } from "lucide-react";

const steps = [
  { icon: Upload, title: "Upload", desc: "Drop your video or audio in any format.", color: "from-violet-500 to-purple-600" },
  { icon: Cpu, title: "AI Processing", desc: "Neural voice cloning and translation in seconds.", color: "from-cyan-500 to-blue-600" },
  { icon: UserCheck, title: "HITL Review", desc: "Expert linguists refine every detail.", color: "from-pink-500 to-rose-600" },
  { icon: Download, title: "Deliver", desc: "Studio-quality dubbed content, ready to publish.", color: "from-emerald-500 to-teal-600" },
];

const HowItWorks = () => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-80px" });

  return (
    <section className="relative py-12 sm:py-16 lg:py-20 px-4 sm:px-6" ref={ref}>
      {/* Background accent */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/[0.02] to-transparent pointer-events-none" />

      <div className="max-w-5xl mx-auto relative z-10">
        <motion.div
          className="text-center mb-12 sm:mb-20"
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
        >
          <span className="text-accent text-sm font-semibold uppercase tracking-[0.2em] mb-4 inline-block">Workflow</span>
          <h2 className="font-display text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold mb-5">
            How it <span className="text-gradient">Works</span>
          </h2>
        </motion.div>

        {/* Timeline */}
        <div className="relative">
          {/* Connecting line (desktop) */}
          <div className="hidden lg:block absolute top-[42px] left-[calc(12.5%+24px)] right-[calc(12.5%+24px)] h-[2px]">
            <motion.div
              className="h-full bg-gradient-to-r from-violet-500/40 via-cyan-500/40 via-pink-500/40 to-emerald-500/40"
              initial={{ scaleX: 0 }}
              animate={isInView ? { scaleX: 1 } : {}}
              transition={{ delay: 0.5, duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: "left" }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-6">
            {steps.map((step, i) => (
              <motion.div
                key={i}
                className="relative text-center group"
                initial={{ opacity: 0, y: 40 }}
                animate={isInView ? { opacity: 1, y: 0 } : {}}
                transition={{ delay: 0.3 + i * 0.15, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="relative mx-auto mb-6">
                  <motion.div
                    className={`w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br ${step.color} flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:shadow-xl transition-all duration-300 relative z-10`}
                    whileHover={{ rotate: 5 }}
                  >
                    <step.icon className="w-7 h-7 text-white" />
                  </motion.div>
                  {/* Step number */}
                  <div className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-background border-2 border-white/10 flex items-center justify-center z-20">
                    <span className="text-xs font-bold font-display text-foreground">{i + 1}</span>
                  </div>
                </div>
                <h3 className="font-display text-lg font-semibold mb-2">{step.title}</h3>
                <p className="text-sm text-muted-foreground max-w-[200px] mx-auto">{step.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default HowItWorks;
