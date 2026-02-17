import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Shield, FileText, Database, Check, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";

interface ConsentModalProps {
    onAccept: () => void;
    userName?: string;
}

const ConsentModal = ({ onAccept, userName }: ConsentModalProps) => {
    const [checks, setChecks] = useState({
        terms: false,
        privacy: false,
        data: false,
    });

    const allChecked = checks.terms && checks.privacy && checks.data;

    const toggle = (key: keyof typeof checks) => {
        setChecks((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
            >
                <motion.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.9, opacity: 0 }}
                    transition={{ type: "spring", duration: 0.5 }}
                    className="w-full max-w-lg rounded-2xl glass-strong border border-border/30 glow-primary overflow-hidden"
                >
                    {/* Header */}
                    <div className="px-6 pt-6 pb-4 border-b border-border/20">
                        <div className="flex items-center gap-3 mb-2">
                            <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
                                <Shield className="w-5 h-5 text-primary" />
                            </div>
                            <div>
                                <h2 className="font-display text-xl font-bold">
                                    Welcome{userName ? `, ${userName.split(" ")[0]}` : ""}!
                                </h2>
                                <p className="text-xs text-muted-foreground">One last step before you begin</p>
                            </div>
                        </div>
                    </div>

                    {/* Content */}
                    <div className="px-6 py-5 space-y-4">
                        <p className="text-sm text-muted-foreground">
                            To use JusDub, please review and agree to the following:
                        </p>

                        {/* Terms of Service */}
                        <label
                            onClick={() => toggle("terms")}
                            className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${checks.terms
                                    ? "border-primary/50 bg-primary/5"
                                    : "border-border/30 hover:border-border/60"
                                }`}
                        >
                            <div
                                className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all ${checks.terms
                                        ? "bg-primary border-primary"
                                        : "border-muted-foreground/40"
                                    }`}
                            >
                                {checks.terms && <Check className="w-3 h-3 text-white" />}
                            </div>
                            <div className="flex-1">
                                <div className="flex items-center gap-2">
                                    <FileText className="w-4 h-4 text-primary" />
                                    <span className="font-medium text-sm">Terms and Conditions</span>
                                    <Link
                                        to="/terms"
                                        target="_blank"
                                        onClick={(e) => e.stopPropagation()}
                                        className="text-primary/70 hover:text-primary"
                                    >
                                        <ExternalLink className="w-3 h-3" />
                                    </Link>
                                </div>
                                <p className="text-xs text-muted-foreground mt-1">
                                    I agree to the Terms of Service including acceptable use, content ownership, and AI-generated content policies.
                                </p>
                            </div>
                        </label>

                        {/* Privacy Policy */}
                        <label
                            onClick={() => toggle("privacy")}
                            className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${checks.privacy
                                    ? "border-primary/50 bg-primary/5"
                                    : "border-border/30 hover:border-border/60"
                                }`}
                        >
                            <div
                                className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all ${checks.privacy
                                        ? "bg-primary border-primary"
                                        : "border-muted-foreground/40"
                                    }`}
                            >
                                {checks.privacy && <Check className="w-3 h-3 text-white" />}
                            </div>
                            <div className="flex-1">
                                <div className="flex items-center gap-2">
                                    <Shield className="w-4 h-4 text-primary" />
                                    <span className="font-medium text-sm">Privacy Policy</span>
                                    <Link
                                        to="/privacy"
                                        target="_blank"
                                        onClick={(e) => e.stopPropagation()}
                                        className="text-primary/70 hover:text-primary"
                                    >
                                        <ExternalLink className="w-3 h-3" />
                                    </Link>
                                </div>
                                <p className="text-xs text-muted-foreground mt-1">
                                    I have read and agree to how JusDub collects, uses, and protects my personal information.
                                </p>
                            </div>
                        </label>

                        {/* Data Collection */}
                        <label
                            onClick={() => toggle("data")}
                            className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${checks.data
                                    ? "border-primary/50 bg-primary/5"
                                    : "border-border/30 hover:border-border/60"
                                }`}
                        >
                            <div
                                className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-all ${checks.data
                                        ? "bg-primary border-primary"
                                        : "border-muted-foreground/40"
                                    }`}
                            >
                                {checks.data && <Check className="w-3 h-3 text-white" />}
                            </div>
                            <div className="flex-1">
                                <div className="flex items-center gap-2">
                                    <Database className="w-4 h-4 text-primary" />
                                    <span className="font-medium text-sm">Data Collection Consent</span>
                                </div>
                                <p className="text-xs text-muted-foreground mt-1">
                                    I consent to JusDub temporarily processing my uploaded audio/video for dubbing, storing usage analytics, and using anonymized data to improve the service.
                                </p>
                            </div>
                        </label>
                    </div>

                    {/* Footer */}
                    <div className="px-6 pb-6 pt-2">
                        <motion.button
                            whileHover={allChecked ? { scale: 1.02 } : {}}
                            whileTap={allChecked ? { scale: 0.98 } : {}}
                            onClick={allChecked ? onAccept : undefined}
                            disabled={!allChecked}
                            className={`w-full py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all ${allChecked
                                    ? "btn-gradient text-white cursor-pointer"
                                    : "bg-muted/20 text-muted-foreground cursor-not-allowed"
                                }`}
                        >
                            <Shield className="w-4 h-4" />
                            {allChecked ? "Continue to JusDub" : "Please agree to all policies"}
                        </motion.button>
                        <p className="text-xs text-muted-foreground text-center mt-3">
                            You can review these policies anytime from your account settings.
                        </p>
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
};

export default ConsentModal;
