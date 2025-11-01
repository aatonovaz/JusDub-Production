import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Header from './components/Header'
import ApiSetup from './components/ApiSetup'
import VideoUpload from './components/VideoUpload'
import ProcessingStatus from './components/ProcessingStatus'
import TranslationReview from './components/TranslationReview'
import Results from './components/Results'
import { testConnection, createDubbingJob, getJobStatus } from './api'

function App() {
  const [step, setStep] = useState('setup') // setup, upload, processing, review, results
  const [apiKey, setApiKey] = useState('')
  const [isConnected, setIsConnected] = useState(false)
  const [jobId, setJobId] = useState(null)
  const [jobStatus, setJobStatus] = useState(null)
  const [error, setError] = useState(null)

  // Poll job status
  useEffect(() => {
    if (jobId && step === 'processing') {
      const interval = setInterval(async () => {
        try {
          const status = await getJobStatus(jobId)
          setJobStatus(status)
          
          if (status.status === 'awaiting_review') {
            setStep('review')
            clearInterval(interval)
          } else if (status.status === 'completed') {
            setStep('results')
            clearInterval(interval)
          } else if (status.status === 'failed') {
            setError(status.error || 'Processing failed')
            clearInterval(interval)
          }
        } catch (err) {
          console.error('Status check failed:', err)
        }
      }, 2000)
      
      return () => clearInterval(interval)
    }
  }, [jobId, step])

  const handleApiSetup = async (key) => {
    try {
      setError(null)
      const result = await testConnection(key)
      if (result.success) {
        setApiKey(key)
        setIsConnected(true)
        setStep('upload')
      } else {
        setError(result.message)
      }
    } catch (err) {
      setError(err.message)
    }
  }

  const handleVideoSubmit = async (formData) => {
    try {
      setError(null)
      console.log('handleVideoSubmit called, adding API key...')
      formData.append('gemini_api_key', apiKey)
      
      console.log('Calling createDubbingJob API...')
      const response = await createDubbingJob(formData)
      console.log('API response:', response)
      
      setJobId(response.job_id)
      setStep('processing')
      console.log('Job created successfully, job_id:', response.job_id)
    } catch (err) {
      console.error('Error in handleVideoSubmit:', err)
      const errorMessage = err.response?.data?.detail || err.message || 'Failed to create dubbing job'
      setError(errorMessage)
    }
  }

  const handleReset = () => {
    setStep('upload')
    setJobId(null)
    setJobStatus(null)
    setError(null)
  }

  const handleContinueAfterReview = () => {
    setStep('processing')
    // Restart polling
    setJobStatus({ ...jobStatus, status: 'processing' })
  }

  return (
    <div className="min-h-screen relative">
      {/* Animated background orbs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <motion.div
          animate={{
            x: [0, 100, 0],
            y: [0, -100, 0],
            scale: [1, 1.2, 1],
          }}
          transition={{
            duration: 20,
            repeat: Infinity,
            ease: "easeInOut"
          }}
          className="absolute top-1/4 left-1/4 w-96 h-96 bg-gradient-to-r from-purple-500/30 to-pink-500/30 dark:from-purple-500/20 dark:to-pink-500/20 rounded-full blur-3xl"
        />
        <motion.div
          animate={{
            x: [0, -100, 0],
            y: [0, 100, 0],
            scale: [1, 1.3, 1],
          }}
          transition={{
            duration: 25,
            repeat: Infinity,
            ease: "easeInOut"
          }}
          className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-gradient-to-r from-blue-500/30 to-cyan-500/30 dark:from-blue-500/20 dark:to-cyan-500/20 rounded-full blur-3xl"
        />
        <motion.div
          animate={{
            x: [0, 50, 0],
            y: [0, -50, 0],
            scale: [1, 1.1, 1],
          }}
          transition={{
            duration: 15,
            repeat: Infinity,
            ease: "easeInOut"
          }}
          className="absolute top-1/2 left-1/2 w-80 h-80 bg-gradient-to-r from-orange-500/30 to-pink-500/30 dark:from-orange-500/20 dark:to-pink-500/20 rounded-full blur-3xl"
        />
      </div>

      <Header />
      
      <main className="container mx-auto px-4 py-12 max-w-7xl relative z-10">
        <AnimatePresence mode="wait">
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="mb-6 p-4 bg-red-500/20 border border-red-500 rounded-lg"
            >
              <p className="text-red-200">{error}</p>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {step === 'setup' && (
            <ApiSetup key="setup" onSubmit={handleApiSetup} />
          )}
          
          {step === 'upload' && (
            <VideoUpload key="upload" onSubmit={handleVideoSubmit} />
          )}
          
          {step === 'processing' && (
            <ProcessingStatus key="processing" status={jobStatus} />
          )}
          
          {step === 'review' && (
            <TranslationReview 
              key="review" 
              jobId={jobId} 
              onContinue={handleContinueAfterReview} 
            />
          )}
          
          {step === 'results' && (
            <Results key="results" status={jobStatus} onReset={handleReset} />
          )}
        </AnimatePresence>
      </main>
    </div>
  )
}

export default App
