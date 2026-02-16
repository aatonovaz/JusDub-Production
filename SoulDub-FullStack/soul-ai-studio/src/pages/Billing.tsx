import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Navbar from "@/components/Navbar";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import {
    BarChart3, CreditCard, FileText, Settings, TrendingUp,
    Plus, Trash2, Star, Download, Mail,
    Building, Check, Crown, Zap, ArrowRight, X, Shield, Users
} from "lucide-react";
import { toast } from "sonner";
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer
} from "recharts";

// ─── Pricing Constants ───────────────────────────────────────

const COST_PER_SECOND = 0.20; // $0.20 per second of processing

const plans = [
    {
        name: "Free", icon: Zap, price: "Free", period: "forever",
        limits: { minutes: 2, requests: 100, storage: "500 MB" },
        features: ["2 min / month", "Watermarked", "3 languages", "Basic voice"],
        buttonText: "Get Started Free",
        subtitle: "Try JusDub risk-free"
    },
    {
        name: "Creator", icon: Crown, price: "Available Soon", period: "",
        limits: { minutes: 60, requests: 5000, storage: "10 GB" },
        features: ["60 min / month", "No watermark", "All languages", "Neural lip-sync", "HitL mode", "BGM preservation", "API access"],
        popular: true, availableSoon: true,
        buttonText: "Join Waitlist",
        subtitle: "For content creators & teams"
    },
    {
        name: "Enterprise", icon: Building, price: "Custom", period: "",
        limits: { minutes: Infinity, requests: Infinity, storage: "Unlimited" },
        features: ["Unlimited minutes", "Custom voices", "Full API", "Dedicated manager", "SLA 99.9%", "SOC2"],
        availableSoon: true,
        buttonText: "Contact Sales",
        subtitle: "For studios & organizations"
    },
];

// ─── Tab Definitions ─────────────────────────────────────────

const tabs = [
    { id: "usage" as const, label: "Usage Analytics", icon: BarChart3 },
    { id: "payments" as const, label: "Payment Methods", icon: CreditCard },
    { id: "history" as const, label: "Billing History", icon: FileText },
    { id: "subscription" as const, label: "Subscription", icon: Settings },
];

type TabId = (typeof tabs)[number]["id"];

// ─── Types ───────────────────────────────────────────────────

interface ProjectRecord {
    id: string;
    name: string;
    status: string;
    created_at: string;
    target_language: string;
    results: {
        processing_time_minutes?: number;
        processing_time_seconds?: number;
        processing_cost_usd?: number;
        cost_per_hour?: number;
    } | null;
}

// ─── Helpers ─────────────────────────────────────────────────

const heatColors = [
    "bg-muted/30",
    "bg-primary/20",
    "bg-primary/40",
    "bg-primary/60",
    "bg-primary/80",
];

const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
        <div className="glass rounded-lg px-3 py-2 border border-border/30 text-xs">
            <p className="font-medium mb-1">{label}</p>
            {payload.map((p: any) => (
                <p key={p.dataKey} style={{ color: p.color }}>
                    {p.dataKey === "cost" ? `Cost: $${p.value.toFixed(2)}` : `Projects: ${p.value}`}
                </p>
            ))}
        </div>
    );
};

/** Build daily aggregates from project records for the chart */
function buildDailyUsage(projects: ProjectRecord[]) {
    const map = new Map<string, { projects: number; cost: number }>();
    const now = new Date();

    // Seed 30 days
    for (let i = 29; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const key = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
        map.set(key, { projects: 0, cost: 0 });
    }

    // Fill with real data
    for (const p of projects) {
        const d = new Date(p.created_at);
        const daysDiff = Math.floor((now.getTime() - d.getTime()) / 86400000);
        if (daysDiff > 29 || daysDiff < 0) continue;
        const key = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
        const entry = map.get(key) || { projects: 0, cost: 0 };
        entry.projects += 1;
        entry.cost += p.results?.processing_cost_usd || 0;
        map.set(key, entry);
    }

    return Array.from(map.entries()).map(([date, v]) => ({
        date,
        projects: v.projects,
        cost: +v.cost.toFixed(2),
    }));
}

/** Build a 28-cell heatmap from project activity */
function buildHeatmap(projects: ProjectRecord[]) {
    const cells = new Array(28).fill(0);
    const now = new Date();
    for (const p of projects) {
        const daysDiff = Math.floor((now.getTime() - new Date(p.created_at).getTime()) / 86400000);
        if (daysDiff >= 0 && daysDiff < 28) {
            cells[27 - daysDiff] += 1; // oldest on left
        }
    }
    const maxVal = Math.max(...cells, 1);
    return cells.map((v) => Math.min(Math.floor((v / maxVal) * 4), 4));
}

// ─── Main Component ──────────────────────────────────────────

const Billing = () => {
    const { user } = useAuth();
    const [activeTab, setActiveTab] = useState<TabId>("usage");
    const [projects, setProjects] = useState<ProjectRecord[]>([]);
    const [loading, setLoading] = useState(true);

    // Payment methods
    const [cards, setCards] = useState<{ id: string; brand: string; last4: string; exp_month: number; exp_year: number; is_default: boolean }[]>([]);
    const [showAddCard, setShowAddCard] = useState(false);

    // Card Form State
    const [cardNumber, setCardNumber] = useState("");
    const [expiry, setExpiry] = useState("");
    const [cvc, setCvc] = useState("");
    const [cardholderName, setCardholderName] = useState("");
    const [errors, setErrors] = useState<{ number?: string; expiry?: string; cvc?: string; name?: string }>({});

    // Billing details
    const [billingEmail, setBillingEmail] = useState(user?.email || "");
    const [taxId, setTaxId] = useState("");

    // ── Validation Helpers ──
    const luhnCheck = (val: string) => {
        let checksum = 0;
        let j = 1;
        for (let i = val.length - 1; i >= 0; i--) {
            let calc = 0;
            calc = Number(val.charAt(i)) * j;
            if (calc > 9) {
                checksum = checksum + 1 + (calc % 10);
            } else {
                checksum = checksum + calc;
            }
            j = (j === 1) ? 2 : 1;
        }
        return (checksum % 10) === 0;
    };

    const getCardBrand = (number: string) => {
        const re = {
            visa: /^4/,
            mastercard: /^5[1-5]/,
            amex: /^3[47]/,
            discover: /^6(?:011|5)/,
        };
        if (re.visa.test(number)) return "Visa";
        if (re.mastercard.test(number)) return "Mastercard";
        if (re.amex.test(number)) return "Amex";
        if (re.discover.test(number)) return "Discover";
        return "Unknown";
    };

    const validateExpiry = (val: string) => {
        if (!val.includes("/")) return false;
        const [month, year] = val.split("/").map(Number);
        if (!month || !year) return false;
        if (month < 1 || month > 12) return false;

        const now = new Date();
        const currentYear = now.getFullYear() % 100; // 2 digits
        const currentMonth = now.getMonth() + 1;

        if (year < currentYear) return false;
        if (year === currentYear && month < currentMonth) return false;

        return true;
    };

    // ── Fetch real data ──
    useEffect(() => {
        if (!user) return;
        const fetchData = async () => {
            setLoading(true);
            try {
                // Fetch projects
                const { data, error } = await supabase
                    .from("projects")
                    .select("id, name, status, created_at, target_language, results")
                    .eq("user_id", user.id)
                    .order("created_at", { ascending: false });
                if (error) throw error;
                setProjects((data as ProjectRecord[]) || []);

                // Fetch payment methods
                const { data: cardsData } = await supabase
                    .from("payment_methods")
                    .select("*")
                    .eq("user_id", user.id)
                    .order("created_at", { ascending: false });
                if (cardsData) setCards(cardsData);

                // Fetch billing details from profile
                const { data: profile } = await supabase
                    .from("profiles")
                    .select("billing_email, tax_id")
                    .eq("id", user.id)
                    .single();
                if (profile) {
                    setBillingEmail(profile.billing_email || user.email || "");
                    setTaxId(profile.tax_id || "");
                }
            } catch (e) {
                console.error("Failed to fetch billing data:", e);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [user]);

    if (!user) return null;

    // ── Derived data ──
    const completedProjects = projects.filter((p) => p.status === "completed");
    const totalCost = completedProjects.reduce((s, p) => s + (p.results?.processing_cost_usd || 0), 0);
    const totalSeconds = completedProjects.reduce((s, p) => s + (p.results?.processing_time_seconds || 0), 0);
    const totalMinutes = totalSeconds / 60;

    const currentPlan = plans.find(
        (p) => p.name.toLowerCase() === user.plan.toLowerCase()
    ) || plans[0];
    const limitMinutes = currentPlan.limits.minutes;
    const minutesPct = limitMinutes === Infinity ? 5 : Math.min((totalMinutes / limitMinutes) * 100, 100);

    const usageData = React.useMemo(() => buildDailyUsage(projects), [projects]);
    const heatmap = React.useMemo(() => buildHeatmap(projects), [projects]);

    // Billing history = completed projects with cost
    const billingHistory = completedProjects.map((p) => ({
        id: p.id.slice(0, 8).toUpperCase(),
        fullId: p.id,
        date: new Date(p.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
        desc: `${p.name} — ${p.target_language || "Dubbed"}`,
        amount: p.results?.processing_cost_usd || 0,
        seconds: p.results?.processing_time_seconds || 0,
        status: "paid" as const,
    }));

    // ── Card Actions ──
    const handleDeleteCard = async (id: string) => {
        try {
            const { error } = await supabase.from("payment_methods").delete().eq("id", id);
            if (error) throw error;
            setCards((c) => c.filter((x) => x.id !== id));
            toast.success("Card removed");
        } catch (e) {
            toast.error("Failed to remove card");
        }
    };

    const handleSetDefault = async (id: string) => {
        try {
            // Transaction-like update: set all false, then set one true
            // Supabase doesn't support transactions in JS client easily, so we do it in two steps (not atomic but okay for this)
            await supabase.from("payment_methods").update({ is_default: false }).eq("user_id", user.id);
            const { error } = await supabase.from("payment_methods").update({ is_default: true }).eq("id", id);
            if (error) throw error;

            setCards((c) => c.map((x) => ({ ...x, is_default: x.id === id })));
            toast.success("Default card updated");
        } catch (e) {
            toast.error("Failed to update default card");
        }
    };

    const handleAddCard = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrors({});

        // 1. Validate number
        const cleanNum = cardNumber.replace(/\D/g, "");
        if (!luhnCheck(cleanNum)) {
            setErrors(prev => ({ ...prev, number: "Invalid card number" }));
            return;
        }

        // 2. Validate expiry
        if (!validateExpiry(expiry)) {
            setErrors(prev => ({ ...prev, expiry: "Invalid expiry date" }));
            return;
        }

        // 3. Validate CVC
        const brand = getCardBrand(cleanNum);
        const cvcLen = brand === "Amex" ? 4 : 3;
        if (cvc.length !== cvcLen || !/^\d+$/.test(cvc)) {
            setErrors(prev => ({ ...prev, cvc: `CVC must be ${cvcLen} digits` }));
            return;
        }

        // 4. Validate Name
        if (!cardholderName.trim()) {
            setErrors(prev => ({ ...prev, name: "Name is required" }));
            return;
        }

        try {
            const [expMonth, expYear] = expiry.split("/").map(Number);
            const fullYear = 2000 + expYear;

            const { data, error } = await supabase.from("payment_methods").insert({
                user_id: user.id,
                brand: brand,
                last4: cleanNum.slice(-4),
                exp_month: expMonth,
                exp_year: fullYear,
                is_default: cards.length === 0
            }).select().single();

            if (error) throw error;
            if (data) setCards((c) => [data, ...c]);

            setShowAddCard(false);
            setCardNumber("");
            setExpiry("");
            setCvc("");
            setCardholderName("");
            toast.success("Card added successfully");
        } catch (e) {
            console.error(e);
            toast.error("Failed to add card");
        }
    };

    const handleDownloadInvoice = (inv: (typeof billingHistory)[0]) => {
        const text = [
            `INVOICE: ${inv.id}`,
            `Date: ${inv.date}`,
            `Description: ${inv.desc}`,
            `Processing Time: ${inv.seconds.toFixed(1)}s`,
            `Rate: $${COST_PER_SECOND}/sec`,
            `Amount: $${inv.amount.toFixed(2)}`,
            `Status: ${inv.status}`,
            "",
            "Thank you for using JusDub!",
        ].join("\n");
        const blob = new Blob([text], { type: "text/plain" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `JusDub-Invoice-${inv.id}.txt`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="min-h-screen bg-background">
            <Navbar />
            <div className="pt-24 pb-16 px-4 sm:px-6">
                <div className="max-w-6xl mx-auto">
                    {/* Header */}
                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
                        <h1 className="font-display text-3xl font-bold">Billing & Usage</h1>
                        <p className="text-muted-foreground text-sm mt-1">
                            {currentPlan.name} Plan • ${COST_PER_SECOND}/sec processing rate • {user.email}
                        </p>
                    </motion.div>

                    {/* Tabs */}
                    <div className="flex flex-wrap gap-2 mb-8">
                        {tabs.map((tab) => (
                            <motion.button
                                key={tab.id}
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                onClick={() => setActiveTab(tab.id)}
                                className={`px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2 transition-all ${activeTab === tab.id
                                    ? "bg-primary/20 text-primary border border-primary/30"
                                    : "glass border border-border/30 text-muted-foreground hover:text-foreground"
                                    }`}
                            >
                                <tab.icon className="w-4 h-4" />
                                {tab.label}
                            </motion.button>
                        ))}
                    </div>

                    {loading ? (
                        <div className="flex items-center justify-center py-20 text-muted-foreground">
                            <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin mr-3" />
                            Loading billing data...
                        </div>
                    ) : (
                        <AnimatePresence mode="wait">
                            {/* ═══════════════════════════════════════════════════ */}
                            {/* USAGE ANALYTICS TAB                                */}
                            {/* ═══════════════════════════════════════════════════ */}
                            {activeTab === "usage" && (
                                <motion.div key="usage" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6">
                                    {/* Progress bars */}
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        {[
                                            {
                                                label: "Processing Time",
                                                used: totalMinutes,
                                                limit: limitMinutes,
                                                unit: "min",
                                                color: "bg-primary",
                                                display: `${totalMinutes.toFixed(1)}`,
                                            },
                                            {
                                                label: "Total Cost",
                                                used: totalCost,
                                                limit: null,
                                                unit: "",
                                                color: "bg-accent",
                                                display: `$${totalCost.toFixed(2)}`,
                                            },
                                            {
                                                label: "Credits Remaining",
                                                used: user.credits || 0,
                                                limit: null,
                                                unit: "",
                                                color: "bg-green-500",
                                                display: `$${(user.credits || 0).toFixed(2)}`,
                                            },
                                        ].map((m) => (
                                            <div key={m.label} className="glass rounded-2xl border border-border/30 p-5">
                                                <p className="text-xs text-muted-foreground mb-2">{m.label}</p>
                                                <p className="text-2xl font-bold mb-3">
                                                    {m.display}
                                                    {m.limit !== null && (
                                                        <span className="text-sm font-normal text-muted-foreground">
                                                            {" "}/ {m.limit === Infinity ? "∞" : m.limit} {m.unit}
                                                        </span>
                                                    )}
                                                </p>
                                                {m.limit !== null && (
                                                    <div className="w-full h-2 rounded-full bg-muted/30 overflow-hidden">
                                                        <motion.div
                                                            initial={{ width: 0 }}
                                                            animate={{ width: `${m.limit === Infinity ? 3 : Math.min((m.used / (m.limit as number)) * 100, 100)}%` }}
                                                            transition={{ duration: 1, ease: "easeOut" }}
                                                            className={`h-full rounded-full ${m.color}`}
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>

                                    {/* Pricing info */}
                                    <div className="glass rounded-2xl border border-border/30 p-4 flex items-center gap-3 text-xs text-muted-foreground">
                                        <Zap className="w-4 h-4 text-accent shrink-0" />
                                        <span>
                                            Processing is charged at <strong className="text-foreground">${COST_PER_SECOND}/second</strong> (${(COST_PER_SECOND * 60).toFixed(2)}/min). Cost is deducted from your credits when each job completes.
                                        </span>
                                    </div>

                                    {/* Line Chart */}
                                    <div className="glass rounded-2xl border border-border/30 p-6">
                                        <div className="flex items-center justify-between mb-4">
                                            <div>
                                                <h3 className="font-semibold text-sm">Processing Cost Over Time</h3>
                                                <p className="text-xs text-muted-foreground">Last 30 days</p>
                                            </div>
                                            <div className="flex items-center gap-1 text-xs text-primary">
                                                <TrendingUp className="w-3 h-3" />
                                                <span>${totalCost.toFixed(2)} total</span>
                                            </div>
                                        </div>
                                        <ResponsiveContainer width="100%" height={260}>
                                            <AreaChart data={usageData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                                                <defs>
                                                    <linearGradient id="colorCost" x1="0" y1="0" x2="0" y2="1">
                                                        <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                                                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                                                    </linearGradient>
                                                </defs>
                                                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border)/0.15)" />
                                                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} interval={4} />
                                                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                                                <Tooltip content={<CustomTooltip />} />
                                                <Area type="monotone" dataKey="cost" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#colorCost)" />
                                            </AreaChart>
                                        </ResponsiveContainer>
                                    </div>

                                    {/* Consumption Heatmap */}
                                    <div className="glass rounded-2xl border border-border/30 p-6">
                                        <h3 className="font-semibold text-sm mb-1">Activity Heatmap</h3>
                                        <p className="text-xs text-muted-foreground mb-4">Project activity — last 4 weeks</p>
                                        <div className="grid grid-cols-7 gap-1.5">
                                            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                                                <p key={d} className="text-[10px] text-muted-foreground text-center mb-1">{d}</p>
                                            ))}
                                            {heatmap.map((v, i) => (
                                                <motion.div
                                                    key={i}
                                                    initial={{ scale: 0 }}
                                                    animate={{ scale: 1 }}
                                                    transition={{ delay: i * 0.015 }}
                                                    className={`aspect-square rounded-md ${heatColors[v]} border border-border/10`}
                                                    title={`Intensity: ${v}/4`}
                                                />
                                            ))}
                                        </div>
                                        <div className="flex items-center gap-2 mt-3 justify-end">
                                            <span className="text-[10px] text-muted-foreground">Less</span>
                                            {heatColors.map((c, i) => (
                                                <div key={i} className={`w-3 h-3 rounded-sm ${c} border border-border/10`} />
                                            ))}
                                            <span className="text-[10px] text-muted-foreground">More</span>
                                        </div>
                                    </div>
                                </motion.div>
                            )}

                            {/* ═══════════════════════════════════════════════════ */}
                            {/* PAYMENT METHODS TAB                                */}
                            {/* ═══════════════════════════════════════════════════ */}
                            {activeTab === "payments" && (
                                <motion.div key="payments" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-4">
                                    <div className="flex items-center justify-between mb-2">
                                        <h3 className="font-semibold">Saved Payment Methods</h3>
                                        <motion.button
                                            whileHover={{ scale: 1.05 }}
                                            whileTap={{ scale: 0.95 }}
                                            onClick={() => setShowAddCard(true)}
                                            className="px-4 py-2 rounded-xl btn-gradient text-white text-sm font-medium flex items-center gap-2"
                                        >
                                            <Plus className="w-4 h-4" /> Add Card
                                        </motion.button>
                                    </div>

                                    {cards.length === 0 && (
                                        <div className="glass rounded-2xl border border-border/30 p-12 text-center">
                                            <CreditCard className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                                            <p className="text-muted-foreground">No payment methods on file</p>
                                            <p className="text-xs text-muted-foreground/60 mt-1">Add a card to enable automatic billing</p>
                                        </div>
                                    )}

                                    {cards.map((card) => (
                                        <motion.div
                                            key={card.id}
                                            layout
                                            initial={{ opacity: 0, x: -20 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            exit={{ opacity: 0, x: 20 }}
                                            className="glass rounded-2xl border border-border/30 p-5 flex items-center justify-between group"
                                        >
                                            <div className="flex items-center gap-4">
                                                <div className="w-12 h-8 rounded-lg bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
                                                    <CreditCard className="w-5 h-5 text-primary" />
                                                </div>
                                                <div>
                                                    <p className="font-medium text-sm flex items-center gap-2">
                                                        {card.brand} •••• {card.last4}
                                                        {card.is_default && (
                                                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/20 text-primary font-semibold">Default</span>
                                                        )}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">Expires {card.exp_month}/{card.exp_year % 100}</p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                {!card.is_default && (
                                                    <button
                                                        onClick={() => handleSetDefault(card.id)}
                                                        className="text-xs px-3 py-1.5 rounded-lg glass border border-border/30 text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
                                                    >
                                                        <Star className="w-3 h-3" /> Set Default
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => handleDeleteCard(card.id)}
                                                    className="text-xs px-3 py-1.5 rounded-lg glass border border-red-500/30 text-red-400 hover:text-red-300 transition-colors flex items-center gap-1"
                                                >
                                                    <Trash2 className="w-3 h-3" /> Remove
                                                </button>
                                            </div>
                                        </motion.div>
                                    ))}

                                    <div className="glass rounded-2xl border border-border/30 p-5 mt-4 flex items-center gap-3">
                                        <Shield className="w-5 h-5 text-green-400 shrink-0" />
                                        <p className="text-xs text-muted-foreground">
                                            Your payment information is encrypted and secured via Stripe. We never store your full card details.
                                        </p>
                                    </div>

                                    {/* Add Card Modal */}
                                    <AnimatePresence>
                                        {showAddCard && (
                                            <motion.div
                                                initial={{ opacity: 0 }}
                                                animate={{ opacity: 1 }}
                                                exit={{ opacity: 0 }}
                                                className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
                                                onClick={() => setShowAddCard(false)}
                                            >
                                                <motion.div
                                                    initial={{ scale: 0.9, y: 20 }}
                                                    animate={{ scale: 1, y: 0 }}
                                                    exit={{ scale: 0.9, y: 20 }}
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="glass-strong rounded-2xl border border-border/30 p-6 w-full max-w-md relative"
                                                >
                                                    <button onClick={() => setShowAddCard(false)} className="absolute top-4 right-4 text-muted-foreground hover:text-foreground">
                                                        <X className="w-5 h-5" />
                                                    </button>
                                                    <h3 className="font-semibold text-lg mb-4">Add Payment Method</h3>
                                                    <form onSubmit={handleAddCard} className="space-y-4">
                                                        <div>
                                                            <label className="text-xs text-muted-foreground block mb-1">Card Number</label>
                                                            <div className="relative">
                                                                <input
                                                                    type="text"
                                                                    placeholder="0000 0000 0000 0000"
                                                                    required
                                                                    maxLength={19}
                                                                    value={cardNumber}
                                                                    onChange={(e) => setCardNumber(e.target.value)}
                                                                    className={`w-full px-4 py-2.5 rounded-xl glass border ${errors.number ? 'border-red-500/50' : 'border-border/30'} text-sm bg-transparent focus:outline-none focus:border-primary/50`}
                                                                />
                                                                <div className="absolute right-3 top-2.5 pointer-events-none">
                                                                    {getCardBrand(cardNumber) !== "Unknown" && (
                                                                        <span className="text-xs font-semibold text-primary">{getCardBrand(cardNumber)}</span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            {errors.number && <p className="text-xs text-red-400 mt-1">{errors.number}</p>}
                                                        </div>
                                                        <div className="grid grid-cols-2 gap-3">
                                                            <div>
                                                                <label className="text-xs text-muted-foreground block mb-1">Expiry</label>
                                                                <input
                                                                    type="text"
                                                                    placeholder="MM/YY"
                                                                    required
                                                                    maxLength={5}
                                                                    value={expiry}
                                                                    onChange={(e) => setExpiry(e.target.value)}
                                                                    className={`w-full px-4 py-2.5 rounded-xl glass border ${errors.expiry ? 'border-red-500/50' : 'border-border/30'} text-sm bg-transparent focus:outline-none focus:border-primary/50`}
                                                                />
                                                                {errors.expiry && <p className="text-xs text-red-400 mt-1">{errors.expiry}</p>}
                                                            </div>
                                                            <div>
                                                                <label className="text-xs text-muted-foreground block mb-1">CVC</label>
                                                                <input
                                                                    type="text"
                                                                    placeholder="123"
                                                                    required
                                                                    maxLength={4}
                                                                    value={cvc}
                                                                    onChange={(e) => setCvc(e.target.value)}
                                                                    className={`w-full px-4 py-2.5 rounded-xl glass border ${errors.cvc ? 'border-red-500/50' : 'border-border/30'} text-sm bg-transparent focus:outline-none focus:border-primary/50`}
                                                                />
                                                                {errors.cvc && <p className="text-xs text-red-400 mt-1">{errors.cvc}</p>}
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <label className="text-xs text-muted-foreground block mb-1">Cardholder Name</label>
                                                            <input
                                                                type="text"
                                                                placeholder="John Doe"
                                                                required
                                                                value={cardholderName}
                                                                onChange={(e) => setCardholderName(e.target.value)}
                                                                className={`w-full px-4 py-2.5 rounded-xl glass border ${errors.name ? 'border-red-500/50' : 'border-border/30'} text-sm bg-transparent focus:outline-none focus:border-primary/50`}
                                                            />
                                                            {errors.name && <p className="text-xs text-red-400 mt-1">{errors.name}</p>}
                                                        </div>
                                                        <button type="submit" className="w-full py-3 rounded-xl btn-gradient text-white font-semibold text-sm">
                                                            Add Card
                                                        </button>
                                                    </form>
                                                </motion.div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </motion.div>
                            )}

                            {/* ═══════════════════════════════════════════════════ */}
                            {/* BILLING HISTORY TAB                                */}
                            {/* ═══════════════════════════════════════════════════ */}
                            {activeTab === "history" && (
                                <motion.div key="history" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                                    {billingHistory.length === 0 ? (
                                        <div className="glass rounded-2xl border border-border/30 p-12 text-center">
                                            <FileText className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                                            <p className="text-muted-foreground">No billing history yet</p>
                                            <p className="text-xs text-muted-foreground/60 mt-1">Complete a dubbing project to see charges here</p>
                                        </div>
                                    ) : (
                                        <div className="glass rounded-2xl border border-border/30 overflow-hidden">
                                            <table className="w-full">
                                                <thead>
                                                    <tr className="border-b border-border/30">
                                                        <th className="text-left py-3 px-4 text-xs text-muted-foreground font-medium">ID</th>
                                                        <th className="text-left py-3 px-4 text-xs text-muted-foreground font-medium">Date</th>
                                                        <th className="text-left py-3 px-4 text-xs text-muted-foreground font-medium hidden sm:table-cell">Description</th>
                                                        <th className="text-right py-3 px-4 text-xs text-muted-foreground font-medium hidden sm:table-cell">Time</th>
                                                        <th className="text-right py-3 px-4 text-xs text-muted-foreground font-medium">Amount</th>
                                                        <th className="text-center py-3 px-4 text-xs text-muted-foreground font-medium">Status</th>
                                                        <th className="text-right py-3 px-4 text-xs text-muted-foreground font-medium">Invoice</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {billingHistory.map((inv, i) => (
                                                        <motion.tr
                                                            key={inv.fullId}
                                                            initial={{ opacity: 0 }}
                                                            animate={{ opacity: 1 }}
                                                            transition={{ delay: i * 0.05 }}
                                                            className="border-b border-border/10 hover:bg-muted/5 transition-colors"
                                                        >
                                                            <td className="py-3 px-4 text-sm font-mono text-muted-foreground">{inv.id}</td>
                                                            <td className="py-3 px-4 text-sm text-muted-foreground">{inv.date}</td>
                                                            <td className="py-3 px-4 text-sm text-muted-foreground hidden sm:table-cell">{inv.desc}</td>
                                                            <td className="py-3 px-4 text-sm text-right text-muted-foreground hidden sm:table-cell">
                                                                {inv.seconds > 0 ? `${inv.seconds.toFixed(1)}s` : "—"}
                                                            </td>
                                                            <td className="py-3 px-4 text-sm text-right font-medium">
                                                                {inv.amount > 0 ? `$${inv.amount.toFixed(2)}` : "—"}
                                                            </td>
                                                            <td className="py-3 px-4 text-center">
                                                                <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold text-green-400 bg-green-400/10">
                                                                    Paid
                                                                </span>
                                                            </td>
                                                            <td className="py-3 px-4 text-right">
                                                                <button
                                                                    onClick={() => handleDownloadInvoice(inv)}
                                                                    className="text-primary hover:text-primary/80 transition-colors"
                                                                    title="Download Invoice"
                                                                >
                                                                    <Download className="w-4 h-4" />
                                                                </button>
                                                            </td>
                                                        </motion.tr>
                                                    ))}
                                                </tbody>
                                            </table>

                                            {/* Summary row */}
                                            <div className="border-t border-border/30 px-4 py-3 flex items-center justify-between text-sm">
                                                <span className="text-muted-foreground">{billingHistory.length} transaction{billingHistory.length !== 1 ? "s" : ""}</span>
                                                <span className="font-bold">Total: ${totalCost.toFixed(2)}</span>
                                            </div>
                                        </div>
                                    )}
                                </motion.div>
                            )}

                            {/* ═══════════════════════════════════════════════════ */}
                            {/* SUBSCRIPTION TAB                                   */}
                            {/* ═══════════════════════════════════════════════════ */}
                            {activeTab === "subscription" && (
                                <motion.div key="subscription" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6">
                                    {/* Plan Cards */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        {plans.map((plan, i) => {
                                            const isCurrent = plan.name.toLowerCase() === user.plan.toLowerCase();
                                            return (
                                                <motion.div
                                                    key={plan.name}
                                                    initial={{ opacity: 0, y: 20 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    transition={{ delay: i * 0.1 }}
                                                    whileHover={{ y: -4 }}
                                                    className={`glass rounded-2xl border p-6 flex flex-col relative overflow-hidden ${isCurrent ? "border-primary/50 ring-1 ring-primary/20" : "border-border/30"
                                                        }`}
                                                >
                                                    {isCurrent && (
                                                        <div className="absolute top-3 right-3 text-[10px] px-2 py-0.5 rounded-full bg-primary/20 text-primary font-semibold">
                                                            Current
                                                        </div>
                                                    )}
                                                    <plan.icon className={`w-7 h-7 mb-3 ${plan.popular ? "text-accent" : "text-primary"}`} />
                                                    <h3 className="font-display text-xl font-bold">{plan.name}</h3>
                                                    <p className="text-2xl font-bold mt-2">
                                                        {plan.price}
                                                        {plan.period && <span className="text-sm font-normal text-muted-foreground">{plan.period}</span>}
                                                    </p>
                                                    {plan.availableSoon ? (
                                                        <div className="mt-4 flex-1 flex items-center justify-center">
                                                            <p className="text-sm text-muted-foreground/50 italic">Available Soon</p>
                                                        </div>
                                                    ) : (
                                                        <ul className="mt-4 space-y-2 flex-1">
                                                            {plan.features.map((f) => (
                                                                <li key={f} className="text-xs text-muted-foreground flex items-center gap-2">
                                                                    <Check className="w-3 h-3 text-primary shrink-0" /> {f}
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    )}
                                                    <p className="text-muted-foreground text-sm mt-1 mb-4 h-10">{plan.subtitle}</p>
                                                    <button
                                                        disabled={isCurrent || plan.price === "Available Soon" && plan.name !== "Creator"}
                                                        onClick={() => toast.info(`Switching to ${plan.name} plan — coming soon!`)}
                                                        className={`mt-4 w-full py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-all ${isCurrent
                                                            ? "glass border border-border/30 text-muted-foreground cursor-default"
                                                            : plan.price === "Available Soon" && plan.name !== "Creator"
                                                                ? "glass border border-border/30 text-muted-foreground/50 cursor-not-allowed"
                                                                : "btn-gradient text-white hover:shadow-lg"
                                                            }`}
                                                    >
                                                        {isCurrent ? "Current Plan" : plan.buttonText}
                                                    </button>
                                                </motion.div>
                                            );
                                        })}
                                    </div>

                                    {/* Usage Summary */}
                                    <div className="glass rounded-2xl border border-border/30 p-6">
                                        <h3 className="font-semibold text-sm mb-3">Usage Summary</h3>
                                        <div className="space-y-3">
                                            <div className="flex items-center justify-between py-2 border-b border-border/10">
                                                <span className="text-sm text-muted-foreground">Total processing time</span>
                                                <span className="text-sm font-medium">{totalMinutes.toFixed(1)} min ({totalSeconds.toFixed(1)}s)</span>
                                            </div>
                                            <div className="flex items-center justify-between py-2 border-b border-border/10">
                                                <span className="text-sm text-muted-foreground">Total cost incurred</span>
                                                <span className="text-sm font-medium">${totalCost.toFixed(2)}</span>
                                            </div>
                                            <div className="flex items-center justify-between py-2 border-b border-border/10">
                                                <span className="text-sm text-muted-foreground">Rate</span>
                                                <span className="text-sm font-medium">${COST_PER_SECOND}/sec (${(COST_PER_SECOND * 60).toFixed(2)}/min)</span>
                                            </div>
                                            <div className="flex items-center justify-between py-2">
                                                <span className="text-sm text-muted-foreground">Credits remaining</span>
                                                <span className="text-sm font-bold text-primary">${(user.credits || 0).toFixed(2)}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Billing Details */}
                                    <div className="glass rounded-2xl border border-border/30 p-6">
                                        <h3 className="font-semibold text-sm mb-4">Billing Details</h3>
                                        <div className="space-y-4">
                                            <div>
                                                <label className="text-xs text-muted-foreground block mb-1 flex items-center gap-1">
                                                    <Mail className="w-3 h-3" /> Billing Email
                                                </label>
                                                <input
                                                    type="email"
                                                    value={billingEmail}
                                                    onChange={(e) => setBillingEmail(e.target.value)}
                                                    className="w-full sm:w-96 px-4 py-2.5 rounded-xl glass border border-border/30 text-sm bg-transparent focus:outline-none focus:border-primary/50"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-xs text-muted-foreground block mb-1 flex items-center gap-1">
                                                    <Building className="w-3 h-3" /> Tax ID / VAT Number
                                                </label>
                                                <input
                                                    type="text"
                                                    value={taxId}
                                                    onChange={(e) => setTaxId(e.target.value)}
                                                    placeholder="e.g. EU123456789"
                                                    className="w-full sm:w-96 px-4 py-2.5 rounded-xl glass border border-border/30 text-sm bg-transparent focus:outline-none focus:border-primary/50"
                                                />
                                            </div>
                                            <button
                                                onClick={async () => {
                                                    try {
                                                        const { error } = await supabase
                                                            .from("profiles")
                                                            .update({ billing_email: billingEmail, tax_id: taxId })
                                                            .eq("id", user.id);
                                                        if (error) throw error;
                                                        toast.success("Billing details saved to database");
                                                    } catch (e) {
                                                        console.error("Failed to save billing details:", e);
                                                        toast.error("Failed to save billing details");
                                                    }
                                                }}
                                                className="px-5 py-2.5 rounded-xl btn-gradient text-white text-sm font-medium"
                                            >
                                                Save Changes
                                            </button>
                                        </div>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    )}

                    {/* ═══════════════════════════════════════════════════ */}
                    {/* TEAM TAB                                           */}
                    {/* ═══════════════════════════════════════════════════ */}
                </div>
            </div>
        </div>
    );
};

export default Billing;
