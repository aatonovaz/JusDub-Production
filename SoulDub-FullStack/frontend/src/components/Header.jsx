import { motion } from 'framer-motion'
import { Film, Sparkles, Sun, Moon, Zap } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'

export default function Header() {
  const { theme, toggleTheme } = useTheme()

  return (
    <motion.header
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: "spring", stiffness: 100 }}
      className="glass border-b sticky top-0 z-50 backdrop-blur-2xl"
    >
      <div className="container mx-auto px-6 py-5">
        <div className="flex items-center justify-between">
          {/* Logo Section */}
          <motion.div 
            className="flex items-center gap-4"
            whileHover={{ scale: 1.02 }}
          >
            {/* Animated SVG Logo */}
            <motion.div
              whileHover={{ scale: 1.05 }}
              transition={{ duration: 0.3 }}
              className="relative w-14 h-14"
            >
              <svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
                <defs>
                  <radialGradient id="bgGradient" cx="50%" cy="50%">
                    <stop offset="0%" style={{stopColor:'#1a1f3a',stopOpacity:1}} />
                    <stop offset="100%" style={{stopColor:'#0a0e27',stopOpacity:1}} />
                  </radialGradient>
                  <linearGradient id="goldGradient1" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" style={{stopColor:'#f4e4c1',stopOpacity:1}} />
                    <stop offset="50%" style={{stopColor:'#d4af6a',stopOpacity:1}} />
                    <stop offset="100%" style={{stopColor:'#c9a55a',stopOpacity:1}} />
                  </linearGradient>
                  <linearGradient id="goldGradient2" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" style={{stopColor:'#c9a55a',stopOpacity:1}} />
                    <stop offset="50%" style={{stopColor:'#e8c78e',stopOpacity:1}} />
                    <stop offset="100%" style={{stopColor:'#f4e4c1',stopOpacity:1}} />
                  </linearGradient>
                  <radialGradient id="micGradient" cx="30%" cy="30%">
                    <stop offset="0%" style={{stopColor:'#f4e4c1',stopOpacity:1}} />
                    <stop offset="100%" style={{stopColor:'#c9a55a',stopOpacity:1}} />
                  </radialGradient>
                  <filter id="strongGlow">
                    <feGaussianBlur stdDeviation="5" result="coloredBlur"/>
                    <feMerge>
                      <feMergeNode in="coloredBlur"/>
                      <feMergeNode in="coloredBlur"/>
                      <feMergeNode in="SourceGraphic"/>
                    </feMerge>
                  </filter>
                  <filter id="softGlow">
                    <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                    <feMerge>
                      <feMergeNode in="coloredBlur"/>
                      <feMergeNode in="SourceGraphic"/>
                    </feMerge>
                  </filter>
                </defs>
                <circle cx="200" cy="200" r="200" fill="url(#bgGradient)"/>
                <circle cx="200" cy="200" r="150" fill="none" stroke="url(#goldGradient1)" strokeWidth="0.5" opacity="0.15">
                  <animate attributeName="r" values="150;155;150" dur="6s" repeatCount="indefinite"/>
                </circle>
                <g filter="url(#softGlow)">
                  <rect x="70" y="185" width="5" height="30" rx="2.5" fill="url(#goldGradient1)">
                    <animate attributeName="height" values="30;55;30" dur="3.5s" repeatCount="indefinite"/>
                    <animate attributeName="y" values="185;172.5;185" dur="3.5s" repeatCount="indefinite"/>
                  </rect>
                  <rect x="325" y="185" width="5" height="30" rx="2.5" fill="url(#goldGradient2)">
                    <animate attributeName="height" values="30;55;30" dur="3.6s" repeatCount="indefinite"/>
                    <animate attributeName="y" values="185;172.5;185" dur="3.6s" repeatCount="indefinite"/>
                  </rect>
                </g>
                <g filter="url(#strongGlow)">
                  <rect x="183" y="148" width="34" height="54" rx="17" fill="url(#micGradient)" stroke="#f4e4c1" strokeWidth="1" opacity="0.95"/>
                  <line x1="190" y1="165" x2="210" y2="165" stroke="#0a0e27" strokeWidth="1.5" opacity="0.3" strokeLinecap="round"/>
                  <line x1="190" y1="179" x2="210" y2="179" stroke="#0a0e27" strokeWidth="1.5" opacity="0.3" strokeLinecap="round"/>
                  <ellipse cx="192" cy="160" rx="6" ry="10" fill="#f4e4c1" opacity="0.4"/>
                  <path d="M 200 202 L 200 225" stroke="url(#goldGradient1)" strokeWidth="3" strokeLinecap="round"/>
                  <path d="M 183 225 L 217 225" stroke="url(#goldGradient1)" strokeWidth="3" strokeLinecap="round"/>
                </g>
              </svg>
            </motion.div>

            {/* Brand Text */}
            <div>
              <h1 className="text-3xl font-black gradient-text tracking-tight">
                SoulDub
              </h1>
              <div className="flex items-center gap-2 mt-0.5">
                <Zap className="w-3 h-3 text-purple-500 dark:text-purple-400" />
                <p className="text-xs font-semibold opacity-60 tracking-wide uppercase">
                  Voice Transformation Magic
                </p>
              </div>
            </div>
          </motion.div>
          
          {/* Right Section */}
          <div className="flex items-center gap-4">
            {/* AI Badge */}
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2 }}
              whileHover={{ scale: 1.05 }}
              className="hidden md:flex items-center gap-2.5 glass px-5 py-2.5 rounded-full hover:bg-white/80 dark:hover:bg-white/10 transition-all duration-300 group"
            >
              <motion.div
                animate={{ 
                  rotate: [0, 360],
                  scale: [1, 1.2, 1]
                }}
                transition={{ 
                  duration: 3,
                  repeat: Infinity,
                  ease: "easeInOut"
                }}
              >
                <Sparkles className="w-4 h-4 text-purple-500 dark:text-purple-400" />
              </motion.div>
              <span className="text-sm font-bold bg-gradient-to-r from-purple-600 to-pink-600 dark:from-purple-400 dark:to-pink-400 bg-clip-text text-transparent">
                AI Powered
              </span>
            </motion.div>

            {/* Theme Toggle Button */}
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={toggleTheme}
              className="relative glass p-3.5 rounded-2xl hover:bg-white/80 dark:hover:bg-white/10 transition-all duration-300 group overflow-hidden"
            >
              {/* Background glow */}
              <div className="absolute inset-0 bg-gradient-to-br from-orange-500/20 to-purple-500/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              
              {/* Icons */}
              <div className="relative w-6 h-6">
                <motion.div
                  initial={false}
                  animate={{ 
                    scale: theme === 'dark' ? 1 : 0,
                    rotate: theme === 'dark' ? 0 : 180,
                    opacity: theme === 'dark' ? 1 : 0
                  }}
                  transition={{ duration: 0.3 }}
                  className="absolute inset-0 flex items-center justify-center"
                >
                  <Moon className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                </motion.div>
                <motion.div
                  initial={false}
                  animate={{ 
                    scale: theme === 'light' ? 1 : 0,
                    rotate: theme === 'light' ? 0 : -180,
                    opacity: theme === 'light' ? 1 : 0
                  }}
                  transition={{ duration: 0.3 }}
                  className="absolute inset-0 flex items-center justify-center"
                >
                  <Sun className="w-6 h-6 text-orange-500" />
                </motion.div>
              </div>
            </motion.button>
          </div>
        </div>
      </div>

      {/* Subtle gradient border */}
      <div className="absolute bottom-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-purple-500/30 to-transparent" />
    </motion.header>
  )
}
