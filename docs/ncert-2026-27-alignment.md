# NCERT catalog alignment — Reprint 2026-27

This change updates the NCERT Textbook section to the current official chapter lists.
Question text was not copied from NCERT PDFs. Missing items are listed below.

## Data source

- Live catalog: `https://www.quantrexacademy.com/data/ncert/catalog.json`
- Live chapters: `data/ncert/books/{bookId}/{chapterId}__{exercise|exemplar|examples}.json`
- UI: `assets/qx-ncert.js` reads those Hosting JSON files. Firestore is not the NCERT textbook store.
- This GitHub `main` snapshot was behind production, so the live Hosting JSON was copied into the repo before alignment.

## What changed

- Audit rows: 260
- Status counts: {'present': 139, 'dropped_old_chapter_still_shown': 20, 'numbering_mismatch': 48, 'old_edition_chapter_not_in_current_book': 26, 'official_current_chapter_missing_on_site': 27}
- Textbook exercise labels renumbered: 1110
- Exercise questions marked removed from the current book: 1
- Placeholder chapters added for current Class 8 books: 27
- Dropped and previous-edition chapters stay in the catalog with `status: removed` and remain openable.
- Exemplar labels were left on the official Exemplar numbering, which still uses the older chapter units.

## Remaining content gaps

These items need official question records. They were not invented.

- `numbering_mismatch` maths-11 ch 10 Straight Lines: Exemplar Q57 (match columns) missing
- `present` maths-12-p1 ch 2 Inverse Trigonometric Functions: Exemplar Q23, Q31, Q32 missing
- `present` maths-12-p1 ch 4 Determinants: Exercise 4.1 Q1 missing; Exemplar Q27 missing
- `present` maths-12-p2 ch 7 Integrals: 161 of 261 numbered exercise questions missing across Ex 7.1-7.10 and Miscellaneous; Exemplar: 21 of 63 missing
- `present` maths-12-p2 ch 9 Differential Equations: Exercise 9.5 Q18 missing
- `present` physics-11-p1 ch 3 Motion in a Plane: Exemplar 4.32 missing
- `present` physics-11-p1 ch 5 Work, Energy and Power: Exemplar 6.33 missing
- `present` physics-11-p2 ch 11 Thermodynamics: Exemplar 12.9 and 12.23 missing
- `present` physics-11-p2 ch 12 Kinetic Theory: Exemplar 13.10 missing
- `present` physics-12-p1 ch 1 Electric Charges and Fields: Exemplar 1.20, 1.23, 1.28 missing
- `present` physics-12-p1 ch 4 Moving Charges and Magnetism: Exemplar 4.21 missing
- `present` physics-12-p1 ch 6 Electromagnetic Induction: Exemplar 6.17, 6.19 missing
- `present` physics-12-p1 ch 8 Electromagnetic Waves: Exemplar 8.28, 8.30 missing
- `present` physics-12-p2 ch 9 Ray Optics and Optical Instruments: Exemplar 9.32 missing
- `present` physics-12-p2 ch 11 Dual Nature of Radiation and Matter: Exemplar 11.20 missing
- `present` physics-12-p2 ch 13 Nuclei: Exemplar 13.13 missing
- `present` physics-12-p2 ch 14 Semiconductor Electronics: Materials, Devices and Simple Circuits: Exemplar 14.5 missing
- `present` chemistry-11-p1 ch 4 Chemical Bonding and Molecular Structure: About 25 of 40 official exercises missing; site has 15 records, a subset
- `numbering_mismatch` chemistry-11-p2 ch 12 Organic Chemistry – Some Basic Principles and Techniques: About 28 of 40 official exercises missing; site has 12 records, a subset
- `numbering_mismatch` chemistry-12-p1 ch 2 Solutions: Site splits official 1.3 into two records and still includes dropped question 2.37 (acetone/chloroform vapour pressure)
- `present` biology-11 ch 4 Animal Kingdom: Exemplar missing VSA 15 and all 13 Short Answer questions (14 missing)
- `present` biology-11 ch 8 Cell: The Unit of Life: Exemplar missing all 8 Short Answer and all 10 Long Answer questions (18 missing)
- `numbering_mismatch` biology-12 ch 13 Organisms and Populations: Exemplar Short Answer 10 (age pyramid) missing
- `present` maths-7-p1 ch 1 Large Numbers Around Us: End Figure it Out has 14; site 9. Missing official 9, 11, 12, 13, 14
- `present` maths-7-p1 ch 2 Arithmetic Expressions: End Figure it Out has 6; site 5. Missing official 6
- `present` maths-7-p1 ch 3 A Peek Beyond the Point: End Figure it Out has 16; site 11. Missing official 3, 6, 10, 15, 16
- `present` maths-7-p1 ch 4 Expressions using Letter-Numbers: End Figure it Out has 15; site 5. Missing official 5 and 7-15
- `present` maths-7-p1 ch 5 Parallel and Intersecting Lines: End Figure it Out has 6; site has official 5 and 6 plus 2 questions not in that end set. Missing official 1-4
- `present` maths-7-p1 ch 6 Number Play: End Figure it Out has 11; site 10. Missing official 3
- `present` maths-7-p1 ch 7 A Tale of Three Intersecting Lines: End Figure it Out has 4; site 4. Match
- `present` maths-7-p1 ch 8 Working with Fractions: End Figure it Out has 12; site 9. Missing official 10, 11, 12
- `present` maths-7-p2 ch 1 Geometric Twins: End Figure it Out has 6; site 5. Missing official 6
- `present` maths-7-p2 ch 2 Operations with Integers: End Figure it Out has 16; site 8. Missing official 5, 7, 11-16
- `present` maths-7-p2 ch 3 Finding Common Ground: End Figure it Out has 13; site 8. Missing official 1, 9, 10, 12, 13
- `present` maths-7-p2 ch 4 Another Peek Beyond the Point: End Figure it Out has 11; site 7. Missing official 2, 7, 9, 10
- `present` maths-7-p2 ch 5 Connecting the Dots...: End Figure it Out has 13 including projects; site 4. Missing official 1 and 6-13
- `present` maths-7-p2 ch 6 Constructions and Tilings: No single numbered end exercise; site has 4 activity-style questions. Not counted question-by-question
- `present` maths-7-p2 ch 7 Finding the Unknown: End Figure it Out has 20; site 9. Missing official 3, 4, 5, 8, 14-20
- `present` science-7 ch 10 Life Processes in Plants: Missing official Q10: Photosynthesis and respiration are essential to maintain balance in nature. Discuss.
- `official_current_chapter_missing_on_site` Class VIII Ganita Prakash Part I/II, Reprint 2026-27 ch 1 A Square and A Cube (Part I): Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Ganita Prakash Part I/II, Reprint 2026-27 ch 2 Power Play (Part I): Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Ganita Prakash Part I/II, Reprint 2026-27 ch 3 A Story of Numbers (Part I): Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Ganita Prakash Part I/II, Reprint 2026-27 ch 4 Quadrilaterals (Part I): Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Ganita Prakash Part I/II, Reprint 2026-27 ch 5 Number Play (Part I): Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Ganita Prakash Part I/II, Reprint 2026-27 ch 6 We Distribute, Yet Things Multiply (Part I): Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Ganita Prakash Part I/II, Reprint 2026-27 ch 7 Proportional Reasoning-1 (Part I): Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Ganita Prakash Part I/II, Reprint 2026-27 ch 1 Fractions in Disguise (Part II): Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Ganita Prakash Part I/II, Reprint 2026-27 ch 2 The Baudhayana-Pythagoras Theorem (Part II): Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Ganita Prakash Part I/II, Reprint 2026-27 ch 3 Proportional Reasoning-2 (Part II): Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Ganita Prakash Part I/II, Reprint 2026-27 ch 4 Exploring Some Geometric Themes (Part II): Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Ganita Prakash Part I/II, Reprint 2026-27 ch 5 Tales by Dots and Lines (Part II): Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Ganita Prakash Part I/II, Reprint 2026-27 ch 6 Algebra Play (Part II): Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Ganita Prakash Part I/II, Reprint 2026-27 ch 7 Area (Part II): Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Curiosity, Reprint 2026-27 ch 1 Exploring the Investigative World of Science: Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Curiosity, Reprint 2026-27 ch 2 The Invisible Living World: Beyond Our Naked Eye: Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Curiosity, Reprint 2026-27 ch 3 Health: The Ultimate Treasure: Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Curiosity, Reprint 2026-27 ch 4 Electricity: Magnetic and Heating Effects: Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Curiosity, Reprint 2026-27 ch 5 Exploring Forces: Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Curiosity, Reprint 2026-27 ch 6 Pressure, Winds, Storms, and Cyclones: Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Curiosity, Reprint 2026-27 ch 7 Particulate Nature of Matter: Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Curiosity, Reprint 2026-27 ch 8 Nature of Matter: Elements, Compounds, and Mixtures: Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Curiosity, Reprint 2026-27 ch 9 The Amazing World of Solutes, Solvents, and Solutions: Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Curiosity, Reprint 2026-27 ch 10 Light: Mirrors and Lenses: Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Curiosity, Reprint 2026-27 ch 11 Keeping Time with the Skies: Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Curiosity, Reprint 2026-27 ch 12 How Nature Works in Harmony: Official question content. Not copied from NCERT PDFs.
- `official_current_chapter_missing_on_site` Class VIII Curiosity, Reprint 2026-27 ch 13 Our Home: Earth, a Unique Life Sustaining Planet: Official question content. Not copied from NCERT PDFs.
- `present` maths-9-p1 ch 1 Orienting Yourself: The Use of Coordinates: Exercise sets 1.1 and 1.2 present (8). All 16 End-of-Chapter Exercises missing.
- `present` maths-9-p1 ch 2 Introduction to Linear Polynomials: Exercise sets present and End-of-Chapter 1-5 present. Starred End-of-Chapter 6-14 missing (9).
- `present` maths-9-p1 ch 3 The World of Numbers: End-of-Chapter Exercises absent. Also missing Exercise Set 3.1 Q4-Q5 and Exercise Set 3.5 Q4.
- `present` maths-9-p1 ch 4 Exploring Algebraic Identities: End-of-Chapter Exercises absent (13). Site also stores two explanatory passages as exercise records.
- `present` maths-9-p1 ch 5 I'm Up and Down, and Round and Round: End-of-Chapter Exercises absent (26).
- `present` maths-9-p1 ch 6 Measuring Space: Perimeter and Area: Exercise sets and End-of-Chapter questions are present, including later items embedded in records. No confirmed missing exercise.
- `present` maths-9-p1 ch 7 The Mathematics of Maybe: Introduction to Probability: Exercise Set 7.1 Q2 missing. End-of-Chapter questions are embedded through *16.
- `present` maths-9-p1 ch 8 Predicting What Comes Next: Exploring Sequences and Progressions: Exercise sets present. End-of-Chapter questions embedded, including starred items.
- `present` maths-9-p2 ch 9 Propositions and their Converses: Missing starred Exercise Set 9.1 Q3. No separate End-of-Chapter section.
- `present` maths-9-p2 ch 10 How Quantities Combine: Understanding Data: Most sets and End-of-Chapter present. Some set items were not confirmed one-by-one because of grouping.
- `present` maths-9-p2 ch 11 The World of Algorithms: Exercise sets and End-of-Chapter present, including starred items embedded.
- `present` maths-9-p2 ch 12 Quadrilaterals: Exercise sets and End-of-Chapter present, including items embedded in records.
- `present` maths-9-p2 ch 13 Two Variables, One Line: Exercise sets and End-of-Chapter present, including items embedded in records.
- `present` maths-9-p2 ch 14 Math of Space: Surface Area and Volume: Exercise sets present. All 22 End-of-Chapter Exercises missing.
- `present` science-9 ch 2 Cell: The Building Block of Life: Official Revise has 16. Site stores 8 activity steps plus official revise 9, 10, 12-16. Missing revise 1-8 and 11.
- `present` maths-10 ch 8 Introduction to Trigonometry: Exercise 8.1 Q8 missing. Official Q3 is inside site 8.1.2 and official Q5 is inside site 8.1.6.
- `present` maths-10 ch 12 Surface Areas and Volumes: Exercise 12.2 (8 questions on combination of solids) missing. Site has only Exercise 12.1 (9).
- `present` science-10 ch 1 Chemical Reactions and Equations: Intext QUESTIONS: official 8, site 3. End exercises 20 match.
- `present` science-10 ch 2 Acids, Bases and Salts: Intext QUESTIONS: official 18, site 15. End exercises 15 match.
- `present` science-10 ch 3 Metals and Non-metals: Intext QUESTIONS: official 15, site 3. End exercises 16 match.
- `present` science-10 ch 4 Carbon and its Compounds: Intext QUESTIONS: official 18, site 11. End exercises 15 match.
- `present` science-10 ch 5 Life Processes: Intext QUESTIONS: official 17, site 16. End exercises 13 match.
- `present` science-10 ch 6 Control and Coordination: Intext QUESTIONS: official 16, site 10. End exercises 12 match.
- `present` science-10 ch 13 Our Environment: Intext QUESTIONS: official 7, site 0. End exercises 9 match.

## How to apply later

Do not run this against production until the owner has verified the preview.

1. Review this branch locally: `npx serve . -l 3000` then open `/ncert-textbook.html`. That preview page is ignored by Hosting.
2. After verification, deploy Hosting only. No Firestore migration is required.
3. Suggested Hosting deploy, when the owner asks for it:
   `npx firebase-tools deploy --only hosting --project quantrexacademy-app`

