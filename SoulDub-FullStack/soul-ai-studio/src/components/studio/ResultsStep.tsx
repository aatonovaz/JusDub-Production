import { useState } from "react";
import { motion } from "framer-motion";
import { Download, CheckCircle, RotateCcw, Film } from "lucide-react";

interface Results {
  lseD?: number;
  lseC?: number;
  processingTime?: number;
  segmentsProcessed?: number;
  bgmStatus?: string;
  videoUrl?: string;
  audioUrl?: string;
}

interface Props {
  results?: Results;
  onReset: () => void;
}

const ResultsStep = ({ results, onReset }: Props) => {
  // Use backend URL for media (handle both relative and absolute URLs)
  const API_BASE = 'http://localhost:8000';
  const videoUrl = results?.videoUrl
    ? (results.videoUrl.startsWith('http') ? results.videoUrl : `${API_BASE}${results.videoUrl}`)
    : null;

  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownload = async (url: string, filename: string) => {
    try {
      setIsDownloading(true);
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
      window.open(url, '_blank');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="max-w-2xl mx-auto"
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

      {/* Video Preview — full width, respects native aspect ratio */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="rounded-2xl glass border border-border/30 p-4 mb-6"
      >
        <div className="flex items-center gap-2 mb-3">
          <Film className="w-5 h-5 text-primary" />
          <p className="font-medium text-sm">Dubbed Video</p>
        </div>
        <div className="w-full rounded-xl bg-black/50 overflow-hidden flex items-center justify-center">
          {videoUrl ? (
            <video
              controls
              className="w-full max-h-[70vh] object-contain"
              style={{ aspectRatio: 'auto' }}
            >
              <source src={videoUrl} type="video/mp4" />
              Your browser does not support the video tag.
            </video>
          ) : (
            <div className="h-48 flex items-center justify-center">
              <span className="text-xs text-muted-foreground">Video Preview</span>
            </div>
          )}
        </div>

        {/* Download button below video */}
        {videoUrl ? (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => handleDownload(videoUrl, 'dubbed_video.mp4')}
            disabled={isDownloading}
            className="w-full mt-4 py-3 rounded-xl btn-gradient text-white text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-70"
          >
            {isDownloading ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            {isDownloading ? 'Downloading...' : 'Download Video'}
          </motion.button>
        ) : (
          <button disabled className="w-full mt-4 py-3 rounded-xl bg-muted text-muted-foreground text-sm font-medium flex items-center justify-center gap-2 cursor-not-allowed">
            <Download className="w-4 h-4" /> Processing...
          </button>
        )}
      </motion.div>

      {/* Process Another */}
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
