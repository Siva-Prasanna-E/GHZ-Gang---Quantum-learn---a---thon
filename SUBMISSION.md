# Submitting QuantumXplore (team checklist)

Repository: https://github.com/Siva-Prasanna-E/GHZ-Gang---Quantum-learn---a---thon
Live app (after step 2): https://siva-prasanna-e.github.io/GHZ-Gang---Quantum-learn---a---thon/

Everything you need is in the `submission/` folder:
- `QuantumXplore-upload.zip`: the web app (upload to the repo, step 1)
- `QuantumXplore-walkthrough.webm`: the narrated demo video, 5 min 34 s, 70 MB (publish it, step 3)

## 1. Upload the files (browser only, no Git needed)
1. Unzip `submission/QuantumXplore-upload.zip`.
2. Open the repository on GitHub (signed in as the repo owner) → **Add file → Upload files**.
3. Open the unzipped folder and drag **its contents** into the page: `index.html`, `styles.css`, `README.md`,
   `SUBMISSION.md`, `serve.ps1` and the folders `js`, `media`, `docs`, `tools`.
   Drag the contents, not the outer folder, so `index.html` ends up at the top level of the repo.
4. Commit message: `Add QuantumXplore web app` → **Commit changes**.
5. If the repo already had a `README.md`, GitHub replaces it with ours. That's intended.

## 2. Turn on GitHub Pages (makes the app live)
1. Repo → **Settings → Pages**.
2. **Source:** *Deploy from a branch*. **Branch:** `main`, folder `/ (root)` → **Save**.
3. Wait 1–2 minutes, refresh. The page shows *"Your site is live at …"*. Open it and check that the app loads.
4. Optional: on the repo's main page, click ⚙ next to **About** and paste the live URL into **Website** so assessors see it at the top.

## 3. Publish the demo video
The recorded walkthrough is `submission/QuantumXplore-walkthrough.webm` (narrated, 5 min 34 s). At 70 MB it is too big
for GitHub's normal file upload (25 MB limit), so **don't** put it in the repo's files. Pick **one** option instead:
- **GitHub Release (recommended, keeps everything in one place):** repo → **Releases → Create a new release** →
  tag `v1.0` → title `QuantumXplore v1.0` → drag the `.webm` into *"Attach binaries"* → **Publish release**.
  Right-click the attached file → copy the link.
- **YouTube (unlisted)** or **Google Drive (anyone with the link can view)**: upload the `.webm` and copy the share link.

Then edit `README.md` on GitHub (pencil icon) and replace `VIDEO_LINK: *(added after upload; see SUBMISSION.md)*`
with the link, for example `VIDEO_LINK: https://github.com/.../releases/download/v1.0/QuantumXplore-walkthrough.webm`.

## 4. Final check before submitting
- [ ] The live URL opens the app in Chrome/Edge, and the **▶ Walkthrough** plays with sound.
- [ ] The README shows the screenshots and the live link.
- [ ] The video link opens and plays.
- [ ] Submit the **repository URL** (and the live URL, if the form asks) to the organisers.

## Re-recording the video yourselves (optional)
Open the live app in Chrome/Edge → **▶ Walkthrough** → tick **"Also record it as a video file"** → **Narrated walkthrough**
→ in the browser prompt choose **this tab** and keep **"Also share tab audio"** on. The `.webm` downloads at the end.
To change the narration, edit the `S(...)` lines in `js/walkthrough.js` and run
`powershell -ExecutionPolicy Bypass -File tools\make-voice.ps1` on a Windows PC.
