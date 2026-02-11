import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Upload, Video, Globe, Code, Sparkles, ArrowLeft, Bug, Music, Scan } from 'lucide-react'
import { getLanguages } from '../api'

export default function SimulateUpload({ onSubmit, onBack }) {
    const [video, setVideo] = useState(null)
    const [videoPreview, setVideoPreview] = useState(null)
    const [jsonData, setJsonData] = useState('')
    const [targetLanguage, setTargetLanguage] = useState('Hindi')
    const [dialect, setDialect] = useState('Delhi Hindi')
    const [preserveBgm, setPreserveBgm] = useState(true)
    const [enableLipSync, setEnableLipSync] = useState(false)
    const [loading, setLoading] = useState(false)
    const [languages, setLanguages] = useState([])
    const [dialects, setDialects] = useState({})
    const [jsonError, setJsonError] = useState(null)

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

    const handleJsonChange = (e) => {
        const value = e.target.value
        setJsonData(value)

        // Validate JSON
        if (value.trim()) {
            try {
                JSON.parse(value)
                setJsonError(null)
            } catch (err) {
                setJsonError(`Invalid JSON: ${err.message}`)
            }
        } else {
            setJsonError(null)
        }
    }

    const handleSubmit = async (e) => {
        e.preventDefault()

        if (!video || !jsonData.trim()) {
            return
        }

        // Final JSON validation
        try {
            JSON.parse(jsonData)
        } catch (err) {
            setJsonError(`Invalid JSON: ${err.message}`)
            return
        }

        setLoading(true)

        try {
            const formData = new FormData()
            formData.append('video', video)
            formData.append('json_data', jsonData)
            formData.append('target_language', targetLanguage)
            formData.append('dialect', dialect)
            formData.append('preserve_bgm', preserveBgm.toString())
            formData.append('enable_lip_sync', enableLipSync.toString())

            await onSubmit(formData)
        } catch (error) {
            console.error('Error in handleSubmit:', error)
            throw error
        } finally {
            setLoading(false)
        }
    }

    // Sample JSON template
    const sampleJson = `{
  "translation_metadata": {
    "source_language": "Telugu",
    "target_language": "Hindi"
  },
  "segments": [
    {
      "chunk_id": 1,
      "start_time": 0.0,
      "end_time": 3.5,
      "original_text": "మీరు ఎలా ఉన్నారు?",
      "translated_text": "आप कैसे हैं?"
    }
  ]
}`

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="max-w-4xl mx-auto"
        >
            <div className="card">
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-3xl font-bold flex items-center gap-3">
                        <Bug className="w-8 h-8 text-orange-400" />
                        Simulate (Debug Mode)
                    </h2>
                    <button
                        onClick={onBack}
                        className="flex items-center gap-2 text-gray-400 hover:text-white transition"
                    >
                        <ArrowLeft className="w-5 h-5" />
                        Back to Upload
                    </button>
                </div>

                <div className="mb-4 p-4 glass rounded-lg border border-orange-500/30">
                    <p className="text-orange-300 text-sm">
                        <strong>Debug Mode:</strong> Paste Gemini-style JSON to bypass the API call.
                        The rest of the pipeline (timestamp alignment, TTS, assembly) runs normally.
                    </p>
                </div>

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
                                id="video-upload-sim"
                                required
                            />
                            <label
                                htmlFor="video-upload-sim"
                                className="glass border-2 border-dashed border-white/30 rounded-xl p-6 cursor-pointer hover:border-orange-400 transition-all flex flex-col items-center justify-center gap-3"
                            >
                                {videoPreview ? (
                                    <div className="w-full">
                                        <video
                                            src={videoPreview}
                                            controls
                                            className="w-full rounded-lg mb-2 max-h-48"
                                        />
                                        <p className="text-sm text-center text-gray-300">
                                            {video.name}
                                        </p>
                                    </div>
                                ) : (
                                    <>
                                        <Upload className="w-10 h-10 text-orange-400" />
                                        <div className="text-center">
                                            <p className="font-medium">Drop video here</p>
                                            <p className="text-sm text-gray-400">MP4, AVI, MOV, MKV</p>
                                        </div>
                                    </>
                                )}
                            </label>
                        </div>
                    </div>

                    {/* JSON Input */}
                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <label className="block text-sm font-medium flex items-center gap-2">
                                <Code className="w-4 h-4" />
                                Translation JSON (Gemini Format)
                            </label>
                            <button
                                type="button"
                                onClick={() => setJsonData(sampleJson)}
                                className="text-xs text-orange-400 hover:text-orange-300"
                            >
                                Load Sample
                            </button>
                        </div>
                        <textarea
                            value={jsonData}
                            onChange={handleJsonChange}
                            placeholder="Paste your Gemini-style JSON here..."
                            className="input-field font-mono text-sm h-64 resize-y"
                            required
                        />
                        {jsonError && (
                            <p className="text-red-400 text-sm mt-2">{jsonError}</p>
                        )}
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
                        disabled={loading || !video || !jsonData.trim() || jsonError}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        className="btn-primary w-full flex items-center justify-center gap-2 text-lg bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600"
                    >
                        {loading ? (
                            <>
                                <motion.div
                                    animate={{ rotate: 360 }}
                                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                                    className="w-5 h-5 border-2 border-white border-t-transparent rounded-full"
                                />
                                Processing...
                            </>
                        ) : (
                            <>
                                <Bug className="w-5 h-5" />
                                Run Simulated Pipeline
                            </>
                        )}
                    </motion.button>
                </form>
            </div>
        </motion.div>
    )
}
