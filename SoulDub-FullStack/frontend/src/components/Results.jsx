import { motion } from 'framer-motion'
import { CheckCircle, Download, RotateCcw, Video, Music } from 'lucide-react'

export default function Results({ status, onReset }) {
  if (!status) return null

  const handleDownload = (url, filename) => {
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="max-w-4xl mx-auto"
    >
      <div className="card">
        {/* Success Header */}
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", duration: 0.6 }}
            className="inline-block mb-4"
          >
            <div className="bg-green-500/20 p-4 rounded-full">
              <CheckCircle className="w-16 h-16 text-green-400" />
            </div>
          </motion.div>
          <h2 className="text-3xl font-bold mb-2">Dubbing Complete!</h2>
          <p className="text-gray-400">Your video has been successfully dubbed</p>
        </div>

        {/* Video Preview */}
        {status.video_url && (
          <div className="mb-6">
            <label className="block text-sm font-medium mb-3 flex items-center gap-2">
              <Video className="w-4 h-4" />
              Dubbed Video
            </label>
            <div className="glass rounded-xl overflow-hidden">
              <video
                src={status.video_url}
                controls
                className="w-full"
              />
            </div>
          </div>
        )}

        {/* Audio Preview */}
        {status.audio_url && (
          <div className="mb-6">
            <label className="block text-sm font-medium mb-3 flex items-center gap-2">
              <Music className="w-4 h-4" />
              Audio Track
            </label>
            <div className="glass rounded-xl p-4">
              <audio
                src={status.audio_url}
                controls
                className="w-full"
              />
            </div>
          </div>
        )}

        {/* Download Buttons */}
        <div className="grid md:grid-cols-2 gap-4 mb-6">
          {status.video_url && (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => handleDownload(status.video_url, 'dubbed_video.mp4')}
              className="btn-primary flex items-center justify-center gap-2"
            >
              <Download className="w-5 h-5" />
              Download Video
            </motion.button>
          )}
          
          {status.audio_url && (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => handleDownload(status.audio_url, 'dubbed_audio.wav')}
              className="btn-secondary flex items-center justify-center gap-2"
            >
              <Download className="w-5 h-5" />
              Download Audio
            </motion.button>
          )}
        </div>

        {/* Stats */}
        {status.metadata && (
          <div className="glass rounded-lg p-4 mb-6">
            <h3 className="font-semibold mb-3">Processing Details</h3>
            <div className="grid md:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-400">Language</p>
                <p className="font-medium">{status.metadata.target_language}</p>
              </div>
              <div>
                <p className="text-gray-400">Dialect</p>
                <p className="font-medium">{status.metadata.dialect}</p>
              </div>
              <div>
                <p className="text-gray-400">Segments Processed</p>
                <p className="font-medium">{status.metadata.segments_count || 'N/A'}</p>
              </div>
              <div>
                <p className="text-gray-400">BGM Preserved</p>
                <p className="font-medium">{status.metadata.preserve_bgm ? 'Yes' : 'No'}</p>
              </div>
            </div>
          </div>
        )}

        {/* Reset Button */}
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={onReset}
          className="btn-secondary w-full flex items-center justify-center gap-2"
        >
          <RotateCcw className="w-5 h-5" />
          Process Another Video
        </motion.button>
      </div>
    </motion.div>
  )
}
