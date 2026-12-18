# EDUVANCE AI — Known Limitations & Environment Dependencies

1. **External LLM Keys (`LLM_PROVIDER=none` by default)**
   - Without `GEMINI_API_KEY` or `OPENAI_API_KEY`, AI Tutor and Exam Notes fall back to transparent source-grounded extractive mode rather than calling an external LLM or fabricating generated responses.

2. **Host Tesseract Binary Availability**
   - On Windows hosts without `tesseract` in `PATH`, scanned image/scanned PDF OCR is flagged (`ocr_tesseract_available: false`) rather than fabricated. Inside `backend/Dockerfile` (used for Render / Docker), `tesseract-ocr` is installed.

3. **SMTP Password Recovery**
   - Password reset email dispatch is not enabled without configuring an external SMTP relay; local/development instances surface clear guidance on the sign-in screen.

4. **Scholarly Metadata Access Boundaries**
   - Research Discovery queries public APIs (OpenAlex, arXiv, Crossref). Closed-access publisher full text is not bypassed; analyses label whether insights come from metadata/abstracts or user-uploaded full text.

5. **Non-Clinical Academic Boundaries**
   - Academic Wellbeing check-ins and Cognitive Memory / Digital Twin indicators provide workload balancing and counterfactual estimates, not clinical diagnoses or guaranteed grade/examination predictions.
