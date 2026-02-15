import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/services/api";
import Navbar from "@/components/Navbar";
import {
  BarChart3, Clock, Zap, FolderOpen, Plus, Trash2, Download,
  LogOut, User, Key, CreditCard, ArrowRight, Film, Loader2
} from "lucide-react";

interface Project {
  _id: string;
  name: string;
  targetLanguage: string;
  status: string;
  createdAt: string;
  originalFileName: string;
}

const AnimatedCounter = ({ value, duration = 1500 }: { value: number; duration?: number }) => {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let start = 0;
    const increment = value / (duration / 16);
    const timer = setInterval(() => {
      start += increment;
      if (start >= value) {
        setCount(value);
        clearInterval(timer);
      } else {
        setCount(Math.floor(start));
      }
    }, 16);
    return () => clearInterval(timer);
  }, [value, duration]);
  return <span>{count}</span>;
};

const Dashboard = () => {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"projects" | "api" | "settings">("projects");
  const [apiKey, setApiKey] = useState<string | null>(null);

  useEffect(() => {
    loadProjects();
    refreshUser();
    loadApiKey();
  }, []);

  const loadApiKey = async () => {
    try {
      const key = await api.getApiKey();
      setApiKey(key);
    } catch (err) {
      console.error("Failed to load API key", err);
    }
  };

  const loadProjects = async () => {
    try {
      const data = await api.getProjects();
      if (data && Array.isArray(data.projects)) {
        setProjects(data.projects);
      } else {
        setProjects([]);
      }
    } catch (err) {
      console.error(err);
      setProjects([]);
    }
    setLoading(false);
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteProject(id);
      setProjects(projects.filter(p => p._id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  const statusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-green-400 bg-green-400/10 animate-none';
      case 'processing': return 'text-blue-400 bg-blue-400/10 animate-pulse';
      case 'review': return 'text-yellow-400 bg-yellow-400/10';
      case 'failed': return 'text-red-400 bg-red-400/10';
      default: return 'text-muted-foreground bg-muted/50';
    }
  };



  const getPlanName = (plan: string) => {
    const p = plan.toLowerCase();
    if (p === 'pro') return 'Creator';
    if (p === 'ent' || p === 'enterprise') return 'Enterprise';
    return plan.charAt(0).toUpperCase() + plan.slice(1);
  };

  // No need to check for user here as ProtectedRoute handles it
  if (!user) return null;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <div className="pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="font-display text-3xl font-bold">Welcome, {user.name}</h1>
              <p className="text-muted-foreground text-sm mt-1">
                {getPlanName(user.plan)} Plan • {user.email}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Link to="/studio">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-5 py-2.5 rounded-xl btn-gradient text-white text-sm font-semibold flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" /> New Project
                </motion.button>
              </Link>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => { logout(); navigate("/"); }}
                className="p-2.5 rounded-xl glass border border-border/30 text-muted-foreground hover:text-foreground transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </motion.button>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
            {[
              { icon: Clock, label: "Total Minutes Dubbed", value: user.totalMinutesDubbed || 0, suffix: " min", color: "primary" },
              { icon: Zap, label: "Credits Remaining", value: user.credits, suffix: " min", color: "accent" },
              { icon: FolderOpen, label: "Projects Completed", value: user.projectsCompleted || 0, suffix: "", color: "primary" },
            ].map((stat, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                whileHover={{ y: -4 }}
                className="rounded-2xl glass border border-border/30 p-6 relative overflow-hidden group"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <stat.icon className={`w-6 h-6 mb-3 ${stat.color === 'accent' ? 'text-accent' : 'text-primary'}`} />
                <p className="text-3xl font-bold mb-1">
                  <AnimatedCounter value={stat.value} />{stat.suffix}
                </p>
                <p className="text-xs text-muted-foreground">{stat.label}</p>
              </motion.div>
            ))}
          </div>

          {/* Tabs */}
          <div className="flex gap-2 mb-6">
            {[
              { id: "projects" as const, label: "Projects", icon: Film },
              { id: "api" as const, label: "API Keys", icon: Key },
              { id: "settings" as const, label: "Settings", icon: User },
            ].map((tab) => (
              <motion.button
                key={tab.id}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setActiveTab(tab.id)}
                className={`
                  px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2 transition-all
                  ${activeTab === tab.id
                    ? "bg-primary/20 text-primary border border-primary/30"
                    : "glass border border-border/30 text-muted-foreground hover:text-foreground"
                  }
                `}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </motion.button>
            ))}
          </div>

          {/* Content */}
          {activeTab === "projects" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="rounded-2xl glass border border-border/30 overflow-hidden"
            >
              {loading ? (
                <div className="p-12 text-center">
                  <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-3" />
                  <p className="text-muted-foreground text-sm">Loading projects...</p>
                </div>
              ) : projects.length === 0 ? (
                <div className="p-12 text-center">
                  <FolderOpen className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                  <p className="text-muted-foreground mb-4">No projects yet</p>
                  <Link to="/studio">
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      className="px-5 py-2.5 rounded-xl btn-gradient text-white text-sm font-medium inline-flex items-center gap-2"
                    >
                      Create Your First Project <ArrowRight className="w-4 h-4" />
                    </motion.button>
                  </Link>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-border/30">
                        <th className="text-left py-3 px-4 text-xs text-muted-foreground font-medium">Project</th>
                        <th className="text-left py-3 px-4 text-xs text-muted-foreground font-medium">Language</th>
                        <th className="text-left py-3 px-4 text-xs text-muted-foreground font-medium">Status</th>
                        <th className="text-left py-3 px-4 text-xs text-muted-foreground font-medium">Date</th>
                        <th className="text-right py-3 px-4 text-xs text-muted-foreground font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {projects.map((project, i) => (
                        <motion.tr
                          key={project._id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: i * 0.05 }}
                          className="border-b border-border/10 hover:bg-muted/5 transition-colors"
                        >
                          <td className="py-3 px-4">
                            <p className="font-medium text-sm">{project.name}</p>
                            <p className="text-xs text-muted-foreground">{project.originalFileName}</p>
                          </td>
                          <td className="py-3 px-4 text-sm">{project.targetLanguage}</td>
                          <td className="py-3 px-4">
                            <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${statusColor(project.status)}`}>
                              {project.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-xs text-muted-foreground">
                            {new Date(project.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {project.status === 'completed' && (
                                <button className="p-1.5 rounded-lg text-muted-foreground hover:text-primary transition-colors">
                                  <Download className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                onClick={() => handleDelete(project._id)}
                                className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === "api" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="rounded-2xl glass border border-border/30 p-8"
            >
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="font-display text-lg font-bold">API Management</h3>
                  <p className="text-sm text-muted-foreground">Manage your API keys for programmatic access</p>
                </div>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={async () => {
                    try {
                      const key = await api.generateApiKey();
                      setApiKey(key);
                    } catch (err) {
                      console.error("Failed to generate key", err);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-primary/20 text-primary text-sm font-medium border border-primary/30 flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" /> {apiKey ? "Regenerate Key" : "Generate Key"}
                </motion.button>
              </div>

              {apiKey ? (
                <div className="rounded-xl bg-muted/20 p-6">
                  <p className="text-sm text-muted-foreground mb-2">Your API Key</p>
                  <div className="flex items-center gap-3">
                    <code className="flex-1 bg-background/50 p-3 rounded-lg font-mono text-sm border border-border/30">
                      {apiKey}
                    </code>
                    <button
                      onClick={() => navigator.clipboard.writeText(apiKey)}
                      className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                    >
                      <Key className="w-5 h-5 text-primary" />
                    </button>
                  </div>
                  <div className="mt-4 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg flex gap-3">
                    <Zap className="w-5 h-5 text-yellow-500 flex-shrink-0" />
                    <p className="text-xs text-yellow-500/90">
                      Keep this key secret. It allows full access to your account programmatically.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-muted/20 p-6 text-center">
                  <Key className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">No API keys generated yet</p>
                  <p className="text-xs text-muted-foreground/50 mt-1">Generate a key to access the SoulDub API</p>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === "settings" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="rounded-2xl glass border border-border/30 p-8 space-y-8"
            >
              <div>
                <h3 className="font-display text-lg font-bold mb-4">Profile Settings</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-muted-foreground mb-1">Name</label>
                    <input
                      type="text"
                      defaultValue={user.name}
                      className="w-full px-4 py-3 rounded-xl glass border border-border/50 bg-transparent text-foreground focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-muted-foreground mb-1">Email</label>
                    <input
                      type="email"
                      defaultValue={user.email}
                      disabled
                      className="w-full px-4 py-3 rounded-xl glass border border-border/50 bg-transparent text-muted-foreground text-sm cursor-not-allowed"
                    />
                  </div>
                </div>
              </div>

              <div>
                <h3 className="font-display text-lg font-bold mb-4 flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-primary" /> Current Plan
                </h3>
                <div className="rounded-xl glass border border-primary/30 p-4 flex items-center justify-between">
                  <div>
                    <p className="font-medium">{getPlanName(user.plan)} Plan</p>
                    <p className="text-xs text-muted-foreground">{user.credits} minutes remaining</p>
                  </div>
                  <Link to="/pricing">
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      className="px-4 py-2 rounded-xl btn-gradient text-white text-xs font-medium"
                    >
                      Upgrade
                    </motion.button>
                  </Link>
                </div>
              </div>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="px-6 py-3 rounded-xl btn-gradient text-white font-medium text-sm"
              >
                Save Changes
              </motion.button>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
