# Saranya S: portfolio website

Audiologist and Speech-Language Pathologist. HTML, CSS and plain JavaScript, with Three.js (included in the folder) for the 3D parts. No build step and nothing to install.

## What is inside

| Part | What it does |
| --- | --- |
| Home | 3D cochlea with a travelling wave. The pitch slider shows where that frequency is processed. |
| Sound Quest | 3D game: 9 roles as clinics, 9 conferences and workshops as gold notes. Keyboard, touch and tap-to-walk. |
| About, Expertise, Experience, Internships, Education, Workshops, Contact | The portfolio content, with light and dark themes. |

```
portfolio/
  index.html
  css/        style.css, responsive.css, animations.css, game.css
  js/         main.js, theme.js, timeline.js, hero3d.js, game.js, vendor/three.min.js
  assets/     images/ (og-cover.png, certificates/), icons/favicon.svg, documents/Saranya_S_Resume.pdf
  README.md
```

## Run it in VS Code

1. Unzip, then choose **File > Open Folder** and pick `portfolio`.
2. Install the **Live Server** extension.
3. Right-click `index.html` and choose **Open with Live Server**.

Double-clicking `index.html` also opens it. Add `#play` to the address to open the game directly.

## Add your photograph

Save a portrait as `assets/images/profile.jpg` (about 800 x 1000 pixels, face near the top). It replaces the "SS" placeholder automatically.

## Replace the resume

The original resume is already at `assets/documents/Saranya_S_Resume.pdf`. To update it, overwrite that file and keep the same name.

## Add certificate or attendance images

Save them in `assets/images/certificates/` using these names:

`tanisha.jpg`, `ishaicon.jpg`, `medel.jpg`, `cleft.jpg`, `merf.jpg`, `raam.jpg`, `mmc.jpg`, `fees.jpg`, `hearingaid.jpg`

Remove any personal ID numbers from the images before publishing.

## Edit the content

All text is in `index.html`. The game reads roles from the list with `id="timeline"` and events from the list with `id="events"`, so editing those updates the game too. A new role needs its own `data-id` and `data-start` (for example `2027-01`).

## Before you publish

A public site shows your phone number and email to anyone, and the resume PDF contains them too. Remove any you want to keep private. A public GitHub repository also exposes these files.

## Deploy with Netlify

1. Sign in at https://app.netlify.com/drop.
2. Drag the `portfolio` folder onto the page.
3. Netlify gives you a web address. You can change the site name in its settings.

## Deploy with GitHub Pages

1. Create a repository, for example `portfolio`.
2. Upload the **contents** of the `portfolio` folder, so `index.html` is at the top level.
3. Open **Settings > Pages**, choose **Deploy from a branch**, pick `main` and `/ (root)`, then save.
4. After a few minutes the site is at `https://YOUR-USERNAME.github.io/portfolio/`.

Command line version:

```
git init
git add .
git commit -m "Portfolio website"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/portfolio.git
git push -u origin main
```

## After deploying

For link previews on WhatsApp and LinkedIn, change `og:image` in `index.html` to the full address, for example `https://your-site.netlify.app/assets/images/og-cover.png`.
