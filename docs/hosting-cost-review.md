# Firebase Hosting cost review

Nothing in this change was deployed.

## What gets uploaded

`firebase.json` hosts the repository root (`.`). With the ignore rules that were already in `main`, a deploy of this tree would upload about **1.79 GB** (1,788 MB) across roughly **12,300 files**. After the safe ignore additions in this PR, the same tree is about **1.77 GB** (1,771 MB) across **12,229 files**.

Largest student-facing files that are still required by the app:

| Size | File | Why it stays |
| --- | --- | --- |
| 72.8 MB | `data/banks/neet.json` | `data.js` still lists this bank file |
| 38.9 MB | `data/banks/jee_main.json` | `data.js` still lists this bank file |
| 28.8 MB | `data/nav/pyq_papers/nta_abhyas_jee_main/nta-abhyas-jee-main-2020.json` | PYQ paper data |
| 24.2 MB | `data/nav/pyq_papers/nta_abhyas_neet/nta-abhyas-neet-2020.json` | PYQ paper data |
| 21.4 MB | `data/tests/jee_main_examgoal_2027/_eg_group_tests.json` | test series data |

No archive PDFs were found in this repository. The live Reference Library loads PDFs from Drive / Internet Archive, not from Hosting.

## Safe ignore changes in this PR

These files are not referenced by the student HTML/JS in this repo, or they are local preview/dev artifacts:

- source maps (`*.map`)
- CSV files
- `reports/**`
- scratch copies: `_live_data.js`, `_live_aiims.json`, `index_original.html`, `landing_old.html`, `scratch_vercel.html`, `body.txt`
- local preview page `ncert-textbook.html`
- unused `assets/quantrex-cinematic.mp4` (9.4 MB; not referenced by this repo or the live home/login/app HTML checked on 2026-12-29)
- audit/scan JSON that the student app does not fetch, including `data/qx_image_scan.json` (5.1 MB)

Question banks, chapter JSON, figures, sitemaps, and NCERT textbook JSON stay on Hosting.

## Cache and file names

This site does not use a bundler that content-hashes every filename. JS/CSS keep stable names and are cache-busted with query strings such as `?v=qxncert12`. Firebase Hosting already de-duplicates by content hash, so unchanged files are not re-uploaded.

Do not add a build that rewrites or renames every file on each deploy.

Current headers, kept or extended:

- HTML: `max-age=0, must-revalidate`
- versioned JS/CSS and images/fonts: long cache
- `/data/**/*.json`: 1 day cache with stale-while-revalidate
- audio/video: long cache

## Expected upload for this change

The NCERT alignment adds or rewrites about **16 MB** of Hosting JSON plus the NCERT JS/CSS and book covers. The first Hosting deploy of this branch would upload those changed files only. Later deploys that do not touch them should upload almost nothing for the NCERT set.

A full deploy of this GitHub branch onto production is **not** safe by itself: live Hosting is ahead of this repository for files outside the NCERT snapshot. Apply the NCERT files onto the current live tree after local verification.

## Owner decisions

1. Keep only the latest **2 or 3** Hosting releases. Older releases still count toward storage.
2. Leave the large exam-bank JSON on Hosting only while the app still fetches those whole files. If chapter shards become the only load path, the 70 MB+ banks can move off Hosting.
3. If a future archive PDF must be public, put it in Firebase Storage or a CDN rather than Hosting. Storage is usually cheaper for large infrequently changed files; Hosting is better for the small JSON the app fetches on every visit.
4. Confirm `assets/quantrex-cinematic.mp4` is unused before the next production deploy. This PR excludes it from Hosting because no current page reference was found.
5. Production Hosting is newer than this GitHub snapshot. Cost work on the live tree should be re-measured there before the next deploy.
