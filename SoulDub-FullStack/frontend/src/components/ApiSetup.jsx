import { useState } from 'react'
import { motion } from 'framer-motion'
import { Key, ArrowRight, CheckCircle, Sparkles, Shield } from 'lucide-react'

export default function ApiSetup({ onSubmit }) {
  const [apiKey, setApiKey] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await onSubmit(apiKey)
    } finally {
      setLoading(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: -20 }}
      transition={{ type: "spring", damping: 25, stiffness: 200 }}
      className="max-w-3xl mx-auto"
    >
      <div className="card relative group">
        {/* Decorative background elements */}
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-gradient-to-br from-purple-500/20 to-pink-500/20 rounded-full blur-3xl group-hover:scale-110 transition-transform duration-700" />
        <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-gradient-to-tr from-blue-500/20 to-cyan-500/20 rounded-full blur-3xl group-hover:scale-110 transition-transform duration-700" />
        
        {/* Content */}
        <div className="relative z-10">
          {/* Header */}
          <div className="text-center mb-10">
            {/* Animated SVG Logo */}
            <motion.div
              animate={{ 
                y: [0, -10, 0],
                scale: [1, 1.05, 1]
              }}
              transition={{ 
                duration: 4,
                repeat: Infinity,
                ease: "easeInOut"
              }}
              className="inline-block mb-6 relative w-32 h-32"
            >
              {/* Glow effect */}
              <div className="absolute inset-0 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full blur-3xl opacity-40 animate-pulse" />
              
              {/* SVG Logo */}
              <div className="relative">
                <svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" className="w-full h-full drop-shadow-2xl">
                  <defs>
                    <radialGradient id="bgGradient2" cx="50%" cy="50%">
                      <stop offset="0%" style={{stopColor:'#1a1f3a',stopOpacity:1}} />
                      <stop offset="100%" style={{stopColor:'#0a0e27',stopOpacity:1}} />
                    </radialGradient>
                    <linearGradient id="goldGradient3" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" style={{stopColor:'#f4e4c1',stopOpacity:1}} />
                      <stop offset="50%" style={{stopColor:'#d4af6a',stopOpacity:1}} />
                      <stop offset="100%" style={{stopColor:'#c9a55a',stopOpacity:1}} />
                    </linearGradient>
                    <linearGradient id="goldGradient4" x1="0%" y1="100%" x2="100%" y2="0%">
                      <stop offset="0%" style={{stopColor:'#c9a55a',stopOpacity:1}} />
                      <stop offset="50%" style={{stopColor:'#e8c78e',stopOpacity:1}} />
                      <stop offset="100%" style={{stopColor:'#f4e4c1',stopOpacity:1}} />
                    </linearGradient>
                    <radialGradient id="micGradient2" cx="30%" cy="30%">
                      <stop offset="0%" style={{stopColor:'#f4e4c1',stopOpacity:1}} />
                      <stop offset="100%" style={{stopColor:'#c9a55a',stopOpacity:1}} />
                    </radialGradient>
                    <filter id="strongGlow2">
                      <feGaussianBlur stdDeviation="5" result="coloredBlur"/>
                      <feMerge>
                        <feMergeNode in="coloredBlur"/>
                        <feMergeNode in="coloredBlur"/>
                        <feMergeNode in="SourceGraphic"/>
                      </feMerge>
                    </filter>
                    <filter id="softGlow2">
                      <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                      <feMerge>
                        <feMergeNode in="coloredBlur"/>
                        <feMergeNode in="SourceGraphic"/>
                      </feMerge>
                    </filter>
                  </defs>
                  <circle cx="200" cy="200" r="200" fill="url(#bgGradient2)"/>
                  <circle cx="200" cy="200" r="150" fill="none" stroke="url(#goldGradient3)" strokeWidth="0.5" opacity="0.15">
                    <animate attributeName="r" values="150;155;150" dur="6s" repeatCount="indefinite"/>
                    <animate attributeName="opacity" values="0.15;0.25;0.15" dur="6s" repeatCount="indefinite"/>
                  </circle>
                  <g filter="url(#softGlow2)">
                    <rect x="70" y="185" width="5" height="30" rx="2.5" fill="url(#goldGradient3)">
                      <animate attributeName="height" values="30;55;30" dur="3.5s" repeatCount="indefinite"/>
                      <animate attributeName="y" values="185;172.5;185" dur="3.5s" repeatCount="indefinite"/>
                    </rect>
                    <rect x="82" y="175" width="5" height="50" rx="2.5" fill="url(#goldGradient3)">
                      <animate attributeName="height" values="50;75;50" dur="4s" repeatCount="indefinite" begin="0.3s"/>
                      <animate attributeName="y" values="175;162.5;175" dur="4s" repeatCount="indefinite" begin="0.3s"/>
                    </rect>
                    <rect x="325" y="185" width="5" height="30" rx="2.5" fill="url(#goldGradient4)">
                      <animate attributeName="height" values="30;55;30" dur="3.6s" repeatCount="indefinite"/>
                      <animate attributeName="y" values="185;172.5;185" dur="3.6s" repeatCount="indefinite"/>
                    </rect>
                    <rect x="313" y="175" width="5" height="50" rx="2.5" fill="url(#goldGradient4)">
                      <animate attributeName="height" values="50;75;50" dur="4.2s" repeatCount="indefinite" begin="0.7s"/>
                      <animate attributeName="y" values="175;162.5;175" dur="4.2s" repeatCount="indefinite" begin="0.7s"/>
                    </rect>
                  </g>
                  <g filter="url(#strongGlow2)">
                    <rect x="183" y="148" width="34" height="54" rx="17" fill="url(#micGradient2)" stroke="#f4e4c1" strokeWidth="1" opacity="0.95"/>
                    <line x1="190" y1="158" x2="210" y2="158" stroke="#0a0e27" strokeWidth="1.5" opacity="0.3" strokeLinecap="round"/>
                    <line x1="190" y1="165" x2="210" y2="165" stroke="#0a0e27" strokeWidth="1.5" opacity="0.3" strokeLinecap="round"/>
                    <line x1="190" y1="172" x2="210" y2="172" stroke="#0a0e27" strokeWidth="1.5" opacity="0.3" strokeLinecap="round"/>
                    <line x1="190" y1="179" x2="210" y2="179" stroke="#0a0e27" strokeWidth="1.5" opacity="0.3" strokeLinecap="round"/>
                    <line x1="190" y1="186" x2="210" y2="186" stroke="#0a0e27" strokeWidth="1.5" opacity="0.3" strokeLinecap="round"/>
                    <ellipse cx="192" cy="160" rx="6" ry="10" fill="#f4e4c1" opacity="0.4"/>
                    <path d="M 200 202 L 200 225" stroke="url(#goldGradient3)" strokeWidth="3" strokeLinecap="round"/>
                    <path d="M 183 225 L 217 225" stroke="url(#goldGradient3)" strokeWidth="3" strokeLinecap="round"/>
                    <path d="M 167 180 Q 167 215, 200 218" fill="none" stroke="url(#goldGradient3)" strokeWidth="2.5" strokeLinecap="round" opacity="0.9"/>
                    <path d="M 233 180 Q 233 215, 200 218" fill="none" stroke="url(#goldGradient4)" strokeWidth="2.5" strokeLinecap="round" opacity="0.9"/>
                  </g>
                </svg>
              </div>

              {/* Orbiting sparkles */}
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
                className="absolute inset-0"
              >
                <Sparkles className="absolute -top-2 left-1/2 w-5 h-5 text-yellow-400" />
              </motion.div>
              <motion.div
                animate={{ rotate: -360 }}
                transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                className="absolute inset-0"
              >
                <Sparkles className="absolute bottom-0 right-0 w-4 h-4 text-pink-400" />
              </motion.div>
            </motion.div>

            {/* Title */}
            <h2 className="text-5xl font-black gradient-text mb-4">
              Unlock the Magic
            </h2>
            <p className="text-lg opacity-70 max-w-md mx-auto">
              Connect your key to unleash the power of AI dubbing
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* API Key Input */}
            <div>
              <label className="block text-sm font-bold mb-3 flex items-center gap-2">
                <Shield className="w-4 h-4 text-purple-500 dark:text-purple-400" />
                <span>Gemini API Key</span>
              </label>
              <motion.div
                whileFocus={{ scale: 1.01 }}
                className="relative"
              >
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Enter your Gemini API key..."
                  className="input-field text-lg"
                  required
                />
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-purple-500/20 to-pink-500/20 opacity-0 hover:opacity-100 transition-opacity pointer-events-none" />
              </motion.div>
              <p className="text-xs opacity-60 mt-2 flex items-center gap-1.5">
                <span>🔒</span>
                <span>Get your API key from</span>
                <a
                  href="https://makersuite.google.com/app/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-purple-600 dark:text-purple-400 hover:underline font-semibold"
                >
                  Google AI Studio
                </a>
              </p>
            </div>

            {/* Submit Button */}
            <motion.button
              type="submit"
              disabled={loading || !apiKey}
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
              className="btn-primary w-full flex items-center justify-center gap-3 text-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              {loading ? (
                <>
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                    className="w-6 h-6 border-3 border-white border-t-transparent rounded-full"
                  />
                  <span className="font-bold">Connecting...</span>
                </>
              ) : (
                <>
                  <CheckCircle className="w-6 h-6" />
                  <span className="font-bold">Connect to Services</span>
                  <motion.div
                    animate={{ x: [0, 5, 0] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                  >
                    <ArrowRight className="w-6 h-6" />
                  </motion.div>
                </>
              )}
            </motion.button>
          </form>

          {/* Info Box */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="mt-8 p-6 glass rounded-3xl border-2 border-purple-500/20 dark:border-purple-500/30 relative overflow-hidden group/info"
          >
            {/* Hover effect */}
            <div className="absolute inset-0 bg-gradient-to-r from-purple-500/5 via-pink-500/5 to-orange-500/5 opacity-0 group-hover/info:opacity-100 transition-opacity duration-500" />
            
            <div className="relative z-10">
              <h3 className="font-bold text-lg mb-4 flex items-center gap-2.5">
                <div className="p-2 bg-gradient-to-br from-green-500/20 to-emerald-500/20 rounded-xl">
                  <CheckCircle className="w-5 h-5 text-green-500 dark:text-green-400" />
                </div>
                <span className="gradient-text">What We'll Do:</span>
              </h3>
              
              <div className="space-y-3">
                {[
                  { icon: '✨', text: 'Transform your voice across languages', color: 'from-purple-500 to-purple-600' },
                  { icon: '🎵', text: 'Preserve the soul of your audio', color: 'from-pink-500 to-pink-600' },
                  { icon: '🎭', text: 'Clone voices with perfect emotion', color: 'from-blue-500 to-blue-600' }
                ].map((item, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.4 + index * 0.1 }}
                    className="flex items-center gap-3 p-3 glass rounded-xl hover:bg-white/50 dark:hover:bg-white/5 transition-all duration-300 group/item"
                  >
                    <div className={`w-10 h-10 bg-gradient-to-br ${item.color} rounded-xl flex items-center justify-center text-xl shadow-lg group-hover/item:scale-110 transition-transform`}>
                      {item.icon}
                    </div>
                    <span className="font-medium">{item.text}</span>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </motion.div>
  )
}
