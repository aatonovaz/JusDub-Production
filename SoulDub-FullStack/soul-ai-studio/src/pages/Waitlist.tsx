import { useState } from "react";
import { motion } from "framer-motion";
import { useSearchParams } from "react-router-dom";
import { Send, CheckCircle, Sparkles } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const useCases = [
    "YouTube / Content Creation",
    "E-Learning / Courses",
    "Corporate Training",
    "Film & TV Post-production",
    "Podcasts",
    "Social Media Marketing",
    "Other",
];

const Waitlist = () => {
    const { user } = useAuth();
    const [params] = useSearchParams();
    const planParam = params.get("plan") || "Creator";

    const [submitted, setSubmitted] = useState(false);
    const [loading, setLoading] = useState(false);
    const [form, setForm] = useState({
        name: user?.name || "",
        email: user?.email || "",
        plan: planParam,
        useCase: "",
        monthlyMinutes: "",
        languages: "",
        message: "",
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.name || !form.email) {
            toast.error("Name and email are required");
            return;
        }
        setLoading(true);
        try {
            const res = await fetch(`${API_BASE}/api/waitlist`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form),
            });
            if (!res.ok) throw new Error("Failed to submit");
            setSubmitted(true);
            toast.success("You've been added to the waitlist!");
        } catch {
            toast.error("Something went wrong. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    if (submitted) {
        return (
            <div className="min-h-screen bg-background">
                <Navbar />
                <div className="pt-32 pb-20 px-4 flex items-center justify-center">
                    <motion.div
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="max-w-md text-center"
                    >
                        <div className="w-20 h-20 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-6">
                            <CheckCircle className="w-10 h-10 text-green-400" />
                        </div>
                        <h2 className="font-display text-3xl font-bold mb-3">You're on the list!</h2>
                        <p className="text-muted-foreground mb-2">
                            We'll notify you at <span className="text-foreground font-medium">{form.email}</span> when the <span className="text-primary font-semibold">{form.plan}</span> plan launches.
                        </p>
                        <p className="text-sm text-muted-foreground">
                            In the meantime, you can keep using the Free tier.
                        </p>
                    </motion.div>
                </div>
                <Footer />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-background">
            <Navbar />

            <section className="pt-28 pb-20 px-4 sm:px-6">
                <div className="max-w-xl mx-auto">
                    {/* Header */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="text-center mb-10"
                    >
                        <div className="inline-flex items-center gap-2 glass rounded-full px-4 py-1.5 mb-4 text-xs font-medium text-muted-foreground">
                            <Sparkles className="w-3 h-3 text-accent" />
                            {planParam} Plan — Coming Soon
                        </div>
                        <h1 className="font-display text-3xl sm:text-4xl font-bold mb-3">
                            Join the <span className="text-gradient-hero">Waitlist</span>
                        </h1>
                        <p className="text-muted-foreground">
                            Be the first to know when premium plans launch. Tell us about your needs so we can tailor the experience.
                        </p>
                    </motion.div>

                    {/* Form */}
                    <motion.form
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.15 }}
                        onSubmit={handleSubmit}
                        className="rounded-2xl glass border border-border/30 p-6 sm:p-8 space-y-5"
                    >
                        {/* Name */}
                        <div>
                            <label className="block text-sm font-medium mb-1.5">Full Name <span className="text-red-400">*</span></label>
                            <input
                                type="text"
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                                className="w-full px-4 py-2.5 rounded-xl glass border border-border/30 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                                placeholder="Your name"
                                required
                            />
                        </div>

                        {/* Email */}
                        <div>
                            <label className="block text-sm font-medium mb-1.5">Email <span className="text-red-400">*</span></label>
                            <input
                                type="email"
                                value={form.email}
                                onChange={(e) => setForm({ ...form, email: e.target.value })}
                                className="w-full px-4 py-2.5 rounded-xl glass border border-border/30 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                                placeholder="you@example.com"
                                required
                            />
                        </div>

                        {/* Plan */}
                        <div>
                            <label className="block text-sm font-medium mb-1.5">Interested Plan</label>
                            <select
                                value={form.plan}
                                onChange={(e) => setForm({ ...form, plan: e.target.value })}
                                className="w-full px-4 py-2.5 rounded-xl glass border border-border/30 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                            >
                                <option value="Creator">Creator</option>
                                <option value="Enterprise">Enterprise</option>
                            </select>
                        </div>

                        {/* Use Case */}
                        <div>
                            <label className="block text-sm font-medium mb-1.5">Primary Use Case</label>
                            <select
                                value={form.useCase}
                                onChange={(e) => setForm({ ...form, useCase: e.target.value })}
                                className="w-full px-4 py-2.5 rounded-xl glass border border-border/30 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                            >
                                <option value="">Select one...</option>
                                {useCases.map((uc) => (
                                    <option key={uc} value={uc}>{uc}</option>
                                ))}
                            </select>
                        </div>

                        {/* Estimated monthly minutes */}
                        <div>
                            <label className="block text-sm font-medium mb-1.5">Estimated Monthly Minutes</label>
                            <input
                                type="text"
                                value={form.monthlyMinutes}
                                onChange={(e) => setForm({ ...form, monthlyMinutes: e.target.value })}
                                className="w-full px-4 py-2.5 rounded-xl glass border border-border/30 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                                placeholder="e.g., 30, 60, 200+"
                            />
                        </div>

                        {/* Languages needed */}
                        <div>
                            <label className="block text-sm font-medium mb-1.5">Target Languages</label>
                            <input
                                type="text"
                                value={form.languages}
                                onChange={(e) => setForm({ ...form, languages: e.target.value })}
                                className="w-full px-4 py-2.5 rounded-xl glass border border-border/30 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                                placeholder="e.g., Hindi, Spanish, French"
                            />
                        </div>

                        {/* Additional message */}
                        <div>
                            <label className="block text-sm font-medium mb-1.5">Anything else?</label>
                            <textarea
                                value={form.message}
                                onChange={(e) => setForm({ ...form, message: e.target.value })}
                                rows={3}
                                className="w-full px-4 py-2.5 rounded-xl glass border border-border/30 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
                                placeholder="Features you'd love, feedback, questions..."
                            />
                        </div>

                        {/* Submit */}
                        <motion.button
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            type="submit"
                            disabled={loading}
                            className="w-full py-3 rounded-xl btn-gradient text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-70"
                        >
                            {loading ? (
                                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                <Send className="w-4 h-4" />
                            )}
                            {loading ? "Submitting..." : "Join Waitlist"}
                        </motion.button>
                    </motion.form>
                </div>
            </section>

            <Footer />
        </div>
    );
};

export default Waitlist;
