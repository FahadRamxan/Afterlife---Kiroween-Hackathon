# Submission checklist (Prompt 100)

Kiroween 2026, category Resurrection. The deadline is 4 December 2026 at 2:00 PM Pacific (5 December, 3:00 AM in Pakistan). Each item says how it was checked. Ticked items were checked on 4 December.

1. [x] **The repo is public** with the MIT license in its About section (GitHub's API says `public`, `MIT`), and `.kiro/` is committed (specs, steering, hooks, the proof-reviewer agent).
2. [ ] **The live site works logged out:** https://afterlife-kiroween.vercel.app, with the API on AWS Lightsail. The Judge Playground (`/playground`) goes from a recorded run to a verified certificate in under 5 minutes; `pnpm smoke:prod https://afterlife-kiroween.vercel.app` runs it, the golden path and the landing page. The stack stays up until 29 January 2027, the end of judging.
3. [ ] **`pnpm ci:local` is green** on the submitted commit. Not done: the nightly Kiro Crew job (it was not scheduled; `docs/kiro-usage.md` says so).
4. [ ] **The video** is public on YouTube and under 3:00, and its link is in the README.
5. [x] **FBR, said plainly:** every FBR claim in the product says "FBR-ready (sandbox)", and the receipt adds "simulated" while there is no FBR token; no FBR logo is used anywhere. Every market figure has its source (the README's "Who it is for", and `docs/who-it-is-for.md`).
6. [ ] **The Devpost text** has the category (Resurrection), the Kiro write-up, the test instructions, and the bonus prizes we enter: Best Startup (Matrix AE, with the founders' LinkedIn profiles), Ghost of Kiroween Past only if the same accounts entered Kiroween 2025, the blog URL if one is written, and each person's own social post. Kiro Crew only if the Crew app is finished.
7. [ ] **Every team member** is added to the Devpost project.
8. [x] **The README is refreshed** (Prompt 98, 4 December): how to try it in 5 minutes, who it is for, how we used Kiro, and a Status that says what works, what does not yet, and which prompts were not done.

After submitting: tag the submitted commit `kiroween-submission`, push the tag, and keep screenshots of the confirmation page.
