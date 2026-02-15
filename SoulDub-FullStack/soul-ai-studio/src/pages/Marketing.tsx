
import { motion } from "framer-motion";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const Marketing = () => {
    return (
        <div className="min-h-screen bg-background text-foreground overflow-x-hidden">
            <Navbar />
            <div className="pt-32 pb-20 px-6 text-center">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8 }}
                >
                    <h1 className="font-display text-4xl sm:text-5xl font-bold mb-6">
                        Marketing <span className="text-gradient">Campaigns</span>
                    </h1>
                    <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-12">
                        Localize ad campaigns and promotional videos for global markets instantly.
                    </p>
                    <div className="inline-block px-6 py-3 rounded-full bg-primary/10 text-primary border border-primary/20 font-medium">
                        Available Soon
                    </div>
                </motion.div>
            </div>
            <Footer />
        </div>
    );
};

export default Marketing;
