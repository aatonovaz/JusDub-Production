import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Upload, Video, Globe, Music, Sparkles, Edit2, Bug, Scan } from 'lucide-react'
import { getLanguages } from '../api'

export default function VideoUpload({ onSubmit, onSimulate }) {
  const [video, setVideo] = useState(null)
  const [videoPreview, setVideoPreview] = useState(null)
  const [targetLanguage, setTargetLanguage] = useState('Hindi')
  const [dialect, setDialect] = useState('Delhi Hindi')
  const [preserveBgm, setPreserveBgm] = useState(true)
  const [hitlMode, setHitlMode] = useState(false)
  const [enableLipSync, setEnableLipSync] = useState(false)
  const [loading, setLoading] = useState(false)
  const [languages, setLanguages] = useState([])
  const [dialects, setDialects] = useState({})

  useEffect(() => {
    loadLanguages()
  }, [])

  useEffect(() => {
    if (dialects[targetLanguage]) {
      setDialect(dialects[targetLanguage][0])
    }
  }, [targetLanguage, dialects])

  const loadLanguages = async () => {
    try {
      const data = await getLanguages()
      setLanguages(data.languages)
      setDialects(data.dialects)
    } catch (err) {
      console.error('Failed to load languages:', err)
    }
  }

  const handleVideoChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      setVideo(file)
      setVideoPreview(URL.createObjectURL(file))
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!video) {
      console.error('No video selected')
      return
    }

    setLoading(true)
    console.log('Starting video submission...', {
      video: video.name,
      targetLanguage,
      dialect,
      preserveBgm,
      hitlMode
    })

    try {
      const formData = new FormData()
      formData.append('video', video)
      formData.append('target_language', targetLanguage)
      formData.append('dialect', dialect)
      formData.append('preserve_bgm', preserveBgm.toString())
      formData.append('hitl_mode', hitlMode.toString())
      formData.append('enable_lip_sync', enableLipSync.toString())

      console.log('FormData prepared, calling onSubmit...')
      await onSubmit(formData)
      console.log('onSubmit completed successfully')
    } catch (error) {
      console.error('Error in handleSubmit:', error)
      throw error
    } finally {
      setLoading(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="max-w-4xl mx-auto"
    >
      <div className="card">
        <h2 className="text-3xl font-bold mb-6 flex items-center gap-3">
          <Video className="w-8 h-8 text-blue-400" />
          Upload Video
        </h2>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Video Upload */}
          <div>
            <label className="block text-sm font-medium mb-3">Video File</label>
            <div className="relative">
              <input
                type="file"
                accept="video/*"
                onChange={handleVideoChange}
                className="hidden"
                id="video-upload"
                required
              />
              <label
                htmlFor="video-upload"
                className="glass border-2 border-dashed border-white/30 rounded-xl p-8 cursor-pointer hover:border-blue-400 transition-all flex flex-col items-center justify-center gap-4"
              >
                {videoPreview ? (
                  <div className="w-full">
                    <video
                      src={videoPreview}
                      controls
                      className="w-full rounded-lg mb-2"
                    />
                    <p className="text-sm text-center text-gray-300">
                      {video.name}
                    </p>
                  </div>
                ) : (
                  <>
                    <Upload className="w-12 h-12 text-blue-400" />
                    <div className="text-center">
                      <p className="text-lg font-medium">Drop video here or click to browse</p>
                      <p className="text-sm text-gray-400 mt-1">
                        Supports MP4, AVI, MOV, MKV
                      </p>
                    </div>
                  </>
                )}
              </label>
            </div>
          </div>

          {/* Language Selection */}
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                <Globe className="w-4 h-4" />
                Target Language
              </label>
              <select
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value)}
                className="input-field"
              >
                {languages.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                Dialect/Style
              </label>
              <select
                value={dialect}
                onChange={(e) => setDialect(e.target.value)}
                className="input-field"
              >
                {(dialects[targetLanguage] || []).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Options */}
          <div className="space-y-3">
            {/* BGM Toggle */}
            <div className="glass rounded-lg p-4">
              <label className="flex items-center justify-between cursor-pointer">
                <div className="flex items-center gap-3">
                  <Music className="w-5 h-5 text-purple-400" />
                  <div>
                    <p className="font-medium">Keep the Music Alive</p>
                    <p className="text-sm text-gray-400">
                      Preserve the soul of your soundtrack
                    </p>
                  </div>
                </div>
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={preserveBgm}
                    onChange={(e) => setPreserveBgm(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-14 h-7 bg-gray-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-800 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[4px] after:bg-white after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-blue-600"></div>
                </div>
              </label>
            </div>

            {/* HITL Mode Toggle */}
            <div className="glass rounded-lg p-4">
              <label className="flex items-center justify-between cursor-pointer">
                <div className="flex items-center gap-3">
                  <Edit2 className="w-5 h-5 text-green-400" />
                  <div>
                    <p className="font-medium">Review Before Magic</p>
                    <p className="text-sm text-gray-400">
                      Perfect your transformation before the final spell
                    </p>
                  </div>
                </div>
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={hitlMode}
                    onChange={(e) => setHitlMode(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-14 h-7 bg-gray-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-800 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[4px] after:bg-white after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-green-600"></div>
                </div>
              </label>
            </div>

            {/* Lip-Sync Toggle */}
            <div className="glass rounded-lg p-4">
              <label className="flex items-center justify-between cursor-pointer">
                <div className="flex items-center gap-3">
                  <Scan className="w-5 h-5 text-cyan-400" />
                  <div>
                    <p className="font-medium">Sync the Lips</p>
                    <p className="text-sm text-gray-400">
                      AI-powered lip-sync for perfect mouth movements
                    </p>
                  </div>
                </div>
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={enableLipSync}
                    onChange={(e) => setEnableLipSync(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-14 h-7 bg-gray-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-cyan-800 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[4px] after:bg-white after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-cyan-600"></div>
                </div>
              </label>
            </div>
          </div>

          {/* Submit Button */}
          <motion.button
            type="submit"
            disabled={loading || !video}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="btn-primary w-full flex items-center justify-center gap-2 text-lg"
          >
            {loading ? (
              <>
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  className="w-5 h-5 border-2 border-white border-t-transparent rounded-full"
                />
                Starting...
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                Begin Transformation
              </>
            )}
          </motion.button>

          {/* Simulate Debug Button */}
          {onSimulate && (
            <motion.button
              type="button"
              onClick={onSimulate}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="w-full mt-3 py-3 px-6 rounded-xl flex items-center justify-center gap-2 text-sm border border-orange-500/50 text-orange-400 hover:bg-orange-500/10 transition-all"
            >
              <Bug className="w-4 h-4" />
              Simulate (Debug Mode)
            </motion.button>
          )}
        </form>
      </div>
    </motion.div>
  )
}
