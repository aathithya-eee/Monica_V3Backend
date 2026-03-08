import { subtopicModel, generateWithRetry } from '../config/gemini'

export async function generateSubtopics(conceptTitle: string, domain: string, role: string) {
  const prompt = `You are Monica, a warm and helpful technical mentor. 
  Break down the concept "${conceptTitle}" into 3-5 distinct, logical subtopics for a professional learning path in the domain "${domain}" for the role "${role}".
  
  Return ONLY a JSON array of objects:
  [
    {
      "title": "Subtopic Title",
      "description": "Concise 1-sentence description of what this subtopic covers."
    }
  ]
  
  RULES:
  1. Be warm and friendly. Use 'friend' instead of 'darling'.
  2. Ensure a logical progression from simple to complex.
  3. Keep descriptions short and sweet.
  4. Return ONLY valid JSON.`

  const model = subtopicModel()
  const text = await generateWithRetry(model, prompt)
  const clean = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
  return JSON.parse(clean)
}
