import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const Company = () => {
    return (
        <div className="min-h-screen bg-background">
            <Navbar />
            <div className="pt-32 pb-20 px-4 sm:px-6 max-w-7xl mx-auto">
                <h1 className="font-display text-4xl font-bold mb-6">Company</h1>
                <p className="text-muted-foreground">Company information coming soon.</p>
            </div>
            <Footer />
        </div>
    );
};

export default Company;
