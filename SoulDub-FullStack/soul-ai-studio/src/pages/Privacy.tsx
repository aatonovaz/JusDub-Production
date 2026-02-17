import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const Privacy = () => {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-32 pb-20 px-4 sm:px-6 max-w-4xl mx-auto">
        <h1 className="font-display text-4xl font-bold mb-2">Privacy Policy</h1>
        <p className="text-muted-foreground mb-10 text-sm">Last updated: February 17, 2026</p>

        <div className="glass p-8 sm:p-10 rounded-2xl border border-border/30 space-y-8 text-foreground/90 text-sm leading-relaxed">

          <section>
            <h2 className="font-display text-xl font-semibold mb-3">1. Who We Are</h2>
            <p>
              JusDub ("we", "us", "our") is an AI-powered video dubbing platform operated by JusDub (India). This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our website, applications, and services (collectively, the "Service").
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold mb-3">2. Information We Collect</h2>
            <h3 className="font-semibold text-base mt-4 mb-2">2.1 Information You Provide</h3>
            <ul className="list-disc pl-6 space-y-1">
              <li><strong>Account Data:</strong> Name, email address, and profile photo from your Google account when you sign in via Google OAuth.</li>
              <li><strong>Uploaded Content:</strong> Audio and video files you submit for dubbing processing.</li>
              <li><strong>Waitlist & Forms:</strong> Name, email, use case, language preferences, and feedback submitted through our waitlist or contact forms.</li>
              <li><strong>Communications:</strong> Messages, feedback, and support requests you send to us.</li>
            </ul>

            <h3 className="font-semibold text-base mt-4 mb-2">2.2 Information Collected Automatically</h3>
            <ul className="list-disc pl-6 space-y-1">
              <li><strong>Usage Data:</strong> Pages visited, features used, dubbing jobs processed, credits consumed, timestamps, and referral sources.</li>
              <li><strong>Device & Browser Data:</strong> IP address, browser type, operating system, device identifiers, and screen resolution.</li>
              <li><strong>Cookies & Local Storage:</strong> Authentication tokens, theme preferences, and session data stored via cookies and browser local storage.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold mb-3">3. How We Use Your Information</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>To provide, maintain, and improve the Service, including AI dubbing, lip-sync, and voice processing.</li>
              <li>To authenticate your identity and manage your account.</li>
              <li>To track usage, billing, and credit consumption.</li>
              <li>To communicate with you about updates, security alerts, and support.</li>
              <li>To detect and prevent fraud, abuse, and security threats.</li>
              <li>To train and improve our AI models using aggregated, anonymized data (never your identifiable content without explicit consent).</li>
              <li>To comply with legal obligations.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold mb-3">4. How We Share Your Information</h2>
            <p className="mb-2">We do <strong>not</strong> sell your personal data. We may share information with:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li><strong>Service Providers:</strong> Google Cloud Platform (hosting, storage, authentication), Firebase (database, auth), and Modal (GPU compute for AI processing).</li>
              <li><strong>Legal Requirements:</strong> When required by law, regulation, or legal process.</li>
              <li><strong>Business Transfers:</strong> In connection with any merger, acquisition, or sale of assets, your data may be transferred.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold mb-3">5. Data Retention</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li><strong>Uploaded Files:</strong> Audio/video files are temporarily stored during processing and automatically deleted within 24 hours of job completion.</li>
              <li><strong>Processed Outputs:</strong> Dubbed videos are available for download for 7 days, after which they are permanently deleted.</li>
              <li><strong>Account Data:</strong> Retained as long as your account is active. You can request deletion at any time.</li>
              <li><strong>Usage Logs:</strong> Retained for up to 90 days for analytics, then anonymized or deleted.</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold mb-3">6. Data Security</h2>
            <p>
              We implement industry-standard security measures including encryption in transit (TLS 1.3), encryption at rest, access controls, and regular security audits. However, no system is 100% secure, and we cannot guarantee absolute security.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold mb-3">7. Your Rights</h2>
            <p className="mb-2">Depending on your jurisdiction, you may have the right to:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li>Access, correct, or delete your personal data.</li>
              <li>Request a copy of your data in a portable format.</li>
              <li>Withdraw consent for data processing.</li>
              <li>Object to or restrict processing of your data.</li>
              <li>Lodge a complaint with a data protection authority.</li>
            </ul>
            <p className="mt-2">To exercise any of these rights, contact us at <a href="mailto:privacy@jusdub.com" className="text-primary underline underline-offset-2">privacy@jusdub.com</a>.</p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold mb-3">8. Third-Party Services</h2>
            <p>Our Service integrates with third-party services that have their own privacy policies:</p>
            <ul className="list-disc pl-6 space-y-1 mt-2">
              <li><a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">Google (Authentication, Cloud)</a></li>
              <li><a href="https://firebase.google.com/support/privacy" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">Firebase (Database, Hosting)</a></li>
              <li><a href="https://modal.com/privacy" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">Modal (GPU Compute)</a></li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold mb-3">9. Children's Privacy</h2>
            <p>
              Our Service is not directed to individuals under the age of 13 (or 16 in EEA). We do not knowingly collect personal information from children. If you believe we have collected data from a child, please contact us immediately.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold mb-3">10. Changes to This Policy</h2>
            <p>
              We may update this Privacy Policy from time to time. We will notify you of material changes via email or a prominent notice on the Service. Your continued use of the Service after changes constitutes acceptance.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold mb-3">11. Contact Us</h2>
            <p>
              If you have any questions about this Privacy Policy, please contact us at{" "}
              <a href="mailto:privacy@jusdub.com" className="text-primary underline underline-offset-2">privacy@jusdub.com</a>.
            </p>
          </section>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default Privacy;
