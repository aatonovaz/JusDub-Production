import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Edit2, Save, RotateCcw, CheckCircle, AlertCircle } from 'lucide-react'
import { getTranslation, updateTranslation } from '../api'

export default function TranslationReview({ jobId, onContinue }) {
  const [translation, setTranslation] = useState(null)
  const [segments, setSegments] = useState([])
  const [editingId, setEditingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    loadTranslation()
  }, [jobId])

  const loadTranslation = async () => {
    try {
      setLoading(true)
      const data = await getTranslation(jobId)
      setTranslation(data)
      setSegments(data.segments)
      setError(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleEdit = (segmentId) => {
    setEditingId(segmentId)
  }

  const handleSaveSegment = (segmentId) => {
    setEditingId(null)
  }

  const handleTextChange = (segmentId, newText) => {
    setSegments(segments.map(seg => 
      seg.chunk_id === segmentId 
        ? { ...seg, translated_text: newText }
        : seg
    ))
  }

  const handleReset = () => {
    setSegments(translation.segments)
    setEditingId(null)
  }

  const handleSubmit = async () => {
    try {
      setSaving(true)
      await updateTranslation(jobId, segments)
      onContinue()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="max-w-4xl mx-auto card text-center"
      >
        <div className="animate-spin w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4" />
        <p>Loading translation...</p>
      </motion.div>
    )
  }

  if (error) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="max-w-4xl mx-auto card"
      >
        <div className="flex items-center gap-3 text-red-400 mb-4">
          <AlertCircle className="w-6 h-6" />
          <h3 className="text-xl font-bold">Error Loading Translation</h3>
        </div>
        <p className="text-gray-300">{error}</p>
        <button onClick={loadTranslation} className="btn-primary mt-4">
          Retry
        </button>
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-6xl mx-auto"
    >
      <div className="card">
        {/* Header */}
        <div className="mb-6">
          <h2 className="text-3xl font-bold mb-2 flex items-center gap-3">
            <Edit2 className="w-8 h-8 text-blue-400" />
            Review & Edit Translation
          </h2>
          <p className="text-gray-400">
            Review the translated segments below. Click on any text to edit it.
          </p>
        </div>

        {/* Metadata */}
        {translation?.metadata && (
          <div className="glass rounded-lg p-4 mb-6">
            <div className="grid md:grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-gray-400">Language</p>
                <p className="font-medium">{translation.metadata.target_language}</p>
              </div>
              <div>
                <p className="text-gray-400">Dialect</p>
                <p className="font-medium">{translation.metadata.dialect}</p>
              </div>
              <div>
                <p className="text-gray-400">Total Segments</p>
                <p className="font-medium">{translation.metadata.total_segments}</p>
              </div>
            </div>
          </div>
        )}

        {/* Segments List */}
        <div className="space-y-4 mb-6 max-h-[500px] overflow-y-auto pr-2">
          {segments.map((segment, index) => (
            <motion.div
              key={segment.chunk_id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
              className="glass rounded-lg p-4"
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono bg-blue-500/20 px-2 py-1 rounded">
                    #{segment.chunk_id}
                  </span>
                  <span className="text-xs text-gray-400">
                    {segment.start_time.toFixed(2)}s - {segment.end_time.toFixed(2)}s
                  </span>
                </div>
                {editingId === segment.chunk_id ? (
                  <button
                    onClick={() => handleSaveSegment(segment.chunk_id)}
                    className="text-green-400 hover:text-green-300 transition-colors"
                  >
                    <Save className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    onClick={() => handleEdit(segment.chunk_id)}
                    className="text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Original Text */}
              <div className="mb-3">
                <p className="text-xs text-gray-500 mb-1">Original:</p>
                <p className="text-sm text-gray-300">{segment.original_text}</p>
              </div>

              {/* Translated Text */}
              <div>
                <p className="text-xs text-gray-500 mb-1">Translation:</p>
                {editingId === segment.chunk_id ? (
                  <textarea
                    value={segment.translated_text}
                    onChange={(e) => handleTextChange(segment.chunk_id, e.target.value)}
                    className="input-field w-full min-h-[80px] resize-y"
                    autoFocus
                  />
                ) : (
                  <p className="text-white font-medium">{segment.translated_text}</p>
                )}
              </div>
            </motion.div>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-4">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleReset}
            className="btn-secondary flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-5 h-5" />
            Reset Changes
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleSubmit}
            disabled={saving}
            className="btn-primary flex-1 flex items-center justify-center gap-2"
          >
            {saving ? (
              <>
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  className="w-5 h-5 border-2 border-white border-t-transparent rounded-full"
                />
                Saving & Processing...
              </>
            ) : (
              <>
                <CheckCircle className="w-5 h-5" />
                Approve & Continue Processing
              </>
            )}
          </motion.button>
        </div>
      </div>
    </motion.div>
  )
}
