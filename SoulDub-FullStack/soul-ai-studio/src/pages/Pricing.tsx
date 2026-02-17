import { useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { Check, Zap, Crown, Building, ArrowRight, Sparkles } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useAuth } from "@/contexts/AuthContext";

const plans = [
  {
    name: "Free",
    icon: Zap,
    price: "Free",
    period: "forever",
    description: "Try JusDub risk-free",
    features: [
      "2 minutes / month",
      "Watermarked output",
      "3 languages",
      "Basic voice model",
      "Community support",
    ],
    cta: "Get Started Free",
    popular: false,
    color: "primary",
  },
  {
    name: "Creator",
    icon: Crown,
    price: "Available Soon",
    period: "",
    description: "For content creators & teams",
    features: [
      "60 minutes / month",
      "No watermark",
      "Any input language + all dialects",
      "Neural lip-sync enabled",
      "HitL review mode",
      "High-fidelity voice model",
      "BGM preservation",
      "Priority support",
      "API access (5K reqs/mo)",
    ],
    cta: "Join Waitlist",
    popular: true,
    color: "accent",
  },
  {
    name: "Enterprise",
    icon: Building,
    price: "Contact Sales",
    period: "",
    description: "For studios & organizations",
    features: [
      "Unlimited minutes",
      "Custom voice models",
      "Full API access",
      "Dedicated account manager",
      "Custom language models",
      "SLA guarantee (99.9%)",
      "On-premise deployment",
      "SOC2 compliance",
      "White-label options",
    ],
    cta: "Contact Sales",
    popular: false,
    color: "primary",
  },
];

const Pricing = () => {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero */}
      <section className="pt-28 pb-16 px-4 sm:px-6 relative overflow-hidden">
        {/* Background grid */}
        <div className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `linear-gradient(hsl(var(--primary)/0.5) 1px, transparent 1px),
              linear-gradient(90deg, hsl(var(--primary)/0.5) 1px, transparent 1px)`,
            backgroundSize: "60px 60px",
          }}
        />

        <div className="max-w-4xl mx-auto text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 glass rounded-full px-4 py-1.5 mb-6 text-xs font-medium text-muted-foreground"
          >
            <Sparkles className="w-3 h-3 text-accent" />
            Simple, transparent pricing
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="font-display text-4xl sm:text-5xl md:text-6xl font-bold mb-4"
          >
            Choose Your <span className="text-gradient-hero">Plan</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-lg text-muted-foreground max-w-xl mx-auto mb-8"
          >
            Start free, upgrade when you're ready. No hidden fees.
          </motion.p>
        </div>
      </section>

      {/* Pricing Cards */}
      <section className="pb-20 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan, i) => (
            <motion.div
              key={plan.name}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.15 }}
              whileHover={{ y: -8, scale: plan.popular ? 1.02 : 1.01 }}
              className={`
                relative rounded-2xl glass border p-6 sm:p-8 flex flex-col transition-all
                ${plan.popular
                  ? "border-accent/50 md:-mt-4 md:mb-0 glow-accent md:scale-[1.05] z-10"
                  : "border-border/30"
                }
              `}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-accent text-accent-foreground text-xs font-bold">
                  Most Popular
                </div>
              )}

              <div className="mb-6">
                <plan.icon className={`w-8 h-8 mb-3 ${plan.popular ? 'text-accent' : 'text-primary'}`} />
                <h3 className="font-display text-2xl font-bold">{plan.name}</h3>
                <p className="text-sm text-muted-foreground mt-1">{plan.description}</p>
              </div>

              <div className="mb-6">
                <span className={`font-display font-bold ${plan.price === "Available Soon" ? "text-2xl" : "text-4xl"}`}>
                  {plan.price}
                </span>
                {plan.period && <span className="text-muted-foreground text-sm">{plan.period}</span>}
              </div>



              <Link to={
                plan.cta === "Join Waitlist" ? `/waitlist?plan=${plan.name}` :
                  plan.cta === "Contact Sales" ? `/waitlist?plan=${plan.name}` :
                    (user ? "/studio" : "/login")
              }>
                <motion.button
                  whileHover={{ scale: 1.03, y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  className={`
                    w-full py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 relative overflow-hidden group
                    ${plan.popular
                      ? "btn-gradient text-white"
                      : "glass border border-primary/30 text-primary hover:bg-primary/5"
                    }
                  `}
                >
                  <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
                  {plan.cta}
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </motion.button>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Pricing;
