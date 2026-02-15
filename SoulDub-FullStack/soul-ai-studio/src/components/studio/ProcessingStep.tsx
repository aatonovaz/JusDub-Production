import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Terminal, Loader2, Coffee } from "lucide-react";
import { api } from "@/services/api";

interface Props {
  onComplete: () => void;
  projectId?: string;
}

const funMessages = [
  "🧠 Teaching our AI to pronounce 'Thiruvananthapuram' correctly...",
  "⚡ Spinning up GPUs that cost more than your rent...",
  "🎙️ Cloning voices... ethically, we promise.",
  "🔬 Running 47 neural networks. Your laptop could never.",
  "🎭 Training speech models on 10,000 hours of data... yours is next.",
  "🧪 Converting phonemes to mel-spectrograms. Yes, that's a real thing.",
  "🌍 Translating context, not just words. Google Translate is shaking.",
  "🎵 Separating vocals from BGM with surgical precision...",
  "⏱️ This would take a human translator 3 days. We do it in minutes.",
  "🤖 Our model has 1.5B parameters. It's basically overqualified for this.",
  "🎬 Aligning lip movements frame by frame. 30fps of pure dedication.",
  "🔊 Generating speech that doesn't sound like a GPS from 2005...",
  "📊 Processing audio at 24kHz. Your ears can't even tell the difference.",
  "🧬 Matching vocal timbre, pitch, and emotion. No pressure.",
  "💡 Fun fact: This pipeline has more stages than a rocket launch.",
  "🎤 Voice cloning accuracy: 95%. That last 5% is called 'personality'.",
  "🔥 Our TTS model generates audio 100x faster than real-time. You're welcome.",
  "🎯 Syncing lips to audio with <2px error. Perfectionism has a cost.",
  "☕ If you're bored, imagine explaining this tech stack at a dinner party.",
  "🛸 Running inference on Modal's cloud GPUs. Somewhere, a data center is warming up.",
];

const ProcessingStep = ({ onComplete, projectId }: Props) => {
  const [logs, setLogs] = useState<{ msg: string; type: string }[]>([]);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const [funMsgIndex, setFunMsgIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  // Rotate fun messages every 4 seconds
  useEffect(() => {
    if (done) return;
    const interval = setInterval(() => {
      setFunMsgIndex(prev => (prev + 1) % funMessages.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [done]);

  // Simulated upload progress while waiting for projectId
  useEffect(() => {
    if (projectId) return; // Real polling takes over

    const uploadMessages = [
      { msg: "> Uploading video to server...", delay: 300 },
      { msg: "> Analyzing video format and codec...", delay: 2000 },
      { msg: "> Preparing neural pipeline...", delay: 4000 },
      { msg: "> Initializing AI models...", delay: 6000 },
    ];

    const timers: NodeJS.Timeout[] = [];

    // Add upload log messages at intervals
    uploadMessages.forEach(({ msg, delay }) => {
      timers.push(setTimeout(() => {
        setLogs(prev => {
          const lastLog = prev[prev.length - 1];
          if (!lastLog || lastLog.msg !== msg) {
            return [...prev, { msg, type: 'info' }];
          }
          return prev;
        });
      }, delay));
    });

    // Animate progress from 0 to ~15% during upload
    let simProgress = 0;
    const progressTimer = setInterval(() => {
      simProgress += 0.3;
      if (simProgress > 15) simProgress = 15;
      setProgress(Math.round(simProgress));
    }, 300);

    return () => {
      timers.forEach(t => clearTimeout(t));
      clearInterval(progressTimer);
    };
  }, [projectId]);

  useEffect(() => {
    if (!projectId) return;

    const pollStatus = async () => {
      try {
        const status = await api.getJobStatus(projectId);

        // Update progress — ensure it never goes backwards from simulated progress
        const backendProgress = Math.round(status.progress * 100);
        setProgress(prev => Math.max(prev, backendProgress));

        // Add log if message changed or it's new
        setLogs(prev => {
          const lastLog = prev[prev.length - 1];
          if (!lastLog || lastLog.msg !== status.message) {
            return [...prev, { msg: `> ${status.message}`, type: 'info' }];
          }
          return prev;
        });

        if (status.status === 'completed' || status.status === 'downloaded') {
          setDone(true);
          setProgress(100);
          setLogs(prev => [...prev, { msg: "✅ Processing complete!", type: 'success' }]);

          if (pollingRef.current) clearTimeout(pollingRef.current);
          setTimeout(onComplete, 1500);
        } else if (status.status === 'failed') {
          setLogs(prev => [...prev, { msg: `❌ Error: ${status.error || 'Unknown error'}`, type: 'error' }]);
          if (pollingRef.current) clearTimeout(pollingRef.current);
        } else if (status.status === 'awaiting_review') {
          // If HITL, we might consider it 'done' for this step to move to review
          setDone(true);
          if (pollingRef.current) clearTimeout(pollingRef.current);
          setTimeout(onComplete, 1000); // onComplete triggers transition to next step (Review)
        } else {
          pollingRef.current = setTimeout(pollStatus, 2000);
        }
      } catch (err) {
        console.error("Polling error:", err);
        setLogs(prev => [...prev, { msg: "⚠️ Connection issue... retrying", type: 'warning' }]);
        pollingRef.current = setTimeout(pollStatus, 5000);
      }
    };

    pollStatus();

    return () => {
      if (pollingRef.current) clearTimeout(pollingRef.current);
    };
  }, [projectId, onComplete]);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="max-w-3xl mx-auto"
    >
      <div className="text-center mb-6">
        <h2 className="font-display text-3xl font-bold mb-2 flex items-center justify-center gap-3">
          <Terminal className="w-7 h-7 text-primary" />
          Processing Pipeline
        </h2>
        <p className="text-muted-foreground text-sm">Your video is being transformed by our neural engine</p>
      </div>

      {/* Progress bar */}
      <div className="mb-4">
        <div className="flex justify-between text-xs text-muted-foreground mb-2">
          <span>Progress</span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="h-2 rounded-full bg-muted overflow-hidden">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-primary via-accent to-primary"
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>
      </div>

      {/* Fun rotating message */}
      {!done && (
        <div className="mb-4 rounded-xl glass border border-primary/20 px-4 py-3 flex items-center gap-3 overflow-hidden">
          <Coffee className="w-4 h-4 text-primary flex-shrink-0" />
          <AnimatePresence mode="wait">
            <motion.p
              key={funMsgIndex}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="text-sm text-muted-foreground italic"
            >
              {funMessages[funMsgIndex]}
            </motion.p>
          </AnimatePresence>
        </div>
      )}

      {/* Terminal */}
      <div className="rounded-2xl glass border border-border/30 overflow-hidden">
        {/* Terminal header */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-border/30 bg-[hsl(var(--glass-bg)/0.8)]">
          <div className="w-3 h-3 rounded-full bg-destructive/60" />
          <div className="w-3 h-3 rounded-full bg-yellow-500/60" />
          <div className="w-3 h-3 rounded-full bg-green-500/60" />
          <span className="ml-2 text-xs text-muted-foreground font-mono">jusdub-pipeline</span>
        </div>

        {/* Terminal body */}
        <div
          ref={containerRef}
          className="p-4 h-[350px] overflow-y-auto font-mono text-sm space-y-1 scroll-smooth"
          style={{ scrollbarWidth: 'thin' }}
        >
          {logs.length === 0 && (
            <div className="text-muted-foreground animate-pulse">Initializing neural pipeline...</div>
          )}
          {logs.map((log, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className={`
                ${log.type === 'success' ? 'text-green-400' : ''}
                ${log.type === 'error' ? 'text-red-400' : ''}
                ${log.type === 'warning' ? 'text-yellow-400' : ''}
                ${log.type === 'info' ? 'text-muted-foreground' : ''}
              `}
            >
              {log.msg}
            </motion.div>
          ))}

          {/* Blinking cursor */}
          {!done && (
            <motion.span
              animate={{ opacity: [1, 0, 1] }}
              transition={{ duration: 1, repeat: Infinity }}
              className="inline-block w-2 h-4 bg-primary ml-1"
            />
          )}
        </div>
      </div>

      {/* Status */}
      <div className="mt-4 flex items-center justify-center gap-2 text-sm">
        {done ? (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="text-green-400 flex items-center gap-2"
          >
            <span className="w-2 h-2 rounded-full bg-green-400" />
            Pipeline complete — moving to next step...
          </motion.span>
        ) : (
          <span className="text-muted-foreground flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Processing...
          </span>
        )}
      </div>
    </motion.div>
  );
};

export default ProcessingStep;

