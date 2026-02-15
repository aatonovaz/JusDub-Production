import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Terminal, Loader2 } from "lucide-react";

const mockLogs = [
  { msg: "> Initializing neural dubbing pipeline...", type: "info", delay: 500 },
  { msg: "> Extracting audio stream from video...", type: "info", delay: 1200 },
  { msg: "  ├─ Audio codec: AAC, 48kHz stereo", type: "info", delay: 800 },
  { msg: "  └─ Duration: 2m 34s", type: "info", delay: 600 },
  { msg: "✓ Audio extraction complete", type: "success", delay: 1000 },
  { msg: "> Separating vocals from background elements...", type: "info", delay: 1500 },
  { msg: "  ├─ Vocal isolation confidence: 98.7%", type: "info", delay: 800 },
  { msg: "  └─ BGM preserved: Yes", type: "info", delay: 600 },
  { msg: "✓ Vocal separation complete", type: "success", delay: 1000 },
  { msg: "> Running Smart Context Translation engine...", type: "info", delay: 1500 },
  { msg: "  ├─ Detected idioms: 3", type: "info", delay: 700 },
  { msg: "  ├─ Cultural adaptations applied: 2", type: "info", delay: 700 },
  { msg: "  └─ Translation segments: 24", type: "info", delay: 600 },
  { msg: "✓ Translation complete", type: "success", delay: 1000 },
  { msg: "> Aligning timestamps with neural model...", type: "info", delay: 1200 },
  { msg: "  └─ Alignment accuracy: 99.2%", type: "info", delay: 800 },
  { msg: "✓ Timestamp alignment complete", type: "success", delay: 800 },
  { msg: "> Generating neural voice synthesis...", type: "info", delay: 2000 },
  { msg: "  ├─ Voice model: High-Fidelity Neural v3", type: "info", delay: 600 },
  { msg: "  └─ Emotion matching: Enabled", type: "info", delay: 600 },
  { msg: "✓ Voice synthesis complete", type: "success", delay: 1000 },
  { msg: "", type: "info", delay: 300 },
  { msg: "═══════════════════════════════════════", type: "info", delay: 200 },
  { msg: "✅ Pipeline complete! Ready for review.", type: "success", delay: 500 },
];

interface Props {
  onComplete: () => void;
  projectId?: string;
}

const ProcessingStep = ({ onComplete, projectId }: Props) => {
  const [logs, setLogs] = useState<{ msg: string; type: string }[]>([]);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let idx = 0;
    let timeout: NodeJS.Timeout;

    const addLog = () => {
      if (idx >= mockLogs.length) {
        setDone(true);
        setTimeout(onComplete, 1500);
        return;
      }

      const log = mockLogs[idx];
      setLogs((prev) => [...prev, { msg: log.msg, type: log.type }]);
      setProgress(((idx + 1) / mockLogs.length) * 100);
      idx++;
      timeout = setTimeout(addLog, log.delay);
    };

    timeout = setTimeout(addLog, 800);
    return () => clearTimeout(timeout);
  }, [onComplete]);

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
      <div className="mb-6">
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

      {/* Terminal */}
      <div className="rounded-2xl glass border border-border/30 overflow-hidden">
        {/* Terminal header */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-border/30 bg-[hsl(var(--glass-bg)/0.8)]">
          <div className="w-3 h-3 rounded-full bg-destructive/60" />
          <div className="w-3 h-3 rounded-full bg-yellow-500/60" />
          <div className="w-3 h-3 rounded-full bg-green-500/60" />
          <span className="ml-2 text-xs text-muted-foreground font-mono">syncliq-pipeline</span>
        </div>

        {/* Terminal body */}
        <div
          ref={containerRef}
          className="p-4 h-[350px] overflow-y-auto font-mono text-sm space-y-1 scroll-smooth"
          style={{ scrollbarWidth: 'thin' }}
        >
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
            Pipeline complete — moving to review...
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
