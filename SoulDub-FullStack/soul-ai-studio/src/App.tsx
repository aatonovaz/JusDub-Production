import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/components/ThemeProvider";
import ProtectedRoute from "@/components/ProtectedRoute";
import ConsentModal from "@/components/ConsentModal";
import { AnimatePresence } from "framer-motion";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Studio from "./pages/Studio";
import Dashboard from "./pages/Dashboard";
import Billing from "./pages/Billing";
import Pricing from "./pages/Pricing";
import Demo from "./pages/Demo";
import Docs from "./pages/Docs";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import Product from "./pages/Product";
import Resources from "./pages/Resources";
import Blog from "./pages/Blog";
import Support from "./pages/Support";
import Status from "./pages/Status";
import Company from "./pages/Company";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Team from "./pages/Team";
import FilmTV from "./pages/FilmTV";
import ELearning from "./pages/ELearning";
import SocialMedia from "./pages/SocialMedia";
import Streaming from "./pages/Streaming";
import Podcasts from "./pages/Podcasts";
import Marketing from "./pages/Marketing";
import Waitlist from "./pages/Waitlist";

const queryClient = new QueryClient();

import { useAuth } from "@/contexts/AuthContext";

// Separated so useAuth can be called inside AuthProvider
const AppContent = () => {
  const { needsConsent, acceptTerms, user } = useAuth();
  return (
    <>
      {needsConsent && (
        <ConsentModal onAccept={acceptTerms} userName={user?.name} />
      )}
      <AnimatePresence mode="wait">
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/studio" element={<ProtectedRoute><Studio /></ProtectedRoute>} />
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/billing" element={<ProtectedRoute><Billing /></ProtectedRoute>} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/waitlist" element={<Waitlist />} />
          <Route path="/demo" element={<Demo />} />
          <Route path="/docs" element={<Docs />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/product" element={<Product />} />
          <Route path="/resources" element={<Resources />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/support" element={<Support />} />
          <Route path="/status" element={<Status />} />
          <Route path="/company" element={<Company />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/team" element={<Team />} />

          {/* Use Cases Routes */}
          <Route path="/film-tv" element={<FilmTV />} />
          <Route path="/e-learning" element={<ELearning />} />
          <Route path="/social-media" element={<SocialMedia />} />
          <Route path="/streaming" element={<Streaming />} />
          <Route path="/podcasts" element={<Podcasts />} />
          <Route path="/marketing" element={<Marketing />} />

          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AnimatePresence>
    </>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <ThemeProvider defaultTheme="dark" storageKey="vite-ui-theme">
          <AuthProvider>
            <AppContent />
          </AuthProvider>
        </ThemeProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;

