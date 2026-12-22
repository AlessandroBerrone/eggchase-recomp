<div align="center">

  <img src="docs/branding/banner.jpg" alt="EGGchase Recomp" width="100%" />

  <p align="center">
    <strong>A recompilation of the classic Flash 5 egg-catching game <em>EGGchase</em> for the browser. No Flash Player, no emulator: just TypeScript.</strong>
  </p>

  <p align="center">
    <a href="https://alessandroberrone.github.io/eggchase-recomp/"><img src="https://img.shields.io/badge/▶_Play_now-in_your_browser-F97316?style=for-the-badge" alt="Play now in your browser" /></a>
    <a href="#-roadmap"><img src="https://img.shields.io/badge/🥚_Status-in_development-F97316?style=for-the-badge" alt="Status: in development" /></a>
    <a href="#-roadmap"><img src="https://img.shields.io/badge/🗺️_Phases-6_of_7_done-0EA5E9?style=for-the-badge" alt="6 of 7 phases done" /></a>
  </p>

  <p align="center">
    <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Canvas_2D-E72264?style=for-the-badge" alt="Canvas 2D" />
    <img src="https://img.shields.io/badge/Plays_in-your_browser-2563EB?style=for-the-badge" alt="Plays in your browser" />
    <a href="#-licensing"><img src="https://img.shields.io/badge/project-Unofficial%20Fan%20Recomp-DB2777?style=for-the-badge" alt="Unofficial fan recompilation" /></a>
  </p>

  <p align="center">
    <a href="#-the-game">The Game</a> •
    <a href="#-planned-features">Features</a> •
    <a href="#-architecture">Architecture</a> •
    <a href="#-tech-stack">Tech Stack</a> •
    <a href="#-getting-started">Getting Started</a> •
    <a href="#-controls">Controls</a> •
    <a href="#-roadmap">Roadmap</a>
  </p>

</div>

---

## 📖 About the Project

**EGGchase Recomp** brings a small Flash 5 game from 2001 back to life on modern machines. Five hens sit on a wire, and you catch what they lay in a basket before the minute runs out.

- 🐔 **Original title**: *eierjagd* ("egg hunt" in German), v1.3b, by Frank Lamozik/LDSign. It also circulates as *Egg Hunt* (`EggHunt.exe`).
- 📦 **What the executable really is**: a generic Macromedia Flash Player 5.0 r30 with the whole game attached as an SWF version 5 movie.

That is why the x86 code is not what gets recompiled: it is the same player any Flash game shipped with. The game's ActionScript bytecode and timeline are translated to TypeScript instead, so the game runs in any modern browser, on computers, phones and tablets.

> 🚧 **Work in progress.** The game is complete: **[play it in your browser](https://alessandroberrone.github.io/eggchase-recomp/)**, with nothing to install. Sections marked as *planned* describe where the project is going, and the [roadmap](#-roadmap) shows where it is.

---

## 📑 Table of Contents

- [About the Project](#-about-the-project)
- [The Game](#-the-game)
- [Screenshots](#-screenshots)
- [Planned Features](#-planned-features)
- [Architecture](#-architecture)
- [Tech Stack](#-tech-stack)
- [Getting Started](#-getting-started)
- [Scripts](#-scripts)
- [Controls](#-controls)
- [Project Structure](#-project-structure)
- [Roadmap](#-roadmap)
- [Contributing](#-contributing)
- [Licensing](#-licensing)
- [Maintainers](#-maintainers)
- [Acknowledgements](#-acknowledgements)

---

## 🥚 The Game

One object falls at a time, taking about 20 frames (0.8 seconds) to reach the grass. A match lasts about 60 seconds, and the timer turns red for the last 10.

| Object | Chance | Caught | Missed |
| :--- | :---: | :---: | :--- |
| 🥚 **Normal egg** | 60% | **+1** | Broken egg on the grass |
| 💩 **Dropping** | 20% | **−10** | No penalty, just a stain |
| 🥈 **Silver egg** | 15% | **+5** | Broken egg on the grass |
| 🥇 **Golden egg** | 5% | **+10** | Broken egg on the grass |

<details>
<summary>🔍 <strong>Deep dive: original quirks the recomp has to reproduce</strong></summary>

- **Uneven hens**: the two outer hens lay 25% of the time each, the three in the middle about 17% each.
- **Asymmetric catch window**: a catch counts when the mouse is between 32 pixels to the left and 18 to the right of the object.
- **Frame-jump trick**: the catch is only evaluated because a second jump to the same frame lets the timeline advance.
- **Wrong indicator**: the +5, +10 and −10 animations change the +1 indicator by mistake.

</details>

---

## 📸 Screenshots

These show the **original game** running in Ruffle, used as the reference for the recomp.

<div align="center">

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/original-1.jpg" alt="Five hens on a wire while an egg falls towards the grass" />
      <br /><sub><strong>In game</strong>: five hens, one falling egg</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/original-2.jpg" alt="The basket with a +1 indicator after catching an egg" />
      <br /><sub><strong>Catch</strong>: a normal egg is worth one point</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/original-3.jpg" alt="The timer in red with two seconds left" />
      <br /><sub><strong>Last seconds</strong>: the timer turns red</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/original-4.jpg" alt="Game over screen with the name and comment form" />
      <br /><sub><strong>Game over</strong>: name and comment form</sub>
    </td>
  </tr>
</table>

</div>

---

## ✨ Planned Features

### 🎯 1. Faithful Gameplay
- 🎞️ **Original timing**: game logic at 25 frames per second on the original 800×600 stage.
- 🧮 **Same rules**: odds, scoring, catch window and known quirks taken from the original scripts.
- 🔬 **Checked against the original**: scores and counters compared with matches recorded from the original movie.

### 🌐 2. Plays in the Browser
- 🖱️ **Mouse or touch**: move the mouse, or drag a finger anywhere on the screen.
- 📱 **Installable**: can be added to the home screen and opens full screen.
- ✈️ **Works offline** after the first visit.

### 🏆 3. Complete and Offline
- 💾 **Local high scores**: the original sends name and score over HTTP to an external site, the recomp keeps the ten best on your computer.
- 🔁 **Optional extras**: play again without restarting, Italian translation and high resolution, each of which can be turned off.

---

## 🏗️ Architecture

```text
┌────────────────────────┐   ┌────────────────────────┐   ┌────────────────────────┐
│   ORIGINAL GAME        │   │   EXTRACTION           │   │   RECOMP               │
│ EggHunt.exe            │──►│ npm run extract        │──►│ Game logic, 25 fps     │
│ Flash Player 5 + SWF 5 │   │ Images · sounds        │   │ Canvas 2D renderer     │
│ (not needed to build)  │   │ Shapes · timeline      │   │ Installable web app    │
└────────────────────────┘   └────────────────────────┘   └────────────────────────┘
```

| Component | Technology | Role |
| :--- | :--- | :--- |
| **Extraction** | TypeScript ([`src/extract/`](src/extract)) | Reads the SWF inside `EggHunt.exe` and generates images, sounds, shapes, timeline and disassembled scripts in [`assets/`](assets) |
| **Game logic** | TypeScript ([`src/game/`](src/game)) | Rules, score and timeline, independent of graphics and with reproducible random numbers |
| **Renderer** | Canvas 2D ([`src/render/`](src/render)) | Draws the original shapes, images and text, with no runtime dependencies |
| **Offline play** | Service worker ([`src/pwa/`](src/pwa)) | Stores the whole game on the first visit and makes it installable |
| **Reference** | [Ruffle](https://github.com/ruffle-rs/ruffle) | Runs the original movie for comparison only; it is not part of the recomp |

<details>
<summary>🔍 <strong>Deep dive: inside <code>EggHunt.exe</code></strong></summary>

| Part | Offset | Size | Content |
| :--- | ---: | ---: | :--- |
| Flash Player 5.0 r30 | 0 | 376,832 bytes | Generic x86 player |
| SWF version 5 movie | 376,832 | 403,298 bytes | Scripts, graphics, sounds and animations |
| Trailer | 780,130 | 8 bytes | Signature and movie length |

The movie has 107 main frames, 25 animated clips, 46 script blocks (about 400 lines), 17 images and 9 hen sounds in MP3.

</details>

---

## 🛠️ Tech Stack

<div align="center">

### Runtime & Packaging
<p align="center">
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" /></a>
  <a href="https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API"><img src="https://img.shields.io/badge/Canvas_2D-E72264?style=for-the-badge" alt="Canvas 2D" /></a>
</p>

### Analysis & Reference
<p align="center">
  <a href="https://github.com/jindrapetrik/jpexs-decompiler"><img src="https://img.shields.io/badge/JPEXS_Decompiler-CC0000?style=for-the-badge" alt="JPEXS Free Flash Decompiler" /></a>
  <a href="https://ruffle.rs/"><img src="https://img.shields.io/badge/Ruffle-FFAD33?style=for-the-badge" alt="Ruffle" /></a>
</p>

</div>

---

## 🚀 Getting Started

The extracted resources are already in the repository: you do not need the original game to play or work on the recomp.

### Prerequisites
- **Node.js** v22.18+ and **npm**

### Step by Step

1. **Clone the repository**:
   ```bash
   git clone https://github.com/AlessandroBerrone/eggchase-recomp.git
   cd eggchase-recomp
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Play in the browser**, at the address shown in the terminal:
   ```bash
   npm run dev
   ```

4. **Run the checks**:
   ```bash
   npm run typecheck
   npm test
   ```

### Re-Extracting Assets (Optional)

Pre-extracted resources already live in [`assets/`](assets). To regenerate them, pass the path of the original executable:

```bash
npm run extract -- path/to/EggHunt.exe
```

The script accepts only this version of the file, checked by its SHA-256:

| File | Size | SHA-256 |
| :--- | ---: | :--- |
| `EggHunt.exe` | 780,138 bytes | `5edcfb179713cdf449127f80aa233b077cb95caa5893f7b78b072f2c5c7816d3` |

The format is described in [`src/extract/README.md`](src/extract/README.md) (in Italian).

---

## 💻 Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the game locally. |
| `npm run build` | Builds the web version into `dist/`. |
| `npm run preview` | Serves the built version. |
| `npm run typecheck` | Full TypeScript type-check. |
| `npm test` | Runs the tests. |
| `npm run compare` | Compares the graphics with the screenshots of the original, using Chrome. |
| `npm run extract -- <path>` | *(Optional)* Regenerates `assets/` from the original `EggHunt.exe`. |
| `npm run reference -- <path>` | *(Optional)* Replays the original in Ruffle and regenerates `test/reference/`. |

---

## 🎮 Controls

| Action | 🖱️ Mouse | 📱 Touch |
| :--- | :--- | :--- |
| **Move the basket** | Move left and right | Drag a finger left and right |
| **Start a match** | Click **START** | Tap **START** |
| **Hide the pointer while playing** | Untick *Mauszeiger im Spiel anzeigen?* | n/a |
| **Full screen** | Click the corner button or press **F** | Tap the corner button, where the browser allows it |
| **Play again** | Click **Fenster schliessen** on the last screen, or reload the page | Tap **Fenster schliessen** |

---

## 📁 Project Structure

```text
eggchase-recomp/
├── .github/workflows/ # Checks and automatic publishing
├── assets/            # Extracted resources: movie.json, images/, sounds/
├── docs/              # Banner and screenshots used in this README
├── src/extract/       # Resource extractor
├── src/game/          # Game rules and high scores, without graphics
├── src/render/        # Canvas 2D renderer
├── src/ui/            # End screen form, high scores and page style
├── src/pwa/           # Icon, app manifest and offline support
├── src/audio.ts       # Hen sounds
├── src/main.ts        # Browser entry point
├── test/              # Tests and recorded matches of the original
├── tools/compare/     # Graphics comparison with the original
├── tools/reference/   # Recorder for those matches
├── index.html
├── package.json
├── vite.config.ts
└── tsconfig.json
```

---

## 🗺️ Roadmap

Each phase is a pull request and closes only when its check passes.

- [x] Analysis of the executable and recompilation plan.
- [x] **1. Extraction**: images, sounds, shapes and timeline generated from the executable.
- [x] **2. Reference**: recorded matches of the original, with screenshots, scores and timings.
- [x] **3. Logic**: rules, score and timeline at 25 fps, without graphics.
- [x] **4. Graphics and sound**: title screen, countdown, hens, basket, score bar and hen sounds.
- [x] **5. Complete game**: end of match, local high scores, full screen and cursor option.
- [x] **6. Web version**: playable from a link with mouse or touch, installable and offline.
- [ ] **7. Optional extras**: play again, Italian translation and high resolution.

---

## 🤝 Contributing

To propose a change:

1. Create a branch from `main`:
   ```bash
   git checkout -b fix/my-change
   ```
2. Make your changes. The files in [`assets/`](assets) are generated: change the extractor, not the files.
3. Check that everything passes:
   ```bash
   npm run typecheck && npm test
   ```
4. Open a **Pull Request** describing the context and what changed.

---

## 📄 Licensing

No `LICENSE` file is currently included at the repository root. **EGGchase Recomp** is an **unofficial** fan project. The original game, its graphics and its sounds remain the intellectual property of their respective copyright holders. The resources under [`assets/`](assets) and the screenshots come from the original game and are kept here to preserve the game. The game's own end screen allows free copying for private use, and asks for an agreement with LDSign for links and downloads from other sites. The banner was drawn for this project and contains no original artwork.

---

## 👥 Maintainers

- **Maintainer**: Alessandro Berrone ([@AlessandroBerrone](https://github.com/AlessandroBerrone))

---

## 🙏 Acknowledgements

- To **Frank Lamozik/LDSign**, author of the original game.
- To the [**JPEXS Free Flash Decompiler**](https://github.com/jindrapetrik/jpexs-decompiler) and [**Ruffle**](https://github.com/ruffle-rs/ruffle) projects, which make it possible to study and run Flash movies today.

---

<div align="center">
  <sub>Made with ❤️ by <a href="https://github.com/AlessandroBerrone">Alessandro Berrone</a> to keep a little piece of Flash history hatching 🐣</sub>
</div>
