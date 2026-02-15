import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, X, FileVideo, CloudUpload, AlertCircle } from "lucide-react";

interface Props {
  onNext: (file: File | null) => void;
  onSimulate: () => void;
}

const UploadStep = ({ onNext, onSimulate }: Props) => {
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState("");

  const allowedTypes = ['video/mp4', 'video/avi', 'video/quicktime', 'video/x-matroska', 'video/webm'];
  const allowedExtensions = ['.mp4', '.avi', '.mov', '.mkv', '.webm'];

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) validateAndSetFile(droppedFile);
  }, []);

  const validateAndSetFile = (f: File) => {
    setError("");
    const ext = '.' + f.name.split('.').pop()?.toLowerCase();
    if (!allowedTypes.includes(f.type) && !allowedExtensions.includes(ext)) {
      setError("Invalid file type. Allowed: MP4, AVI, MOV, MKV, WebM");
      return;
    }
    if (f.size > 500 * 1024 * 1024) {
      setError("File too large. Maximum size: 500MB");
      return;
    }
    setFile(f);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) validateAndSetFile(e.target.files[0]);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="max-w-2xl mx-auto"
    >
      <div className="text-center mb-8">
        <motion.h2
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-display text-3xl font-bold mb-2"
        >
          Upload Your Video
        </motion.h2>
        <p className="text-muted-foreground">Drag and drop or click to select a video file</p>
      </div>

      {/* Drop Zone */}
      <motion.div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        whileHover={{ scale: 1.01 }}
        className={`
          relative rounded-2xl border-2 border-dashed p-12 text-center cursor-pointer transition-all duration-300
          ${dragOver
            ? "border-primary bg-primary/5 glow-primary"
            : file
              ? "border-accent/50 bg-accent/5"
              : "border-border/50 hover:border-primary/30 hover:bg-primary/5"
          }
        `}
        onClick={() => document.getElementById('file-input')?.click()}
      >
        <input
          id="file-input"
          type="file"
          accept=".mp4,.avi,.mov,.mkv,.webm"
          onChange={handleFileInput}
          className="hidden"
        />

        <AnimatePresence mode="wait">
          {file ? (
            <motion.div
              key="file"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              className="flex flex-col items-center gap-4"
            >
              <div className="w-16 h-16 rounded-2xl glass flex items-center justify-center">
                <FileVideo className="w-8 h-8 text-accent" />
              </div>
              <div>
                <p className="font-medium text-foreground">{file.name}</p>
                <p className="text-sm text-muted-foreground">{formatSize(file.size)}</p>
              </div>
              <button
                onClick={(e) => { e.stopPropagation(); setFile(null); }}
                className="text-xs text-muted-foreground hover:text-destructive flex items-center gap-1 transition-colors"
              >
                <X className="w-3 h-3" /> Remove
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="upload"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              className="flex flex-col items-center gap-4"
            >
              <motion.div
                animate={{ y: [0, -8, 0] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="w-16 h-16 rounded-2xl glass flex items-center justify-center"
              >
                <CloudUpload className="w-8 h-8 text-primary" />
              </motion.div>
              <div>
                <p className="font-medium text-foreground mb-1">Drop your video here</p>
                <p className="text-sm text-muted-foreground">MP4, AVI, MOV, MKV, WebM — up to 500MB</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Glow corners */}
        <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-primary/40 rounded-tl-2xl" />
        <div className="absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2 border-primary/40 rounded-tr-2xl" />
        <div className="absolute bottom-0 left-0 w-8 h-8 border-b-2 border-l-2 border-primary/40 rounded-bl-2xl" />
        <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-primary/40 rounded-br-2xl" />
      </motion.div>

      {error && (
        <motion.div
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-sm flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {error}
        </motion.div>
      )}

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-4 mt-8">
        <motion.button
          whileHover={{ scale: 1.02, y: -2 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onNext(file)}
          disabled={!file}
          className="flex-1 py-3.5 rounded-xl btn-gradient text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-30 disabled:cursor-not-allowed relative overflow-hidden group"
        >
          <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
          <Upload className="w-4 h-4" />
          Continue to Configuration
        </motion.button>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={onSimulate}
          className="px-6 py-3.5 rounded-xl glass border border-border/50 text-muted-foreground hover:text-foreground hover:border-primary/30 transition-all text-sm font-medium"
        >
          Simulate (Debug)
        </motion.button>
      </div>
    </motion.div>
  );
};

export default UploadStep;
