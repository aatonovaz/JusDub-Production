import { motion } from 'framer-motion'
import { Loader2, CheckCircle, XCircle } from 'lucide-react'

export default function ProcessingStatus({ status }) {
  if (!status) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="max-w-2xl mx-auto card text-center"
      >
        <Loader2 className="w-16 h-16 mx-auto mb-4 animate-spin text-blue-400" />
        <h2 className="text-2xl font-bold mb-2">Preparing the Magic...</h2>
        <p className="text-gray-400">Gathering the elements for transformation</p>
      </motion.div>
    )
  }

  const progress = status.progress * 100

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="max-w-2xl mx-auto"
    >
      <div className="card">
        <div className="text-center mb-8">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
            className="inline-block mb-4"
          >
            <Loader2 className="w-16 h-16 text-blue-400" />
          </motion.div>
          <h2 className="text-3xl font-bold mb-2">✨ Weaving the Magic</h2>
          <p className="text-gray-400">{status.message}</p>
        </div>

        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex justify-between text-sm mb-2">
            <span className="text-gray-400">Progress</span>
            <span className="font-semibold">{progress.toFixed(0)}%</span>
          </div>
          <div className="h-3 bg-gray-700 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.5 }}
              className="h-full bg-gradient-to-r from-blue-500 to-purple-600 rounded-full"
            />
          </div>
        </div>

        {/* Processing Steps */}
        <div className="space-y-3">
          {[
            { label: '🎵 Capturing the essence', threshold: 0.2 },
            { label: '✨ Transforming across languages', threshold: 0.4 },
            { label: '🎭 Breathing life into words', threshold: 0.7 },
            { label: '🎬 Crafting the final masterpiece', threshold: 0.9 },
          ].map((step, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              className="flex items-center gap-3 glass rounded-lg p-3"
            >
              {status.progress >= step.threshold ? (
                <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0" />
              ) : (
                <div className="w-5 h-5 border-2 border-gray-600 rounded-full flex-shrink-0" />
              )}
              <span className={status.progress >= step.threshold ? 'text-white' : 'text-gray-400'}>
                {step.label}
              </span>
            </motion.div>
          ))}
        </div>

        {/* Metadata */}
        {status.metadata && (
          <div className="mt-6 p-4 glass rounded-lg">
            <h3 className="font-semibold mb-2">✨ Transformation Details</h3>
            <div className="text-sm text-gray-300 space-y-1">
              <p>Target Language: {status.metadata.target_language}</p>
              <p>Voice Style: {status.metadata.dialect}</p>
              <p>Music: {status.metadata.preserve_bgm ? '🎵 Preserved' : '🔇 Removed'}</p>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  )
}
