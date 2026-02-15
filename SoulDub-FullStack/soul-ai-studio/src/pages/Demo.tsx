import { motion, AnimatePresence } from "framer-motion";
import { Play, Clock, Mic, Layers, ArrowRight, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const showcaseItems = [
  {
    title: "Tech Product Review",
    original: "English",
    dubbed: "Hindi (Delhi)",
    duration: "2m 30s",
    model: "High-Fidelity Neural v3",
    sync: "Neural Lip-Sync",
    thumbnail: "https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=800&auto=format&fit=crop&q=60",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
  },
  {
    title: "Online Course: JavaScript Basics",
    original: "English",
    dubbed: "Telugu (Formal)",
    duration: "3m 15s",
    model: "High-Fidelity Neural v3",
    sync: "Neural Lip-Sync",
    thumbnail: "https://images.unsplash.com/photo-1587620962725-abab7fe55159?w=800&auto=format&fit=crop&q=60",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
  },
  {
    title: "Travel Vlog: Kerala",
    original: "English",
    dubbed: "Malayalam (Kochi)",
    duration: "1m 45s",
    model: "Standard Neural v2",
    sync: "Audio Only",
    thumbnail: "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?w=800&auto=format&fit=crop&q=60",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
  },
  {
    title: "Corporate Training Module",
    original: "English",
    dubbed: "Tamil (Chennai)",
    duration: "5m 00s",
    model: "High-Fidelity Neural v3",
    sync: "Neural Lip-Sync",
    thumbnail: "https://images.unsplash.com/photo-1552664730-d307ca884978?w=800&auto=format&fit=crop&q=60",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
  },
  {
    title: "YouTube Tutorial: React",
    original: "English",
    dubbed: "Bengali (Kolkata)",
    duration: "4m 20s",
    model: "High-Fidelity Neural v3",
    sync: "Neural Lip-Sync",
    thumbnail: "https://images.unsplash.com/photo-1633356122544-f134324a6cee?w=800&auto=format&fit=crop&q=60",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4",
  },
  {
    title: "Documentary: Space Exploration",
    original: "English",
    dubbed: "Marathi (Pune)",
    duration: "6m 10s",
    model: "High-Fidelity Neural v3",
    sync: "Neural Lip-Sync",
    thumbnail: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800&auto=format&fit=crop&q=60",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4",
  },
];

const Demo = () => {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero */}
      <section className="pt-28 pb-16 px-4 sm:px-6 relative overflow-hidden">
        <div className="absolute inset-0 mesh-gradient opacity-50" />

        <div className="max-w-4xl mx-auto text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 glass rounded-full px-4 py-1.5 mb-6 text-xs font-medium text-muted-foreground"
          >
            <Sparkles className="w-3 h-3 text-accent" />
            Real results from our engine
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="font-display text-4xl sm:text-5xl md:text-6xl font-bold mb-4"
          >
            <span className="text-gradient-hero">Demo</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-lg text-muted-foreground max-w-xl mx-auto"
          >
            See the quality of our AI dubbing in action across different content types and languages
          </motion.p>
        </div>
      </section>

      {/* Gallery */}
      <section className="pb-20 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {showcaseItems.map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.1 }}
              whileHover={{ y: -8, scale: 1.02 }}
              onClick={() => alert("Available Soon")}
              className="rounded-2xl glass border border-border/30 overflow-hidden group cursor-pointer"
            >
              {/* Thumbnail */}
              <div className="h-48 relative flex items-center justify-center overflow-hidden">
                <img
                  src={item.thumbnail}
                  alt={item.title}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors duration-300" />
                <motion.div
                  whileHover={{ scale: 1.2 }}
                  className="w-14 h-14 rounded-full glass-strong flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Play className="w-6 h-6 text-primary ml-1" />
                </motion.div>

                {/* Overlay gradient */}
                <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>

              {/* Info */}
              <div className="p-5">
                <h3 className="font-display text-lg font-bold mb-2">{item.title}</h3>
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3">
                  <span className="glass px-2 py-1 rounded-lg">{item.original}</span>
                  <ArrowRight className="w-3 h-3 text-primary" />
                  <span className="glass px-2 py-1 rounded-lg text-primary">{item.dubbed}</span>
                </div>

                <div className="space-y-1.5 text-xs text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Clock className="w-3 h-3" /> Duration: {item.duration}
                  </div>
                  <div className="flex items-center gap-2">
                    <Mic className="w-3 h-3" /> Model: {item.model}
                  </div>
                  <div className="flex items-center gap-2">
                    <Layers className="w-3 h-3" /> Sync: {item.sync}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="text-center mt-12"
        >
          <Link to="/studio">
            <motion.button
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.98 }}
              className="px-8 py-3.5 rounded-xl btn-gradient text-white font-semibold inline-flex items-center gap-2 relative overflow-hidden group"
            >
              <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
              Try It Yourself <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </motion.button>
          </Link>
        </motion.div>
      </section>

      <Footer />
    </div>
  );
};

export default Demo;
