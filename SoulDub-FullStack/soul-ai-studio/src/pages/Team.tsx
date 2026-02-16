import React from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { motion } from "framer-motion";
import { Linkedin, Twitter, Mail } from "lucide-react";

const teamMembers = [
    {
        name: "Alex Rivera",
        role: "Founder & CEO",
        bio: "Visionary leader with 10+ years in AI and media. Passionate about democratizing content creation.",
        imageUrl: "https://images.unsplash.com/photo-1560250097-0b93528c311a?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=256&q=80",
        social: {
            twitter: "#",
            linkedin: "#"
        }
    },
    {
        name: "Sarah Chen",
        role: "CTO",
        bio: "Building distinct AI architectures. Previously at Google DeepMind and OpenAI.",
        imageUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=256&q=80",
        social: {
            twitter: "#",
            linkedin: "#"
        }
    },
    {
        name: "Michael Ross",
        role: "Head of Product",
        bio: "Turning complex technology into intuitive user experiences. Product veteran.",
        imageUrl: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=256&q=80",
        social: {
            linkedin: "#",
            mail: "michael@jusdub.ai"
        }
    },
    {
        name: "Jessica Wu",
        role: "Lead Designer",
        bio: "Crafting beautiful interfaces and seamless interactions. obsessed with pixels.",
        imageUrl: "https://images.unsplash.com/photo-1580489944761-15a19d654956?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=256&q=80",
        social: {
            twitter: "#",
            linkedin: "#"
        }
    },
    {
        name: "David Kim",
        role: "Senior AI Engineer",
        bio: "Specializing in voice synthesis and neural audio processing models.",
        imageUrl: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=256&q=80",
        social: {
            linkedin: "#"
        }
    },
    {
        name: "Emily Paton",
        role: "Marketing Director",
        bio: "Storyteller helping brands find their voice in a crowded digital landscape.",
        imageUrl: "https://images.unsplash.com/photo-1554721205-f87de6299f04?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=256&q=80",
        social: {
            twitter: "#",
            linkedin: "#",
            mail: "emily@jusdub.ai"
        }
    }
];

const Team = () => {
    return (
        <div className="min-h-screen bg-background relative overflow-hidden">
            {/* Background elements similar to Hero/Landing pages */}
            <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-b from-primary/10 via-background to-background pointer-events-none" />
            <div className="absolute -top-[20%] -right-[10%] w-[50%] h-[500px] rounded-full bg-primary/5 blur-[120px] pointer-events-none" />
            <div className="absolute top-[20%] -left-[10%] w-[40%] h-[400px] rounded-full bg-accent/5 blur-[100px] pointer-events-none" />

            <Navbar />

            <main className="pt-32 pb-24 px-4 sm:px-6 relative z-10">
                <div className="max-w-7xl mx-auto">
                    {/* Header Section */}
                    <div className="text-center max-w-3xl mx-auto mb-16">
                        <motion.h1
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.5 }}
                            className="font-display text-4xl sm:text-5xl font-bold mb-6 bg-clip-text text-transparent bg-gradient-to-r from-foreground to-foreground/70"
                        >
                            Meet the Minds Behind <span className="text-primary">JusDub</span>
                        </motion.h1>
                        <motion.p
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.5, delay: 0.1 }}
                            className="text-lg text-muted-foreground leading-relaxed"
                        >
                            We are a diverse team of engineers, designers, and creatives united by a single mission:
                            to break down language barriers and make content universally accessible through AI.
                        </motion.p>
                    </div>

                    {/* Team Grid */}
                    <div className="relative">
                        <div className="absolute inset-0 z-50 backdrop-blur-[2px] bg-background/60 flex items-center justify-center rounded-3xl">
                            <div className="glass px-6 py-3 rounded-full border border-primary/20 bg-primary/5">
                                <span className="text-xl font-display font-medium text-primary">Available Soon</span>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 opacity-60 pointer-events-none select-none filter blur-[1px]">
                            {teamMembers.map((member, index) => (
                                <motion.div
                                    key={member.name}
                                    initial={{ opacity: 0, y: 30 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.5, delay: index * 0.1 + 0.2 }}
                                    whileHover={{ y: -5 }}
                                    className="glass rounded-2xl border border-border/30 p-6 flex flex-col group relative overflow-hidden"
                                >
                                    {/* Hover gradient effect */}
                                    <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

                                    <div className="relative z-10 flex flex-col items-center text-center">
                                        <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-border/50 mb-4 shadow-lg group-hover:border-primary/50 transition-colors duration-300">
                                            <img
                                                src={member.imageUrl}
                                                alt={member.name}
                                                className="w-full h-full object-cover"
                                            />
                                        </div>

                                        <h3 className="text-xl font-bold mb-1">{member.name}</h3>
                                        <p className="text-primary text-sm font-medium mb-4">{member.role}</p>

                                        <p className="text-muted-foreground text-sm mb-6 flex-grow">
                                            {member.bio}
                                        </p>

                                        <div className="flex items-center gap-3">
                                            {member.social.twitter && (
                                                <a href={member.social.twitter} className="p-2 rounded-full glass border border-border/30 text-muted-foreground hover:text-foreground hover:border-primary/30 transition-all hover:scale-110">
                                                    <Twitter className="w-4 h-4" />
                                                    <span className="sr-only">Twitter</span>
                                                </a>
                                            )}
                                            {member.social.linkedin && (
                                                <a href={member.social.linkedin} className="p-2 rounded-full glass border border-border/30 text-muted-foreground hover:text-foreground hover:border-primary/30 transition-all hover:scale-110">
                                                    <Linkedin className="w-4 h-4" />
                                                    <span className="sr-only">LinkedIn</span>
                                                </a>
                                            )}
                                            {member.social.mail && (
                                                <a href={`mailto:${member.social.mail}`} className="p-2 rounded-full glass border border-border/30 text-muted-foreground hover:text-foreground hover:border-primary/30 transition-all hover:scale-110">
                                                    <Mail className="w-4 h-4" />
                                                    <span className="sr-only">Email</span>
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </div>

                    {/* Join Us CTA */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.6, delay: 0.8 }}
                        className="mt-24 text-center glass-strong rounded-3xl p-12 border border-border/30 relative overflow-hidden"
                    >
                        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 blur-[80px] rounded-full pointer-events-none" />
                        <div className="absolute bottom-0 left-0 w-64 h-64 bg-accent/10 blur-[80px] rounded-full pointer-events-none" />

                        <div className="relative z-10 max-w-2xl mx-auto">
                            <h2 className="text-3xl font-display font-bold mb-4">Want to join the revolution?</h2>
                            <p className="text-muted-foreground mb-8">
                                We're always looking for talented individuals who are passionate about AI, audio, and building the future of content creation.
                            </p>
                            <a
                                href="/careers"
                                className="inline-flex items-center justify-center px-8 py-3 rounded-xl btn-gradient text-white font-semibold shadow-lg shadow-primary/25 hover:shadow-primary/40 transition-all hover:-translate-y-0.5"
                            >
                                View Open Positions
                            </a>
                        </div>
                    </motion.div>
                </div>
            </main>
            <Footer />
        </div>
    );
};

export default Team;
