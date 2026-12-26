# CIN & LLPIN Checker — Corporate Registry Validator

**Live Demo:** [https://filesure-cin-checker-pi.vercel.app](https://filesure-cin-checker-pi.vercel.app)


A fast, high-contrast bulk validator and decoder for Indian **Corporate Identity Numbers (CIN)** and **Limited Liability Partnership Identification Numbers (LLPIN)**, built for Chartered Accountants (CAs), corporate lawyers, and business owners.

> *Concept tool built for the FileSure hiring brief.*

---

## Performance & Quality Benchmarks (Google Lighthouse)
- **Performance:** `100 / 100`
- **Accessibility:** `100 / 100`
- **Best Practices:** `100 / 100`
- **SEO:** `100 / 100`

---

## Tech Stack
- **Framework:** Next.js (App Router) + React + TypeScript
- **Styling:** Tailwind CSS (high-contrast accessible palette, responsive mobile & desktop grid)
- **Icons:** Lucide React + custom inline SVG brand mark
- **Deployment:** Vercel

---

## What It Validates & Decodes
- **21-Character CIN (`L/U` + `5-digit NIC` + `2-letter State` + `4-digit Year` + `3-letter Class` + `6-digit ROC Reg No.`)**
  - **Entity Type:** Company (`CIN`) vs. LLP (`LLPIN`)
  - **Listing Status:** Listed (`L`) vs. Unlisted (`U`)
  - **State / ROC Jurisdiction:** Full Indian state/UT name mapped from official MCA codes (including `TG`/`TS`, `OR`/`OD`, `UT`/`UK`/`UR`, and UTs)
  - **Year of Incorporation:** Validated against historical bounds (1850–present; rejects future years)
  - **Company Category:** `PLC`, `PTC`, `OPC`, `GOI`, `SGC`, `NPL`, `GAP`, `GAT`, `ULT`, `ULL`, `FTC`
  - **NIC Industry Division & ROC Registration Number**
- **7-Character LLPIN (`AAA-1234`)**
  - Validates 3-letter prefix + hyphen + 4-digit sequence and catches missing-hyphen typos (`AAA1234`).

---

## Edge Cases & UX Safeguards
- **Zero-Instruction Onboarding:** Clean empty state with a 1-click **Try Sample Batch** button and `.csv` / `.txt` file upload.
- **Pinpointed Error Reasons:** Clearly explains *why* an entry failed (length mismatch, unknown state code, future incorporation year, invalid listing status, or malformed LLPIN) and labels incomplete inputs as `Unknown Format` without cluttering the UI with blank dashes.
- **Input Normalization & Duplicate Detection:** Auto-trims and uppercases lowercase inputs while flagging normalized and duplicate rows.
- **Large Batch Performance & CSV Export:** Caps initial DOM rendering at 100 cards with instant summary stats, status filters (`All` / `Valid` / `Invalid`), live search, and 1-click **Export CSV** for Excel/CA audit workflows.

---

## AI Chat Logs
Raw, unedited AI session exports used while building and refining this project are stored in [`/ai-chats`](./ai-chats).
