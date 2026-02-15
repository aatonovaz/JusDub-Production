import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const Status = () => {
    return (
        <div className="min-h-screen bg-background">
            <Navbar />
            <div className="pt-32 pb-20 px-4 sm:px-6 max-w-7xl mx-auto">
                <h1 className="font-display text-4xl font-bold mb-6">System Status</h1>
                <div className="glass p-8 rounded-2xl border border-border/30">
                    <p className="text-xl text-muted-foreground text-center py-12">Available Soon</p>
                </div>
            </div>
            <Footer />
        </div>
    );
};

export default Status;
