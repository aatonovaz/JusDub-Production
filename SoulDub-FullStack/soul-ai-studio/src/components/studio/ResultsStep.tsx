import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Download, CheckCircle, RotateCcw, Film, Volume2, BarChart3, Clock, Layers, Music } from "lucide-react";

interface Results {
  lseD?: number;
  lseC?: number;
  processingTime?: number;
  segmentsProcessed?: number;
  bgmStatus?: string;
  videoUrl?: string; // Add video URL
  audioUrl?: string; // Add audio URL
}

interface Props {
  results?: Results;
  onReset: () => void;
}

const CircularMeter = ({ value, max, label, target, unit }: { value: number; max: number; label: string; target: string; unit?: string }) => {
  const [animatedValue, setAnimatedValue] = useState(0);
  const radius = 45;
  const circumference = 2 * Math.PI * radius;
  const progress = (animatedValue / max) * circumference;

  useEffect(() => {
    const timer = setTimeout(() => setAnimatedValue(value), 300);
    return () => clearTimeout(timer);
  }, [value]);

  const getColor = () => {
    const ratio = value / max;
    if (label === "LSE-D") return ratio < 0.5 ? "#22c55e" : ratio < 0.75 ? "#eab308" : "#ef4444";
    return ratio > 0.6 ? "#22c55e" : ratio > 0.4 ? "#eab308" : "#ef4444";
  };

  const getBadge = () => {
    if (label === "LSE-D") return value < 1.5 ? "Excellent" : value < 2.5 ? "Good" : "Poor";
    return value > 6 ? "High" : value > 4 ? "Medium" : "Low";
  };

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-28 h-28">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r={radius} fill="none" stroke="hsl(var(--muted))" strokeWidth="6" />
          <motion.circle
            cx="50" cy="50" r={radius}
            fill="none"
            stroke={getColor()}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: circumference - progress }}
            transition={{ duration: 1.5, ease: "easeOut", delay: 0.5 }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold">{animatedValue.toFixed(1)}</span>
          {unit && <span className="text-[10px] text-muted-foreground">{unit}</span>}
        </div>
      </div>
      <p className="text-sm font-medium mt-2">{label}</p>
      <p className="text-[10px] text-muted-foreground">Target: {target}</p>
      <span className={`text-[10px] px-2 py-0.5 rounded-full mt-1 ${getBadge() === "Excellent" || getBadge() === "High" ? "bg-green-500/20 text-green-400" :
        getBadge() === "Good" || getBadge() === "Medium" ? "bg-yellow-500/20 text-yellow-400" :
          "bg-red-500/20 text-red-400"
        }`}>
        {getBadge()}
      </span>
    </div>
  );
};

const AnimatedCounter = ({ value, suffix }: { value: number; suffix?: string }) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let start = 0;
    const end = value;
    const duration = 1500;
    const increment = end / (duration / 16);
    const timer = setInterval(() => {
      start += increment;
      if (start >= end) {
        setCount(end);
        clearInterval(timer);
      } else {
        setCount(Math.floor(start));
      }
    }, 16);
    return () => clearInterval(timer);
  }, [value]);

  return <span>{count}{suffix}</span>;
};

const ResultsStep = ({ results, onReset }: Props) => {
  const lseD = results?.lseD || 1.2;
  const lseC = results?.lseC || 7.8;
  const processingTime = results?.processingTime || 45;
  const segmentsProcessed = results?.segmentsProcessed || 6;
  const bgmStatus = results?.bgmStatus || "Preserved";

  // Use backend URL for media (handle both relative and absolute URLs)
  const API_BASE = 'http://localhost:8000';
  const videoUrl = results?.videoUrl
    ? (results.videoUrl.startsWith('http') ? results.videoUrl : `${API_BASE}${results.videoUrl}`)
    : null;
  const audioUrl = results?.audioUrl
    ? (results.audioUrl.startsWith('http') ? results.audioUrl : `${API_BASE}${results.audioUrl}`)
    : null;

  const [isDownloading, setIsDownloading] = useState<string | null>(null);

  const handleDownload = async (url: string, filename: string) => {
    try {
      setIsDownloading(filename);
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (error) {
      console.error("Download failed:", error);
      // Fallback: try direct navigation
      window.open(url, '_blank');
    } finally {
      setIsDownloading(null);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="max-w-3xl mx-auto"
    >
      {/* Success header */}
      <div className="text-center mb-8">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", delay: 0.2 }}
          className="w-20 h-20 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4"
        >
          <motion.div
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", delay: 0.5 }}
          >
            <CheckCircle className="w-10 h-10 text-green-400" />
          </motion.div>
        </motion.div>
        <h2 className="font-display text-3xl font-bold mb-2">Dubbing Complete!</h2>
        <p className="text-muted-foreground">Your video has been successfully transformed</p>
      </div>

      {/* Preview placeholders */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
          className="rounded-2xl glass border border-border/30 p-6 flex flex-col items-center gap-3"
        >
          <Film className="w-8 h-8 text-primary" />
          <p className="font-medium text-sm">Dubbed Video</p>
          <div className="w-full h-48 rounded-xl bg-muted/30 flex items-center justify-center overflow-hidden">
            {videoUrl ? (
              <video controls className="w-full h-full object-cover">
                <source src={videoUrl} type="video/mp4" />
                Your browser does not support the video tag.
              </video>
            ) : (
              <span className="text-xs text-muted-foreground">Video Preview</span>
            )}
          </div>
          {videoUrl ? (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => handleDownload(videoUrl, 'dubbed_video.mp4')}
              disabled={isDownloading === 'dubbed_video.mp4'}
              className="w-full py-2.5 rounded-xl btn-gradient text-white text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-70"
            >
              {isDownloading === 'dubbed_video.mp4' ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              {isDownloading === 'dubbed_video.mp4' ? 'Downloading...' : 'Download Video'}
            </motion.button>
          ) : (
            <button disabled className="w-full py-2.5 rounded-xl bg-muted text-muted-foreground text-sm font-medium flex items-center justify-center gap-2 cursor-not-allowed">
              <Download className="w-4 h-4" /> Processing...
            </button>
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.4 }}
          className="rounded-2xl glass border border-border/30 p-6 flex flex-col items-center gap-3"
        >
          <Volume2 className="w-8 h-8 text-accent" />
          <p className="font-medium text-sm">Audio Track</p>
          <div className="w-full h-48 rounded-xl bg-muted/30 flex items-center justify-center gap-[2px] relative overflow-hidden">
            {audioUrl ? (
              <audio controls className="w-full px-4 absolute bottom-4">
                <source src={audioUrl} type="audio/wav" />
              </audio>
            ) : null}
            {Array.from({ length: 30 }).map((_, i) => (
              <motion.div
                key={i}
                className="w-1 bg-accent/40 rounded-full mb-8"
                animate={{ height: [4, Math.random() * 24 + 4, 4] }}
                transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.05 }}
              />
            ))}
          </div>
          {audioUrl ? (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => handleDownload(audioUrl, 'dubbed_audio.mp3')}
              disabled={isDownloading === 'dubbed_audio.mp3'}
              className="w-full py-2.5 rounded-xl glass border border-accent/40 text-accent text-sm font-medium flex items-center justify-center gap-2 hover:bg-accent/5 disabled:opacity-70"
            >
              {isDownloading === 'dubbed_audio.mp3' ? (
                <div className="w-4 h-4 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              {isDownloading === 'dubbed_audio.mp3' ? 'Downloading...' : 'Download Audio'}
            </motion.button>
          ) : (
            <button disabled className="w-full py-2.5 rounded-xl bg-muted text-muted-foreground text-sm font-medium flex items-center justify-center gap-2 cursor-not-allowed">
              <Download className="w-4 h-4" /> Processing...
            </button>
          )}
        </motion.div>
      </div>

      {/* Sync Quality Report */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="rounded-2xl glass border border-border/30 p-6 mb-6"
      >
        <h3 className="font-display text-lg font-bold mb-6 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-primary" /> Sync Quality Report
        </h3>

        <div className="flex justify-center gap-12 mb-6">
          <CircularMeter value={lseD} max={3} label="LSE-D" target="< 1.5" />
          <CircularMeter value={lseC} max={10} label="LSE-C" target="> 6.0" />
        </div>
      </motion.div>

      {/* Processing Stats */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="grid grid-cols-3 gap-4 mb-8"
      >
        {[
          { icon: Clock, label: "Processing Time", value: processingTime, suffix: "s" },
          { icon: Layers, label: "Segments", value: segmentsProcessed, suffix: "" },
          { icon: Music, label: "BGM", value: bgmStatus },
        ].map((stat, i) => (
          <div key={i} className="rounded-xl glass border border-border/30 p-4 text-center">
            <stat.icon className="w-5 h-5 text-primary mx-auto mb-2" />
            <p className="text-lg font-bold">
              {typeof stat.value === 'number' ? (
                <AnimatedCounter value={stat.value} suffix={stat.suffix} />
              ) : stat.value}
            </p>
            <p className="text-xs text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </motion.div>

      {/* Actions */}
      <motion.button
        whileHover={{ scale: 1.02, y: -2 }}
        whileTap={{ scale: 0.98 }}
        onClick={onReset}
        className="w-full py-3.5 rounded-xl glass border border-primary/40 text-primary font-semibold flex items-center justify-center gap-2 hover:bg-primary/5 transition-all"
      >
        <RotateCcw className="w-4 h-4" /> Process Another Video
      </motion.button>
    </motion.div>
  );
};

export default ResultsStep;
