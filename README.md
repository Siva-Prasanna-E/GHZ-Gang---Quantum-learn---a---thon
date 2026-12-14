# QuantumXplore: a zero-to-circuit quantum lab

**Quantum Learn-a-thon · Track 07: Qubits & Quantum Circuit Generation · Team GHZ Gang**

### ▶ Live app: https://siva-prasanna-e.github.io/GHZ-Gang---Quantum-learn---a---thon/

QuantumXplore is a beginner-friendly visual sandbox that connects **linear algebra** (matrices, statevectors) to
**qubit behaviour** (Bloch spheres, probabilities), modelled on IBM Quantum Composer. It is also a small learning
platform, with tracks for ECE, CSE, AI/ML, MECH and EEE students.

![QuantumXplore Composer (dark mode)](docs/screenshots/composer-dark.png)

---

## For assessors: how to evaluate (≈ 10 minutes)

1. **Open the live app** (link above) in **Chrome or Edge** on a laptop or desktop. Nothing to install or sign in to.
2. Press **▶ Walkthrough → Narrated walkthrough** (top right). A ~6-minute, fully animated tour with **voiceover and
   captions** demonstrates every feature on the real app (turn your sound on). Space = pause, ← → = previous/next scene, Esc = exit.
3. Then try it yourself:
   - **Composer:** drag **H** onto `q[0]`, then **CNOT** onto `q[0]`. Watch the Bloch spheres, probability bars and statevector update together.
   - **Click the CNOT** to choose the control and target qubits (like IBM Composer's *Edit gate* panel).
   - Press **⏮** then **▶** repeatedly to execute the circuit **one step per click**.
   - **Decompose:** see a Toffoli compiled into IBM's native gates `{rz, sx, x, cx}`, verified to fidelity 1.000000.
   - **Noise Lab**, **Learn** and **Missions** are one tab away. The **☀/☾** button switches light and dark mode.
4. 📹 A recorded copy of the walkthrough video is linked under [Demo video](#demo-video).

> Works offline too: download the repository (**Code → Download ZIP**), unzip, and double-click `index.html`.

---

## How the problem statement is covered

| Requirement | Where in QuantumXplore |
|---|---|
| Synchronise a **Bloch sphere**, a **circuit composer** and a **probability amplitude bar chart** | **Composer** tab: every edit re-simulates and updates all views, plus a live statevector |
| Dragging a gate (**H, X, Y, Z, CNOT, Rx/Ry/Rz**…) immediately updates all three views | Drag & drop palette; Bloch arrows animate, bars are coloured by phase |
| Superposition, phase, entanglement | Phase-coloured bars, Dirac-notation statevector, entanglement meter (Bloch arrows shrink when qubits entangle) |
| Automated circuit synthesis | **State → Circuit** tab: describe any state, get a circuit (Grover–Rudolph + phase gates) |
| Module: high-level unitaries → **native hardware basis gates** | **Decompose** tab: 5-stage compiler (unroll → map entangler → optimise → Euler basis translation) with matrix verification |

## Feature list

- **Composer (IBM-Composer style):** add/remove quantum & classical registers, edit control/target qubits, ctrl modifiers,
  angle editing (`pi/2`), undo/redo, step-by-step execution (⏮ ◀ ▶ ⏭), measurement & shot simulator, live two-way **OpenQASM 3**,
  **Qiskit** export with a snippet to run on real IBM hardware.
- **Decompose:** any gate (H, U(θ,φ,λ), custom 2×2 matrix, CH, CRZ, SWAP, Toffoli, Fredkin, C³X…) or your whole circuit →
  `{rz, sx, x, cx}`, `{rz, sx, x, cz}` (Heron), `{rz, ry, cx}` or `{U, cx}`; gate count, CX count, depth; Euler angles played on a Bloch sphere.
- **State → Circuit:** amplitude & phase sliders, presets (Bell, GHZ, W, QFT ramp, random), step-by-step explanation.
- **Noise Lab:** exact density-matrix simulation with 7 noise sliders (depolarizing 1q/2q, bit flip, phase flip, T₁, T₂, readout),
  fidelity, purity, ideal-vs-noisy bars, noisy Bloch spheres, fidelity per step, "which noise hurts most" sweep.
- **Learn (department tracks):** ECE arithmetic workbench (adders, subtractors, multipliers), CSE BB84 key exchange with an
  eavesdropper, AI/ML trainable quantum neuron, MECH dilution-refrigerator explorer, EEE error correction. Quizzes and official links throughout.
- **Missions:** 12 challenges with live match % and stars. **Examples:** 14 famous circuits.
- **Narrated walkthrough**, click-through tour, light/dark mode, keyboard shortcuts, works offline.

| Composer (light mode) | Decompose: Toffoli → native gates |
|---|---|
| ![](docs/screenshots/composer-light.png) | ![](docs/screenshots/decompose-light.png) |
| **Noise Lab** | **Learn: ECE arithmetic workbench** |
| ![](docs/screenshots/noise.png) | ![](docs/screenshots/learn-ece.png) |

## Demo video

📹 **QuantumXplore walkthrough (≈ 6 min, voiceover + captions):** see `VIDEO_LINK` below.
The same walkthrough plays live inside the app (**▶ Walkthrough**). It can also re-record itself to a video file:
tick *"Also record it as a video file"* and choose this tab with audio.

VIDEO_LINK: *(added after upload; see SUBMISSION.md)*

## Correctness checks we ran
- All 18 decomposed gates × 4 hardware bases rebuild the original unitary (fidelity 1.000000000).
- State synthesis reaches fidelity 1.0 for random 1–4 qubit states; OpenQASM export → import round-trips exactly.
- All 64 input combinations of the 7 arithmetic circuits match classical arithmetic.
- Noise channels match textbook formulas (e.g. amplitude damping γ = 0.3 leaves 70 % in |1⟩); the density-matrix trace stays 1.

## Tech
Plain **HTML + CSS + JavaScript**: no frameworks, no build step, no backend. It has its own statevector and density-matrix
simulators and transpiler. Voiceover clips are generated with the Windows speech engine (`tools/make-voice.ps1`).

| Path | What it does |
|---|---|
| `index.html`, `styles.css` | page layout and the light/dark design system |
| `js/core.js` | complex maths, gate library, statevector simulator |
| `js/transpile.js` | decomposition / transpiler engine |
| `js/circuit.js` | registers, layout, OpenQASM 3 import/export, Qiskit export |
| `js/draw.js` | circuit SVG, Bloch-sphere canvas, matrix heat-maps |
| `js/app.js` | Composer UI, step-by-step execution, theme |
| `js/labs.js`, `js/learn.js` | Decompose & State → Circuit pages, synthesis, missions |
| `js/noise.js` | density-matrix simulator + Noise Lab |
| `js/academy.js` | Learn tracks, workbenches, quizzes, links |
| `js/demo.js`, `js/walkthrough.js` | examples, click-through tour, narrated walkthrough & recorder |
| `media/voice/` | voiceover clips for the walkthrough |
| `serve.ps1` | optional local web server (`powershell -ExecutionPolicy Bypass -File serve.ps1` → http://localhost:8765) |

## Learn more
[IBM Quantum Learning](https://quantum.cloud.ibm.com/learning) ·
[Qiskit documentation](https://quantum.cloud.ibm.com/docs/en/guides) ·
[OpenQASM 3 specification](https://openqasm.com/) ·
[Qiskit noise models](https://quantum.cloud.ibm.com/docs/en/guides/build-noise-models)
