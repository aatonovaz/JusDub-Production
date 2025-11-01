# 🎨 SoulDub UI Flow & Design Guide

## 🌊 User Journey

```
┌─────────────────────────────────────────────────────────────┐
│                    USER JOURNEY MAP                          │
└─────────────────────────────────────────────────────────────┘

Step 1: Landing          Step 2: Setup           Step 3: Upload
┌──────────────┐        ┌──────────────┐        ┌──────────────┐
│              │        │              │        │              │
│   🎬 Logo    │   →    │   🔑 API     │   →    │   📹 Video   │
│   Welcome    │        │   Key Input  │        │   Upload     │
│              │        │              │        │              │
└──────────────┘        └──────────────┘        └──────────────┘
                                                        │
                                                        ▼
Step 6: Results         Step 5: Complete        Step 4: Process
┌──────────────┐        ┌──────────────┐        ┌──────────────┐
│              │        │              │        │              │
│   ✅ Done    │   ←    │   ⏳ Wait    │   ←    │   ⚙️ Work    │
│   Download   │        │   Progress   │        │   Processing │
│              │        │              │        │              │
└──────────────┘        └──────────────┘        └──────────────┘
```

## 📱 Screen Layouts

### Screen 1: API Setup

```
┌─────────────────────────────────────────────────────────────┐
│  🎬 SoulDub                                    ✨ Powered by AI│
├─────────────────────────────────────────────────────────────┤
│                                                               │
│                         🔑                                    │
│                   API Configuration                           │
│            Connect to Gemini and Modal services               │
│                                                               │
│   ┌───────────────────────────────────────────────────┐     │
│   │ Gemini API Key                                     │     │
│   │ ┌───────────────────────────────────────────────┐ │     │
│   │ │ ••••••••••••••••••••••••••••••••••••••••••••• │ │     │
│   │ └───────────────────────────────────────────────┘ │     │
│   │ Get your API key from Google AI Studio            │     │
│   └───────────────────────────────────────────────────┘     │
│                                                               │
│   ┌───────────────────────────────────────────────────┐     │
│   │  ✅ Connect to Services                    →      │     │
│   └───────────────────────────────────────────────────┘     │
│                                                               │
│   ┌───────────────────────────────────────────────────┐     │
│   │ ✅ What we'll connect to:                         │     │
│   │ • Gemini API for translation                      │     │
│   │ • Modal BGM Separator                             │     │
│   │ • Modal IndicF5 TTS                               │     │
│   └───────────────────────────────────────────────────┘     │
│                                                               │
└─────────────────────────────────────────────────────────────┘
```

### Screen 2: Video Upload

```
┌─────────────────────────────────────────────────────────────┐
│  🎬 SoulDub                                    ✨ Powered by AI│
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  📹 Upload Video                                              │
│                                                               │
│  Video File                                                   │
│  ┌─────────────────────────────────────────────────────┐    │
│  │                                                       │    │
│  │                    📤 Upload                          │    │
│  │         Drop video here or click to browse           │    │
│  │           Supports MP4, AVI, MOV, MKV                │    │
│  │                                                       │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                               │
│  ┌──────────────────────────┐  ┌──────────────────────────┐ │
│  │ 🌍 Target Language       │  │ ✨ Dialect/Style         │ │
│  │ ┌──────────────────────┐ │  │ ┌──────────────────────┐ │ │
│  │ │ Hindi            ▼   │ │  │ │ Delhi Hindi      ▼   │ │ │
│  │ └──────────────────────┘ │  │ └──────────────────────┘ │ │
│  └──────────────────────────┘  └──────────────────────────┘ │
│                                                               │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ 🎵 Preserve Background Music              [ON] ●   │    │
│  │    Separate and preserve original BGM               │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                               │
│  ┌─────────────────────────────────────────────────────┐    │
│  │           ✨ Start Dubbing                           │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                               │
└─────────────────────────────────────────────────────────────┘
```

### Screen 3: Processing

```
┌─────────────────────────────────────────────────────────────┐
│  🎬 SoulDub                                    ✨ Powered by AI│
├─────────────────────────────────────────────────────────────┤
│                                                               │
│                         ⏳                                    │
│                Processing Your Video                          │
│              Translating content to Hindi                     │
│                                                               │
│  Progress                                              65%    │
│  ┌─────────────────────────────────────────────────────┐    │
│  │████████████████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░│    │
│  └─────────────────────────────────────────────────────┘    │
│                                                               │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ ✅ Extracting audio                                  │    │
│  └─────────────────────────────────────────────────────┘    │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ ✅ Translating content                               │    │
│  └─────────────────────────────────────────────────────┘    │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ ⏳ Generating speech                                 │    │
│  └─────────────────────────────────────────────────────┘    │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ ○  Assembling final video                           │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                               │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ Job Details                                          │    │
│  │ Language: Hindi                                      │    │
│  │ Dialect: Delhi Hindi                                 │    │
│  │ BGM: Preserved                                       │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                               │
└─────────────────────────────────────────────────────────────┘
```

### Screen 4: Results

```
┌─────────────────────────────────────────────────────────────┐
│  🎬 SoulDub                                    ✨ Powered by AI│
├─────────────────────────────────────────────────────────────┤
│                                                               │
│                         ✅                                    │
│                   Dubbing Complete!                           │
│          Your video has been successfully dubbed              │
│                                                               │
│  📹 Dubbed Video                                              │
│  ┌─────────────────────────────────────────────────────┐    │
│  │                                                       │    │
│  │              [Video Player Preview]                  │    │
│  │                                                       │    │
│  │  ▶️  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  🔊  ⚙️       │    │
│  │                                                       │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                               │
│  🎵 Audio Track                                               │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  ▶️  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  🔊          │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                               │
│  ┌──────────────────────────┐  ┌──────────────────────────┐ │
│  │  📥 Download Video       │  │  📥 Download Audio       │ │
│  └──────────────────────────┘  └──────────────────────────┘ │
│                                                               │
│  ┌─────────────────────────────────────────────────────┐    │
│  │ Processing Details                                   │    │
│  │ Language: Hindi          Segments: 24                │    │
│  │ Dialect: Delhi Hindi     BGM: Yes                    │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                               │
│  ┌─────────────────────────────────────────────────────┐    │
│  │           🔄 Process Another Video                   │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                               │
└─────────────────────────────────────────────────────────────┘
```

## 🎨 Design System

### Color Palette

```
Primary Colors:
┌────────┬────────┬────────┬────────┬────────┐
│ Blue   │ Blue   │ Blue   │ Blue   │ Blue   │
│ 400    │ 500    │ 600    │ 700    │ 800    │
│#38bdf8 │#0ea5e9 │#0284c7 │#0369a1 │#075985 │
└────────┴────────┴────────┴────────┴────────┘

Secondary Colors:
┌────────┬────────┬────────┬────────┬────────┐
│Purple  │Purple  │Purple  │Purple  │Purple  │
│ 400    │ 500    │ 600    │ 700    │ 800    │
│#c084fc │#a855f7 │#9333ea │#7e22ce │#6b21a8 │
└────────┴────────┴────────┴────────┴────────┘

Background:
┌────────┬────────┬────────┐
│ Slate  │ Purple │ Slate  │
│ 900    │ 900    │ 900    │
│#0f172a │#581c87 │#0f172a │
└────────┴────────┴────────┘
(Gradient: slate-900 → purple-900 → slate-900)

Status Colors:
┌────────┬────────┬────────┬────────┐
│ Green  │ Red    │ Yellow │ Gray   │
│Success │ Error  │Warning │Neutral │
│#22c55e │#ef4444 │#eab308 │#6b7280 │
└────────┴────────┴────────┴────────┘
```

### Typography

```
Headings:
H1: 3xl (30px) - Bold - Page titles
H2: 2xl (24px) - Bold - Section titles
H3: xl  (20px) - Semibold - Subsections
H4: lg  (18px) - Medium - Labels

Body:
Base: 16px - Regular - Body text
Small: 14px - Regular - Helper text
Tiny: 12px - Regular - Captions
```

### Spacing

```
Padding/Margin Scale:
┌────┬────┬────┬────┬────┬────┬────┬────┐
│ 1  │ 2  │ 3  │ 4  │ 6  │ 8  │ 12 │ 16 │
│4px │8px │12px│16px│24px│32px│48px│64px│
└────┴────┴────┴────┴────┴────┴────┴────┘
```

### Border Radius

```
Rounded Scale:
┌────────┬────────┬────────┬────────┐
│ sm     │ md     │ lg     │ xl     │
│ 4px    │ 6px    │ 8px    │ 12px   │
└────────┴────────┴────────┴────────┘
```

### Shadows

```
Shadow Scale:
┌─────────────────────────────────────┐
│ sm:   0 1px 2px rgba(0,0,0,0.05)   │
│ md:   0 4px 6px rgba(0,0,0,0.1)    │
│ lg:   0 10px 15px rgba(0,0,0,0.1)  │
│ xl:   0 20px 25px rgba(0,0,0,0.1)  │
│ 2xl:  0 25px 50px rgba(0,0,0,0.25) │
└─────────────────────────────────────┘
```

## 🎭 Component States

### Button States

```
Normal:     [  Button Text  ]
Hover:      [  Button Text  ] ← Slightly larger, brighter
Active:     [  Button Text  ] ← Pressed down
Disabled:   [  Button Text  ] ← Grayed out
Loading:    [  ⏳ Loading   ] ← Spinner animation
```

### Input States

```
Empty:      [                    ]
Focused:    [|                   ] ← Blue border
Filled:     [ user@email.com     ]
Error:      [ invalid@           ] ← Red border
Disabled:   [                    ] ← Grayed out
```

### Progress States

```
0%:    [░░░░░░░░░░░░░░░░░░░░░░░░]
25%:   [██████░░░░░░░░░░░░░░░░░░]
50%:   [████████████░░░░░░░░░░░░]
75%:   [██████████████████░░░░░░]
100%:  [████████████████████████]
```

## 🎬 Animations

### Page Transitions

```
Enter:  Fade in + Scale up (0.9 → 1.0)
Exit:   Fade out + Scale down (1.0 → 0.9)
Duration: 300ms
Easing: ease-in-out
```

### Button Hover

```
Scale: 1.0 → 1.02
Shadow: md → lg
Duration: 200ms
Easing: ease-out
```

### Loading Spinner

```
Rotation: 0° → 360°
Duration: 1000ms
Repeat: Infinite
Easing: linear
```

### Progress Bar

```
Width: 0% → target%
Duration: 500ms
Easing: ease-out
```

## 📐 Layout Grid

```
Desktop (1200px+):
┌─────────────────────────────────────────┐
│  Header (full width)                    │
├─────────────────────────────────────────┤
│  ┌───────────────────────────────────┐  │
│  │  Content (max-width: 1200px)      │  │
│  │  Centered with padding            │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘

Tablet (768px - 1199px):
┌───────────────────────────────┐
│  Header (full width)          │
├───────────────────────────────┤
│  ┌─────────────────────────┐  │
│  │  Content (90% width)    │  │
│  └─────────────────────────┘  │
└───────────────────────────────┘

Mobile (< 768px):
┌─────────────────┐
│  Header         │
├─────────────────┤
│  ┌───────────┐  │
│  │  Content  │  │
│  │  (95%)    │  │
│  └───────────┘  │
└─────────────────┘
```

## 🎯 Interactive Elements

### Hover Effects

```
Cards:       Background lightens, shadow increases
Buttons:     Scale up, shadow increases
Links:       Underline appears
Icons:       Color brightens, slight rotation
```

### Click Effects

```
Buttons:     Scale down briefly, then return
Cards:       Slight press effect
Checkboxes:  Checkmark animation
Toggles:     Slide animation
```

### Focus Effects

```
Inputs:      Blue ring appears
Buttons:     Blue ring appears
Links:       Outline appears
```

## 🌈 Glass-morphism Effect

```css
.glass {
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.2);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
}
```

## 📱 Responsive Breakpoints

```
Mobile:     < 640px
Tablet:     640px - 1024px
Desktop:    1024px - 1536px
Large:      > 1536px
```

## 🎨 Icon Usage

```
Header:      Film (rotating), Sparkles
Setup:       Key, CheckCircle, ArrowRight
Upload:      Upload, Video, Globe, Music, Sparkles
Processing:  Loader2, CheckCircle
Results:     CheckCircle, Download, RotateCcw, Video, Music
```

## ✨ Special Effects

### Gradient Backgrounds

```
Primary:   linear-gradient(to right, blue-500, purple-600)
Success:   linear-gradient(to right, green-500, emerald-600)
Error:     linear-gradient(to right, red-500, pink-600)
```

### Backdrop Blur

```
Light:     blur(4px)
Medium:    blur(8px)
Heavy:     blur(16px)
```

### Text Gradients

```
.gradient-text {
  background: linear-gradient(to right, blue-400, purple-400);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}
```

This design system ensures a consistent, beautiful, and modern user experience throughout the application! 🎨✨
