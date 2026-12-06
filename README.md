# Bracketeer PRO - Modern Tournament Bracket Maker

A standalone, premium tournament bracket management web application built entirely with **Vanilla HTML5, CSS3, and JavaScript**.

---

## 🌟 Features

### 1. Multi-Format Tournament Support
- **Single Elimination**: Classic knock-out bracket with Quarter-Finals, Semi-Finals, Finals, and an optional **3rd Place Bronze Match**.
- **Double Elimination**: Full dual-bracket system featuring **Winners Bracket**, **Elimination (Losers) Bracket**, and **Grand Finals**.
- **Round Robin**: Complete round-robin schedule generator with a **Live Standings & Rankings Table** (Matches Played, Wins, Losses, Draws, Differential, and Points).

### 2. Smart Seeding & Automatic BYE System
- Standard tournament seeding algorithms (1 vs 16, 8 vs 9, etc.).
- Seamless support for **any participant count between 2 and 64** (e.g., 5, 6, 7, 10, 12, 24).
- Automatic BYE distribution so top seeds cleanly advance.

### 3. Interactive Bracket Canvas
- **Fluid Pan & Zoom**: Click and drag to pan across large brackets; mouse wheel or zoom buttons to scale from 25% to 250%; one-click **Fit to Screen**.
- **Dynamic Bézier SVG Connectors**: Curved connector lines that dynamically recalculate and illuminate in neon cyan when matches conclude.
- **One-Click Winner Advancement**: Simply click any participant in a match card to crown them the winner and push them forward.
- **In-Depth Match Editor**: Fine-tune individual scores (e.g. Best of 3 / Best of 5), increment/decrement points, or reset match status.
- **Champion Podium & Confetti Celebration**: Dynamic particle physics confetti bursts and celebration modal when the final match is decided.

### 4. Roster & Seeding Management
- Add, rename, delete, and shuffle competitors in real-time.
- Quick presets: **Esports Teams**, **FGC Legends**, and **Numbered Seeds**.

### 5. Export & Persistence
- **High-Resolution PNG Export**: Canvas-rendered snapshot of the bracket ready for Discord, Twitter, or tournament posters.
- **JSON Save & Load**: Complete data backup and instant restore.
- **Print / PDF**: Clean, high-contrast print layout.
- **LocalStorage Auto-Save**: Preserves tournament progress automatically across browser reloads.
- **Dark & Light Themes**: Sleek cyberpunk esports dark mode by default, toggleable to a clean light mode.

---

## 🚀 How to Run

Because Bracketeer is built using 100% standard web technologies with no build steps or dependencies:

1. **Directly open in browser**:
   Double click [index.html](file:///d:/tournament%20maker/index.html) in your browser.

2. **Or run via a local server**:
   ```bash
   # Using Node.js:
   npx serve .
   # OR
   npx http-server -p 3333
   ```
   Open `http://localhost:3333` in your browser.

---

## 📁 Project Structure

```
d:/tournament maker/
├── index.html               # Main HTML layout, modals, header & canvas
├── style.css                # Master stylesheet entry point (imports css/*)
├── css/
│   ├── variables.css        # Root tokens, dark/light vars, typography & base reset
│   ├── header.css           # Navbar, brand logo, IDE tabs strip & action buttons
│   ├── canvas.css           # Workspace grid, SVG connector layer & active edge glow
│   ├── nodes.css            # Draggable participant cards, seed pills & champion box
│   ├── floating-controls.css# Flying box toolbar, 4 transform buttons & zoom controls
│   └── theme-light.css      # Comprehensive Light Mode aesthetic & component overrides
├── js/
│   ├── app.js               # Main application coordinator & DOM bootstrap
│   ├── viewport.js          # Pan, zoom, 90° CW/CCW rotate, H/V flip & canvas transforms
│   ├── bracket-tree.js      # Tournament seeding, tree generator & shift mechanics
│   ├── edge-renderer.js     # SVG Bezier connecting curves & match advancing
│   ├── node-physics.js      # Draggable participant nodes & magnetic proximity snap
│   ├── progression-engine.js# Match rules, lineage validation & champion crowning
│   ├── tournament-store.js  # Multi-tab IDE state, JSON clipboard sync & PNG export
│   └── confetti.js          # Particle celebration engine
└── README.md                # Documentation
```
