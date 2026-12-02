# Put Math Master Coach on the Lenovo Idea Tab 11

The app is just files. It needs an **https** address so it can install to the home screen and work offline.

## 1. Upload (GitHub Pages)

1. On github.com, create a new repository, e.g. `math-master-coach` (keep it separate from Math Coach).
2. Unzip `math-master-coach-site.zip` and upload **the files inside it** (index.html at the top level).
3. Repository → Settings → Pages → Source: *Deploy from a branch*, branch `main`, folder `/ (root)`. Save.
4. After a minute the address appears, like `https://<your-username>.github.io/math-master-coach/`.

## 2. Install on the tablet

1. On the Lenovo, open that address in **Chrome**.
2. Tap **⋮ → Install app** (or *Add to Home screen*).
3. Open it from the home screen. After the first visit it works offline.

## 3. First launch (grown-up)

1. Type your child's first name.
2. Create a **parent PIN** (4–6 digits). Write it down: it can't be recovered.
3. Hand the tablet over: your child taps **Start the check**.

## Updating later

Upload the new files over the old ones. The app picks up the new version the next time it opens online.

## Checking it works

Open `…/tests.html` on the tablet: it should say **"N passed, 0 failed"**. This page doesn't touch your child's progress.
