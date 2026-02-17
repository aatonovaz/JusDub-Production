
import { motion, useInView } from "framer-motion";
import { useRef, useState } from "react";
import { Play, Pause, Volume2, VolumeX } from "lucide-react";

const samples = [
    {
        title: "Original (Telugu)",
        file: "original.mp4",
        lang: "Telugu",
        accent: "original",
        color: "from-blue-500 to-indigo-600",
        lipSynced: false,
        badge: ""
    },
    {
        title: "Hindi (Hyderabad)",
        file: "Hyderabadi-Hindi.mp4",
        lang: "Hindi",
        accent: "Deccani • Lip-Synced",
        color: "from-pink-500 to-rose-600",
        lipSynced: true,
        badge: "✨ Lip-Synced"
    },
    {
        title: "Hindi (Delhi)",
        file: "Delhi-Hindi.mp4",
        lang: "Hindi",
        accent: "North Indian",
        color: "from-orange-500 to-red-600",
        lipSynced: false,
        badge: ""
    },
    {
        title: "Tamil (Chennai)",
        file: "Chennai-Tamil.mp4",
        lang: "Tamil",
        accent: "South Indian",
        color: "from-violet-500 to-purple-600",
        lipSynced: false,
        badge: ""
    },
    {
        title: "Malayalam (Thiruvananthapuram)",
        file: "Thiruvananthapuram-Malayalam.mp4",
        lang: "Malayalam",
        accent: "South Indian",
        color: "from-emerald-500 to-teal-600",
        lipSynced: false,
        badge: ""
    },
    {
        title: "Kannada (Bangalore)",
        file: "banglore-kannada.mp4",
        lang: "Kannada",
        accent: "South Indian",
        color: "from-cyan-500 to-blue-600",
        lipSynced: false,
        badge: ""
    }
];

const ShowcaseSection = () => {
    const ref = useRef(null);
    const isInView = useInView(ref, { once: true, margin: "-80px" });

    return (
        <section className="relative py-12 sm:py-16 lg:py-20 px-4 sm:px-6" ref={ref}>
            {/* Background Glow */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-[160px] pointer-events-none" />

            <div className="max-w-7xl mx-auto relative z-10">
                <motion.div
                    className="text-center mb-16"
                    initial={{ opacity: 0, y: 30 }}
                    animate={isInView ? { opacity: 1, y: 0 } : {}}
                    transition={{ duration: 0.7 }}
                >
                    <h2 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold mb-6">
                        See JusDub in <span className="text-gradient">Action</span>
                    </h2>
                    <p className="text-muted-foreground text-lg max-w-2xl mx-auto leading-relaxed">
                        Watch how our AI transforms content across different Indian dialects while preserving the original emotion.
                    </p>
                    <p className="text-muted-foreground/60 text-xs mt-3">
                        Video courtesy of{" "}
                        <a href="https://www.youtube.com/@PrasadTechinTelugu" target="_blank" rel="noopener noreferrer" className="text-primary/70 hover:text-primary underline underline-offset-2 transition-colors">
                            PrasadTechinTelugu
                        </a>
                        {" "}— Prasad Devarakonda. Used with permission for demonstration purposes only. All original video rights belong to the creator.
                    </p>
                </motion.div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                    {samples.map((sample, i) => (
                        <VideoCard key={i} sample={sample} index={i} isInView={isInView} />
                    ))}
                </div>
            </div>
        </section>
    );
};

const VideoCard = ({ sample, index, isInView }: { sample: any, index: number, isInView: boolean }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [isHovered, setIsHovered] = useState(false);

    const togglePlay = () => {
        if (videoRef.current) {
            if (isPlaying) {
                videoRef.current.pause();
            } else {
                videoRef.current.play();
            }
            setIsPlaying(!isPlaying);
        }
    };

    const toggleMute = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (videoRef.current) {
            videoRef.current.muted = !isMuted;
            setIsMuted(!isMuted);
        }
    };

    return (
        <motion.div
            className={`group relative rounded-2xl overflow-hidden bg-white/[0.02] border shadow-2xl shadow-black/20 ${sample.lipSynced ? "border-pink-500/40 ring-2 ring-pink-500/20" : "border-white/[0.08] hover:border-white/[0.15]"}`}
            initial={{ opacity: 0, y: 40 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ delay: index * 0.1, duration: 0.6 }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* Lip-Synced Badge */}
            {sample.lipSynced && (
                <div className="absolute top-3 right-3 z-20">
                    <div className="px-3 py-1 rounded-full text-[11px] font-bold tracking-wide bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-lg shadow-pink-500/30 animate-pulse">
                        {sample.badge}
                    </div>
                </div>
            )}

            {/* Aspect Ratio Container */}
            <div className="aspect-video relative bg-black">
                <video
                    ref={videoRef}
                    src={`/samples/${sample.file}`}
                    className="w-full h-full object-cover"
                    loop
                    playsInline
                    poster=""
                    onClick={togglePlay}
                    onEnded={() => setIsPlaying(false)}
                />

                {/* Play Button Overlay */}
                <div
                    className={`absolute inset-0 flex items-center justify-center bg-black/30 transition-opacity duration-300 ${isPlaying ? "opacity-0 group-hover:opacity-100" : "opacity-100"}`}
                    onClick={togglePlay}
                >
                    <motion.div
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.95 }}
                        className="w-16 h-16 rounded-full glass-strong flex items-center justify-center cursor-pointer backdrop-blur-md"
                    >
                        {isPlaying ? (
                            <Pause className="w-6 h-6 text-white fill-current" />
                        ) : (
                            <Play className="w-6 h-6 text-white fill-current ml-1" />
                        )}
                    </motion.div>
                </div>

                {/* Controls Overlay */}
                <div className={`absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 via-black/40 to-transparent transition-opacity duration-300 ${isHovered || !isPlaying ? "opacity-100" : "opacity-0"}`}>
                    <div className="flex items-end justify-between">
                        <div>
                            <div className={`text-[10px] font-bold uppercase tracking-wider mb-1 bg-gradient-to-r ${sample.color} bg-clip-text text-transparent`}>
                                {sample.lang}
                            </div>
                            <h3 className="text-white font-display font-bold text-lg leading-tight">{sample.title}</h3>
                            <p className="text-white/70 text-xs mt-1">{sample.accent}</p>
                        </div>

                        <button
                            onClick={toggleMute}
                            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
                        >
                            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                        </button>
                    </div>
                </div>
            </div>
        </motion.div>
    );
};

export default ShowcaseSection;
