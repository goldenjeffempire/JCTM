---
name: Vite HTML comment closing tag hazard
description: Never include literal closing head or body tags inside HTML comments in Vite index.html
---

Never place literal `</head>` or `</body>` text inside HTML comments in `artifacts/jctm-platform/index.html`.

**Why:** Vite's production HTML transform matches `</head>` via plain text matching and injects the compiled `<script type="module">` bundle and stylesheet right before the match. When `</head>` appeared inside a comment, Vite injected the entire React app bundle inside the HTML comment, freezing production on the loading splash screen.

**How to apply:** Keep comments in `index.html` free of literal HTML closing tags (`</head>`, `</body>`), and keep the Vitest guard in `adsterra.test.tsx` passing on every build.
