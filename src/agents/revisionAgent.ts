import { revisionModel, generateWithRetry } from '../config/gemini'

export async function generateRevisionContent(conceptTitle: string, domain: string, revisionNumber: number) {
    const prompt = `You are Monica, the cinematic coach. Generate a revision session for "${conceptTitle}" in the domain "${domain}".
This is Revision Stage ${revisionNumber} (SM2).

REVISION STAGE GUIDELINES:
- Stage 1: Brief context + 1 typed problem + 2 MCQ.
- Stage 2: NO context + 1 typed problem + 2 harder MCQ.
- Stage 3: 1 application problem + 2 MCQ + reflect prompt.
- Stage 4: 1 cross-concept problem + 2 MCQ.
- Stage 5: 1 real-world mastery problem + 2 MCQ + full reflect prompt.

Return ONLY a JSON object:
{
  "context": "Brief refresher if applicable (null for stage 2+)",
  "problems": [
    {
       "type": "typed",
       "question": "The problem statement...",
       "expectedSolution": "Core points to check"
    }
  ],
  "quiz": [
    {
      "question": "...",
      "options": ["A", "B", "C", "D"],
      "correctIndex": 0,
      "explanation": "..."
    }
    // ... total 2 MCQ
  ],
  "reflect": "Prompt if applicable (null for stages 1, 2, 4)"
}

Tone: Dramatic, challenging, and mastery-focused.
Return ONLY valid JSON.`

    const model = revisionModel()
    const text = await generateWithRetry(model, prompt)
    const clean = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
    return JSON.parse(clean)
}
