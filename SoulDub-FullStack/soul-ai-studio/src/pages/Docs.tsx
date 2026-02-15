import { useState } from "react";
import { motion } from "framer-motion";
import { Book, Code, FileText, Zap, Copy, Check, ExternalLink, ChevronRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const sidebarSections = [
  {
    title: "Getting Started",
    items: [
      { id: "introduction", label: "Introduction" },
      { id: "quickstart", label: "Quick Start" },
      { id: "authentication", label: "Authentication" },
    ],
  },
  {
    title: "API Reference",
    items: [
      { id: "upload", label: "Upload Video" },
      { id: "configure", label: "Configure Pipeline" },
      { id: "process", label: "Start Processing" },
      { id: "review", label: "Review Segments" },
      { id: "download", label: "Download Results" },
    ],
  },
  {
    title: "Guides",
    items: [
      { id: "video-format", label: "Video Format Guide" },
      { id: "translation-tips", label: "Improving Translations" },
      { id: "webhook", label: "Webhook Integration" },
    ],
  },
];

const codeExamples: Record<string, { title: string; code: string; description: string }> = {
  introduction: {
    title: "Introduction",
    description: "JusDub API allows you to programmatically dub videos from any input language into 11 Indian languages with neural voice synthesis and lip-sync.",
    code: `// JusDub API Base URL
const API_BASE = "https://api.jusdub.com/v1";

// Available Languages
const LANGUAGES = [
  "Hindi", "Telugu", "Tamil", "Bengali",
  "Marathi", "Gujarati", "Kannada", "Malayalam",
  "Punjabi", "Odia", "Assamese"
];`,
  },
  quickstart: {
    title: "Quick Start",
    description: "Get started with just 3 API calls: upload, process, and download.",
    code: `import { JusDub } from '@jusdub/sdk';

const client = new JusDub({ apiKey: 'your-api-key' });

// 1. Upload video
const project = await client.upload('./video.mp4', {
  targetLanguage: 'Hindi',
  dialect: 'Delhi',
});

// 2. Start processing
await client.process(project.id);

// 3. Download result
const result = await client.download(project.id);
console.log('Done!', result.videoUrl);`,
  },
  authentication: {
    title: "Authentication",
    description: "All API requests require a Bearer token in the Authorization header.",
    code: `// Using Bearer Token
fetch('https://api.jusdub.com/v1/projects', {
  headers: {
    'Authorization': 'Bearer YOUR_API_KEY',
    'Content-Type': 'application/json',
  },
});

// Generate API keys in Dashboard > API Management`,
  },
  upload: {
    title: "Upload Video",
    description: "Upload a video file to create a new dubbing project.",
    code: `// POST /v1/projects
// Content-Type: multipart/form-data

const formData = new FormData();
formData.append('file', videoFile);
formData.append('targetLanguage', 'Telugu');
formData.append('dialect', 'Formal');
formData.append('bgmPreservation', 'true');
formData.append('lipSync', 'true');

const response = await fetch(API_BASE + '/projects', {
  method: 'POST',
  headers: { 'Authorization': 'Bearer ' + apiKey },
  body: formData,
});

// Response: { project: { _id, name, status } }`,
  },
  configure: {
    title: "Configure Pipeline",
    description: "Configure advanced settings for the dubbing pipeline.",
    code: `// PUT /v1/projects/:id/config
const config = {
  bgmPreservation: true,    // Preserve background music
  hitlMode: true,            // Enable human review
  lipSync: true,             // Neural lip-sync
  voiceModel: 'hifi-v3',    // Voice model ID
  emotionMatching: true,     // Match original emotion
};

await fetch(API_BASE + '/projects/' + projectId + '/config', {
  method: 'PUT',
  headers: {
    'Authorization': 'Bearer ' + apiKey,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(config),
});`,
  },
  process: {
    title: "Start Processing",
    description: "Trigger the neural dubbing pipeline. Processing is asynchronous.",
    code: `// POST /v1/projects/:id/process
const response = await fetch(
  API_BASE + '/projects/' + projectId + '/process',
  {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + apiKey },
  }
);

// Poll for status
const poll = setInterval(async () => {
  const status = await fetch(API_BASE + '/projects/' + projectId);
  const data = await status.json();
  
  if (data.project.status === 'completed') {
    clearInterval(poll);
    console.log('Processing complete!');
  }
}, 5000); // Check every 5 seconds`,
  },
  review: {
    title: "Review Segments",
    description: "Get and edit translation segments during human review phase.",
    code: `// GET /v1/projects/:id/segments
const segments = await fetch(
  API_BASE + '/projects/' + projectId + '/segments',
  { headers: { 'Authorization': 'Bearer ' + apiKey } }
).then(r => r.json());

// Edit a segment
segments[0].translatedText = "Updated translation";

// PUT /v1/projects/:id/segments
await fetch(API_BASE + '/projects/' + projectId + '/segments', {
  method: 'PUT',
  headers: {
    'Authorization': 'Bearer ' + apiKey,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ segments }),
});

// Approve all segments
await fetch(API_BASE + '/projects/' + projectId + '/approve', {
  method: 'POST',
  headers: { 'Authorization': 'Bearer ' + apiKey },
});`,
  },
  download: {
    title: "Download Results",
    description: "Download the dubbed video and audio files.",
    code: `// GET /v1/projects/:id
const project = await fetch(
  API_BASE + '/projects/' + projectId,
  { headers: { 'Authorization': 'Bearer ' + apiKey } }
).then(r => r.json());

// Access results
const { results } = project.project;
console.log('Video URL:', results.dubbedVideoUrl);
console.log('Audio URL:', results.dubbedAudioUrl);
console.log('LSE-D Score:', results.lseD);
console.log('LSE-C Score:', results.lseC);`,
  },
  "video-format": {
    title: "Video Format Guide",
    description: "Best practices for formatting your videos for optimal dubbing results.",
    code: `# Recommended Video Settings

## Supported Formats
- MP4 (recommended), AVI, MOV, MKV, WebM

## Optimal Specs
- Resolution: 720p or higher
- Frame Rate: 24-60 fps
- Audio: AAC or PCM, 44.1kHz or 48kHz
- Max File Size: 500MB
- Max Duration: 30 minutes (Pro), 5 minutes (Free)

## Tips
1. Ensure clear audio with minimal background noise
2. Single speaker produces best results
3. Avoid overlapping dialogue
4. Background music should not overpower speech`,
  },
  "translation-tips": {
    title: "Improving Translation Accuracy",
    description: "Tips to get the best translations from our neural engine.",
    code: `# Translation Optimization Tips

1. Clear Speech
   → Speak at moderate pace with clear enunciation

2. Simple Sentence Structure
   → Avoid complex nested clauses
   → Use shorter sentences for better accuracy

3. Cultural Context
   → Our engine handles idioms for supported languages
   → Specify dialect for regional accuracy

4. HitL Review
   → Always enable 'Review Before Magic'
   → Edit specialized terminology manually
   → Preview audio before final approval

5. Specialized Vocabulary
   → Technical terms are preserved in original
   → Medical/legal terms may need manual review`,
  },
  webhook: {
    title: "Webhook Integration",
    description: "Receive real-time notifications when processing completes.",
    code: `// Register a webhook
await fetch(API_BASE + '/webhooks', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer ' + apiKey,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    url: 'https://your-app.com/webhook',
    events: ['project.completed', 'project.failed'],
    secret: 'your-webhook-secret',
  }),
});

// Webhook payload example
{
  "event": "project.completed",
  "projectId": "abc123",
  "timestamp": "2026-02-12T10:00:00Z",
  "results": {
    "lseD": 1.2,
    "lseC": 7.8,
    "videoUrl": "https://..."
  }
}`,
  },
};

const Docs = () => {
  const [activeSection, setActiveSection] = useState("introduction");
  const [copied, setCopied] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const content = codeExamples[activeSection] || codeExamples.introduction;

  const copyCode = () => {
    navigator.clipboard.writeText(content.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <div className="pt-24 pb-16 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex gap-8">
          {/* Mobile sidebar toggle */}
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="fixed bottom-4 right-4 z-50 lg:hidden w-12 h-12 rounded-full btn-gradient text-white flex items-center justify-center shadow-lg"
          >
            <Book className="w-5 h-5" />
          </button>

          {/* Sidebar */}
          <motion.aside
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            className={`
              ${sidebarOpen ? 'fixed inset-0 z-40 bg-background/95 pt-24 px-6' : 'hidden'}
              lg:block lg:static lg:bg-transparent lg:pt-0 lg:px-0
              w-full lg:w-64 flex-shrink-0
            `}
          >
            {sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden mb-4 text-sm text-muted-foreground"
              >
                ← Close Menu
              </button>
            )}
            <div className="lg:sticky lg:top-24 space-y-6">
              {sidebarSections.map((section) => (
                <div key={section.title}>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">
                    {section.title}
                  </h4>
                  <ul className="space-y-1">
                    {section.items.map((item) => (
                      <li key={item.id}>
                        <motion.button
                          whileHover={{ x: 4 }}
                          onClick={() => {
                            setActiveSection(item.id);
                            setSidebarOpen(false);
                          }}
                          className={`
                            w-full text-left px-3 py-2 rounded-lg text-sm transition-all flex items-center gap-2
                            ${activeSection === item.id
                              ? "bg-primary/10 text-primary font-medium border-l-2 border-primary"
                              : "text-muted-foreground hover:text-foreground hover:bg-muted/20"
                            }
                          `}
                        >
                          <ChevronRight className={`w-3 h-3 transition-transform ${activeSection === item.id ? 'rotate-90' : ''}`} />
                          {item.label}
                        </motion.button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </motion.aside>

          {/* Content */}
          <motion.main
            key={activeSection}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex-1 min-w-0"
          >
            <div className="mb-6">
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3">
                <FileText className="w-3 h-3" /> Documentation
                <ChevronRight className="w-3 h-3" />
                <span className="text-foreground">{content.title}</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold mb-3">{content.title}</h1>
              <p className="text-muted-foreground max-w-2xl">{content.description}</p>
            </div>

            {/* Code Block */}
            <div className="rounded-2xl glass border border-border/30 overflow-hidden">
              {/* Code header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-border/30 bg-[hsl(var(--glass-bg)/0.8)]">
                <div className="flex items-center gap-2">
                  <Code className="w-4 h-4 text-primary" />
                  <span className="text-xs text-muted-foreground font-mono">
                    {content.title.toLowerCase().includes('guide') || content.title.toLowerCase().includes('tip') ? 'markdown' : 'javascript'}
                  </span>
                </div>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={copyCode}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors px-3 py-1.5 rounded-lg glass"
                >
                  {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                  {copied ? "Copied!" : "Copy"}
                </motion.button>
              </div>

              {/* Code body */}
              <pre className="p-6 overflow-x-auto text-sm">
                <code className="text-muted-foreground whitespace-pre font-mono leading-relaxed">
                  {content.code}
                </code>
              </pre>
            </div>

            {/* Related Links */}
            <div className="mt-8 flex flex-wrap gap-3">
              {activeSection !== "introduction" && (
                <motion.a
                  whileHover={{ scale: 1.02 }}
                  href="#"
                  className="inline-flex items-center gap-2 glass border border-border/30 rounded-xl px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ExternalLink className="w-3 h-3" /> Full API Reference
                </motion.a>
              )}
              <motion.a
                whileHover={{ scale: 1.02 }}
                href="#"
                className="inline-flex items-center gap-2 glass border border-border/30 rounded-xl px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                <Zap className="w-3 h-3" /> SDK Package
              </motion.a>
            </div>
          </motion.main>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default Docs;
