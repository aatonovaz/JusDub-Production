import React, { useEffect, useState } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { motion } from "framer-motion";
import { CheckCircle2, AlertCircle, Clock, Activity, Server, Database, Globe, Cpu } from "lucide-react";
import { api } from "@/services/api";
import { toast } from "sonner";

// Icon mapping
const iconMap: Record<string, any> = {
    Globe,
    Server,
    Database,
    Cpu,
    Activity
};

interface ServiceStatus {
    name: string;
    status: string;
    icon: string;
}

interface Incident {
    id: number;
    title: string;
    status: string;
    date: string;
    duration: string;
    description: string;
}

interface StatusData {
    overall_status: string;
    services: ServiceStatus[];
    incidents: Incident[];
}

const Status = () => {
    const [data, setData] = useState<StatusData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchStatus = async () => {
            try {
                const res = await api.getStatus();
                setData(res);
            } catch (error) {
                console.error("Failed to fetch status:", error);
                toast.error("Failed to load system status");
            } finally {
                setLoading(false);
            }
        };

        fetchStatus();
    }, []);

    if (loading) {
        return (
            <div className="min-h-screen bg-background">
                <Navbar />
                <div className="pt-32 flex justify-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
            </div>
        );
    }

    if (!data) return null;

    const allOperational = data.overall_status === "operational";

    return (
        <div className="min-h-screen bg-background relative overflow-hidden">
            {/* Background elements */}
            <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-b from-primary/10 via-background to-background pointer-events-none" />
            <div className="absolute -top-[20%] -right-[10%] w-[50%] h-[500px] rounded-full bg-primary/5 blur-[120px] pointer-events-none" />

            <Navbar />

            <main className="pt-32 pb-24 px-4 sm:px-6 relative z-10">
                <div className="max-w-4xl mx-auto">

                    {/* Header & Overall Status */}
                    <div className="text-center mb-16">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.5 }}
                            className="inline-flex items-center gap-3 px-6 py-3 rounded-full glass border border-primary/20 bg-primary/5 mb-8"
                        >
                            {allOperational ? (
                                <>
                                    <div className="relative">
                                        <div className="absolute inset-0 bg-green-500 blur-[8px] opacity-50 rounded-full animate-pulse" />
                                        <CheckCircle2 className="w-6 h-6 text-green-500 relative z-10" />
                                    </div>
                                    <span className="text-lg font-medium text-foreground">All systems operational</span>
                                </>
                            ) : (
                                <>
                                    <AlertCircle className="w-6 h-6 text-yellow-500" />
                                    <span className="text-lg font-medium text-foreground">Partial outage</span>
                                </>
                            )}
                        </motion.div>

                        <motion.h1
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.1 }}
                            className="font-display text-4xl sm:text-5xl font-bold mb-4"
                        >
                            System Status
                        </motion.h1>
                        <motion.p
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.2 }}
                            className="text-muted-foreground"
                        >
                            Live updates on the status of JusDub services and API.
                        </motion.p>
                    </div>

                    {/* Services Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-16">
                        {data.services.map((service, index) => {
                            const Icon = iconMap[service.icon] || Activity;
                            return (
                                <motion.div
                                    key={service.name}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: index * 0.1 + 0.3 }}
                                    className="glass p-6 rounded-2xl border border-border/30 flex items-center justify-between group hover:border-primary/20 transition-all"
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="p-3 rounded-xl bg-primary/5 text-primary">
                                            <Icon className="w-5 h-5" />
                                        </div>
                                        <span className="font-medium">{service.name}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className={`w-2 h-2 rounded-full ${service.status === 'operational' ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]' : 'bg-yellow-500'}`} />
                                        <span className={`text-sm ${service.status === 'operational' ? 'text-green-500' : 'text-yellow-500'}`}>
                                            {service.status === 'operational' ? 'Operational' : 'Issues'}
                                        </span>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>

                    {/* Incident History */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.8 }}
                    >
                        <h2 className="text-2xl font-display font-bold mb-6 flex items-center gap-3">
                            <Clock className="w-6 h-6 text-muted-foreground" />
                            Incident History
                        </h2>

                        <div className="space-y-4">
                            {data.incidents.length > 0 ? (
                                data.incidents.map((incident) => (
                                    <div key={incident.id} className="glass p-6 rounded-2xl border border-border/30">
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                                            <div>
                                                <h3 className="text-lg font-semibold mb-1">{incident.title}</h3>
                                                <p className="text-sm text-muted-foreground">{incident.date} • Duration: {incident.duration}</p>
                                            </div>
                                            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border ${incident.status === 'resolved' || incident.status === 'completed'
                                                ? 'bg-green-500/10 text-green-500 border-green-500/20'
                                                : 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20'
                                                }`}>
                                                {incident.status === 'resolved' && <CheckCircle2 className="w-3 h-3" />}
                                                {incident.status.charAt(0).toUpperCase() + incident.status.slice(1)}
                                            </div>
                                        </div>
                                        <p className="text-muted-foreground text-sm leading-relaxed">
                                            {incident.description}
                                        </p>
                                    </div>
                                ))
                            ) : (
                                <div className="glass p-8 rounded-2xl border border-border/30 text-center">
                                    <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-4 opacity-50" />
                                    <h3 className="text-lg font-medium mb-1">No incidents reported</h3>
                                    <p className="text-muted-foreground">All systems have been operational for the last 90 days.</p>
                                </div>
                            )}
                        </div>
                    </motion.div>

                </div>
            </main>
            <Footer />
        </div>
    );
};

export default Status;
