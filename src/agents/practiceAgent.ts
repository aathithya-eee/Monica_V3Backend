import { practiceModel, generateWithRetry } from '../config/gemini'

export interface PracticeOptions {
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced'
  scope: string // e.g., the concept title or a specific subtopic
  type: 'Scenario' | 'Program' | 'Quiz'
}

export async function generatePracticeProblem(options: PracticeOptions, domain: string) {
  const prompt = `You are Monica, a warm and helpful technical mentor. Generate a ${options.difficulty} level ${options.type} practice problem for the topic "${options.scope}" in the domain "${domain}".
  
  Return ONLY a JSON object:
  {
    "problem": "The text of the challenge. Be creative, realistic, and concise.",
    "solution_hints": ["Short hint 1", "Short hint 2"],
    "expected_concepts": ["Concept A", "Concept B"]
  }
  
  RULES:
  1. Be warm and friendly. Use 'friend' instead of 'darling'.
  2. Keep all text short and sweet. No long explanations.
  3. Ensure the challenge is basic but reflects the '${options.difficulty}' level.
  4. Return ONLY valid JSON.`

  const model = practiceModel()
  const text = await generateWithRetry(model, prompt)
  const clean = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
  return JSON.parse(clean)
}
