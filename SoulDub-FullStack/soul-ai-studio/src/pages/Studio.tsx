import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Zap } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/services/api";
import Navbar from "@/components/Navbar";
import UploadStep from "@/components/studio/UploadStep";
import ConfigureStep from "@/components/studio/ConfigureStep";
import ProcessingStep from "@/components/studio/ProcessingStep";
import ReviewStep from "@/components/studio/ReviewStep";
import ResultsStep from "@/components/studio/ResultsStep";



const steps = ["Upload", "Configure", "Processing", "Review", "Results"];

const Studio = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [config, setConfig] = useState<any>(null);
  const [projectId, setProjectId] = useState<string>("");
  const [results, setResults] = useState<any>(null);

  const handleUploadNext = (uploadedFile: File | null) => {
    setFile(uploadedFile);
    setCurrentStep(1);
  };

  const handleSimulate = () => {
    // Go to configure without file for simulation mode
    setCurrentStep(1);
  };

  const handleConfigNext = async (cfg: any) => {
    setConfig(cfg);
    setCurrentStep(2);

    // Create project in backend
    if (user) {
      try {
        const formData = new FormData();
        if (file) formData.append('file', file);
        formData.append('name', file?.name || 'Simulation Project');
        formData.append('targetLanguage', cfg.language);
        formData.append('dialect', cfg.dialect);
        formData.append('bgmPreservation', String(cfg.bgmPreservation));
        formData.append('hitlMode', String(cfg.hitlMode));
        formData.append('lipSync', String(cfg.lipSync));

        const data = await api.createProject(formData);
        // FIXED: Use job_id from new API response
        setProjectId(data.job_id);
      } catch (err) {
        console.error('Project creation error:', err);
      }
    }
  };

  const handleProcessingComplete = useCallback(async () => {
    if (config?.hitlMode) {
      setCurrentStep(3);
    } else {
      // Skip review, go to results
      setResults({
        lseD: 1.2,
        lseC: 7.8,
        processingTime: 45,
        segmentsProcessed: 6,
        bgmStatus: config?.bgmPreservation ? "Preserved" : "Removed",
      });
      setCurrentStep(4);
    }

    // Trigger processing in backend (or check status)
    if (projectId) {
      try {
        await api.processProject(projectId);
      } catch (err) {
        console.error('Processing error:', err);
      }
    }
  }, [config, projectId]);

  const handleApprove = async (segments: any[]) => {
    // Approve project
    if (projectId) {
      try {
        await api.approveProject(projectId);
        // Results are set below
      } catch (err) {
        console.error('Approve error:', err);
      }
    }
    setResults({
      lseD: 1.2,
      lseC: 7.8,
      processingTime: 45,
      segmentsProcessed: segments.length,
      bgmStatus: config?.bgmPreservation ? "Preserved" : "Removed",
    });
    setCurrentStep(4);
  };

  const handleReset = () => {
    setCurrentStep(0);
    setFile(null);
    setConfig(null);
    setProjectId("");
    setResults(null);
  };

  return (
    <div className="min-h-screen bg-background relative">
      <Navbar />

      <div className="pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <Link to="/" className="text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2 text-sm">
              <ArrowLeft className="w-4 h-4" /> Back to Home
            </Link>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Zap className="w-4 h-4 text-primary" />
              {user ? `${user.credits} min remaining` : "Guest Mode"}
            </div>
          </div>



          {/* Step Indicator */}
          <div className="flex items-center justify-center gap-2 mb-12">
            {steps.map((step, i) => (
              <div key={step} className="flex items-center gap-2">
                <motion.div
                  className={`
                    w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all
                    ${i === currentStep
                      ? "bg-primary text-white glow-subtle"
                      : i < currentStep
                        ? "bg-primary/20 text-primary"
                        : "bg-muted text-muted-foreground"
                    }
                  `}
                  animate={i === currentStep ? { scale: [1, 1.1, 1] } : {}}
                  transition={{ duration: 2, repeat: Infinity }}
                >
                  {i < currentStep ? "✓" : i + 1}
                </motion.div>
                <span className={`text-xs hidden sm:inline ${i === currentStep ? "text-foreground font-medium" : "text-muted-foreground"}`}>
                  {step}
                </span>
                {i < steps.length - 1 && (
                  <div className={`w-8 sm:w-16 h-[2px] ${i < currentStep ? "bg-primary/60" : "bg-muted"}`} />
                )}
              </div>
            ))}
          </div>

          {/* Step Content */}
          <AnimatePresence mode="wait">
            {currentStep === 0 && (
              <UploadStep key="upload" onNext={handleUploadNext} onSimulate={handleSimulate} />
            )}
            {currentStep === 1 && (
              <ConfigureStep key="configure" onNext={handleConfigNext} onBack={() => setCurrentStep(0)} />
            )}
            {currentStep === 2 && (
              <ProcessingStep key="processing" projectId={projectId} onComplete={handleProcessingComplete} />
            )}
            {currentStep === 3 && (
              <ReviewStep
                key="review"
                onBack={() => setCurrentStep(2)}
                onApprove={handleApprove}
                language={config?.language || "Hindi"}
                dialect={config?.dialect || "Formal"}
                jobId={projectId}
              />
            )}
            {currentStep === 4 && (
              <ResultsStep key="results" results={results} onReset={handleReset} />
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default Studio;
