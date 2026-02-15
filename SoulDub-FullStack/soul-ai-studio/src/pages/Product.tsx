import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const Product = () => {
    return (
        <div className="min-h-screen bg-background">
            <Navbar />
            <div className="pt-32 pb-20 px-4 sm:px-6 max-w-7xl mx-auto">
                <h1 className="font-display text-4xl font-bold mb-6">Product</h1>
                <p className="text-muted-foreground">Product overview coming soon.</p>
            </div>
            <Footer />
        </div>
    );
};

export default Product;
