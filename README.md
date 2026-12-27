<div align="center">

  <img src="docs/branding/banner.jpg" alt="EGGchase Recomp" width="100%" />

  <p align="center">
    <strong>A recompilation of the classic Flash 5 egg-catching game <em>EGGchase</em> for the browser. No Flash Player, no emulator: just TypeScript.</strong>
  </p>

  <p align="center">
    <a href="https://alessandroberrone.github.io/eggchase-recomp/"><img src="https://img.shields.io/badge/▶_Play_now-in_your_browser-F97316?style=for-the-badge" alt="Play now in your browser" /></a>
    <a href="#-roadmap"><img src="https://img.shields.io/badge/🥚_Status-complete-16A34A?style=for-the-badge" alt="Status: complete" /></a>
    <a href="#-roadmap"><img src="https://img.shields.io/badge/🗺️_Phases-9_of_9_done-0EA5E9?style=for-the-badge" alt="9 of 9 phases done" /></a>
  </p>

  <p align="center">
    <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Canvas_2D-E72264?style=for-the-badge" alt="Canvas 2D" />
    <img src="https://img.shields.io/badge/Plays_in-your_browser-2563EB?style=for-the-badge" alt="Plays in your browser" />
    <a href="#-licensing"><img src="https://img.shields.io/badge/project-Unofficial%20Fan%20Recomp-DB2777?style=for-the-badge" alt="Unofficial fan recompilation" /></a>
  </p>

  <p align="center">
    <a href="#-the-game">The Game</a> •
    <a href="#-features">Features</a> •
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

> 🥚 **Finished.** The game is complete: **[play it in your browser](https://alessandroberrone.github.io/eggchase-recomp/)**, with nothing to install. The [roadmap](#-roadmap) shows how it got here.

---

## 📑 Table of Contents

- [About the Project](#-about-the-project)
- [The Game](#-the-game)
- [Screenshots](#-screenshots)
- [Features](#-features)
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

### ♾️ Endless Mode

Not in the original: press **Endless** under START. Odds, points and catch window are the same, but there is no timer.

- **It keeps getting faster**: every 15 objects the level goes up and the fall gets shorter, from 0.8 seconds at level 1 to 0.4 from level 11 on.
- **Three lives**: a broken egg or a caught dropping costs one, and a golden egg gives one back, up to three.
- **Combo**: every 10 eggs caught in a row raise the multiplier by one, up to ×5. Losing a life resets it. A caught dropping is always −10.
- **Its own high scores, records and ten goals**, separate from the 60-second match.

<div align="center">
  <img src="docs/screenshots/endless.jpg" alt="Endless mode in the HD style, with level, combo and lives" width="60%" />
</div>

---

## 📸 Screenshots

The remastered graphics, in the two styles you can switch between:

<div align="center">

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/hd-title.jpg" alt="Title screen in the HD style" />
      <br /><sub><strong>HD</strong>: the 2001 scene redrawn in high definition</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/cartoon-title.jpg" alt="Title screen in the cartoon style" />
      <br /><sub><strong>Cartoon</strong>: ink outlines and five hens with a character</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/hd-game.jpg" alt="A match in the HD style" />
      <br /><sub><strong>HD</strong>, in game</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/cartoon-game.jpg" alt="A match in the cartoon style" />
      <br /><sub><strong>Cartoon</strong>, in game</sub>
    </td>
  </tr>
</table>

</div>

On a 21:9 screen the landscape fills the sides, **Esc** opens the pause menu, and **Options** gathers every setting:

<div align="center">

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/wide-hd.jpg" alt="A match in the HD style on a 21:9 screen" />
      <br /><sub><strong>HD</strong> at 21:9</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/wide-2001.jpg" alt="A match with the 2001 graphics on a 21:9 screen" />
      <br /><sub><strong>2001</strong> at 21:9</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/wide-cartoon.jpg" alt="A match in the cartoon style on a 21:9 screen" />
      <br /><sub><strong>Cartoon</strong> at 21:9</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/pause.jpg" alt="The pause menu over a match" />
      <br /><sub><strong>Pause menu</strong> at 16:9</sub>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <img src="docs/screenshots/options.jpg" alt="The options menu on a phone, with graphics, language, touch control and full screen" width="50%" />
      <br /><sub><strong>Options</strong> on a phone</sub>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <img src="docs/screenshots/goals.jpg" alt="The ten goals, with the progress of each one" width="50%" />
      <br /><sub><strong>Goals</strong>, next to the match summary and the high scores</sub>
    </td>
  </tr>
</table>

</div>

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

## ✨ Features

### 🎯 1. Faithful Gameplay
- 🎞️ **Original timing**: game logic at 25 frames per second on the original 800×600 stage.
- 🧮 **Same rules**: odds, scoring, catch window and known quirks taken from the original scripts.
- ♾️ **Endless mode**, new in this version: see [below](#️-endless-mode). The original 60-second match is untouched.
- 🔬 **Checked against the original**: scores and counters compared with matches recorded from the original movie.

### 🎨 2. Remastered Graphics
- 🖼️ **Three looks**: *HD*, *Cartoon* and the original *2001* graphics, switched from the options or with the **G** key, even during a match. The choice is remembered.
- 🔍 **Drawn at the native resolution of your screen**, up to 4K (3840×2160). *HD* and *Cartoon* stay sharp; the *2001* look enlarges the original 800×600 images.
- 🐔 **Livelier hens**: they blink, flap and follow the falling egg with their eyes.
- 🎞️ **Smooth at any refresh rate**: all three looks redraw on every screen refresh, at 60, 120, 144 Hz or more. The rules still run at 25 steps per second, so speed, odds and scoring do not change.
- 🖥️ **Fills any screen**: 16:10, 16:9, 21:9 and beyond, with no black bars and no stretching. The landscape grows around the original 800×600 scene; in the 2001 look it continues mirrored.

### 🌐 3. Plays in the Browser
- 🖱️ **Mouse or touch**: move the mouse, or drag a finger anywhere on the screen.
- 🔒 **The mouse stays in the game**: during a match it cannot slip onto another window or screen. **Esc** frees it and pauses; menus and the end of the match free it too.
- 🕹️ **Gamepad**, on computers and phones: stick, D-pad or shoulder buttons for the basket, every menu included.
- 👆 **Your finger never hides the basket**: with the *Relative* touch control, the default, the basket moves as much as your finger does, wherever you touch. *Classic* keeps it right under the finger.
- 🔄 **Always landscape on phones and tablets**: pressing START goes full screen and locks the orientation. Where the browser does not allow it, as on iPhone, the page itself turns sideways.
- ⚡ **Light on phones**: the game runs at the full resolution of the screen, and what does not move is drawn once and reused.
- 📱 **Installable**: can be added to the home screen and opens full screen.
- ✈️ **Works offline** after the first visit.
- ♻️ **Updates itself**: a new version downloads in the background and the game reloads as soon as it is ready, never during a match, a pause or while you write your name.

### 🏆 4. Complete and Offline
- ⏸️ **Pause menu**: resume, restart, change the options or quit. The game also pauses by itself when you switch to another window.
- 🔊 **Sound effects and music**: the 2001 game only had the hens. They still cluck with their original voices, and now every catch, the golden egg, broken eggs, the countdown, the last 10 seconds and the end of the match have their own sound, over a cheerful barnyard tune. All new sounds are written for this project and generated by code. Music and effects have separate volumes, and **M** mutes everything.
- ⚙️ **Options menu** under START and in the pause: graphics, language, sound, touch control, mouse pointer and full screen. Choices are remembered, except full screen.
- 💾 **Local high scores**, one table for each mode: the original sends name and score over HTTP to an external site, the recomp keeps the ten best on your computer.
- 📊 **Match summary**: eggs caught by type, eggs missed and droppings caught, next to your personal records.
- 🎯 **Ten goals for each mode**: from the first finished match to one without a broken egg in the 60 seconds, and up to level 10 in Endless. Records are separate too. They stay on your computer; the trophy on the title screen opens them at any time.
- 🔁 **Play again** straight from the high scores: the original had to be restarted.
- 🌍 **English or German**: the game is translated into English, and *Deutsch* in the options brings back the original texts.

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
| **Remaster** | Canvas 2D ([`src/render/remaster/`](src/render/remaster)) | Draws the HD and cartoon styles from the same game state |
| **Audio** | Web Audio ([`src/audio/`](src/audio)) | Plays the original hen sounds and generates effects and music, with no audio files to download |
| **Offline play** | Service worker ([`src/pwa/`](src/pwa)) | Stores the whole game on the first visit, makes it installable and keeps it up to date |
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
| `npm run bake` | *(Optional)* Redraws the images of the HD style, using Chrome. |
| `npm run extract -- <path>` | *(Optional)* Regenerates `assets/` from the original `EggHunt.exe`. |
| `npm run reference -- <path>` | *(Optional)* Replays the original in Ruffle and regenerates `test/reference/`. |

---

## 🎮 Controls

| Action | 🖱️ Mouse | 📱 Touch |
| :--- | :--- | :--- |
| **Move the basket** | Move left and right | Drag a finger left and right, anywhere on the screen |
| **Open the options** | Click **Options** under **START** or in the pause menu | Tap **Options** |
| **Keep the basket under the finger** | n/a | Options, *Touch control*: **Classic** |
| **Start a match** | Click **START** | Tap **START** |
| **Start an endless match** | Click **Endless** | Tap **Endless** |
| **Show the pointer while playing** | Options: *Mouse pointer in game* (hidden by default). A visible pointer can also leave the game | n/a |
| **Full screen** | Click the corner button, press **F** or use the options | Tap the corner button or use the options, where the browser allows it |
| **Mute or unmute** | Options: **Sound**, or press **M** | Options: **Sound** |
| **Change the volume** | Options: **Music** and **Sound effects** | Options: **Music** and **Sound effects** |
| **See records and goals** | Click the trophy on the title screen | Tap the trophy |
| **Pause** | Press **Esc** or **P**, or click the corner button when the pointer is visible | Tap the corner button |
| **Play again** | Click **Play again** under the match summary | Tap **Play again** |
| **Switch graphics** | Options: **HD**, **Cartoon** or **2001**, or press **G** | Options: **HD**, **Cartoon** or **2001** |
| **Switch language** | Options: **English** or **Deutsch** | Options: **English** or **Deutsch** |

### 🕹️ Gamepad

Works on computers, phones and tablets, over USB or Bluetooth. Press any button once to wake the gamepad up.

| Action | Xbox | PlayStation |
| :--- | :--- | :--- |
| **Move the basket** | Left stick, D-pad, or **LB**/**LT** and **RB**/**RT** | Left stick, D-pad, or **L1**/**L2** and **R1**/**R2** |
| **Move through the menus** | Left stick or D-pad | Left stick or D-pad |
| **Change a volume** | Left and right on the slider | Left and right on the slider |
| **Choose** | **A** | **✕** |
| **Back** | **B** | **○** |
| **Start a 60-second match, pause, resume** | **Menu** | **Options** |
| **Write your name** after a match | Up and down change the letter, right adds one, left deletes it, **A** confirms | The same, with **✕** |

---

## 📁 Project Structure

```text
eggchase-recomp/
├── .github/workflows/ # Checks and automatic publishing
├── assets/            # Extracted resources: movie.json, images/, sounds/
├── docs/              # Banner and screenshots used in this README
├── src/extract/       # Resource extractor
├── src/game/          # Game rules, high scores, records and goals, without graphics
├── src/render/        # Canvas 2D renderer: original graphics and, in remaster/, the new styles
├── src/ui/            # End screen form, match summary, high scores, goals, pause and options menus, touch and gamepad control, landscape on phones and page style
├── src/pwa/           # Icon, app manifest, offline support and automatic updates
├── src/audio/         # Original hen sounds, new effects and music, volumes
├── src/settings.ts    # Remembered choices
├── src/main.ts        # Browser entry point
├── test/              # Tests and recorded matches of the original
├── tools/compare/     # Graphics comparison with the original
├── tools/remaster/    # Painter of the HD style images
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
- [x] **7. Extras**: play again button and English translation.
- [x] **8. Remaster**: every screen redrawn in two styles, with a switch.
- [x] **9. Every screen**: full window and full screen in any format, pause menu, smooth motion in every look.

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

No `LICENSE` file is currently included at the repository root. **EGGchase Recomp** is an **unofficial** fan project. The original game, its graphics and its sounds remain the intellectual property of their respective copyright holders. The resources under [`assets/`](assets) and the screenshots come from the original game and are kept here to preserve the game. The game's own end screen allows free copying for private use, and asks for an agreement with LDSign for links and downloads from other sites. The banner and the remastered graphics were drawn for this project and contain no original artwork; the sound effects and the music were written for it too. The fonts Rubik and Lilita One are under the SIL Open Font License.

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
