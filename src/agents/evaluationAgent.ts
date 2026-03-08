import { evaluationModel, generateWithRetry } from '../config/gemini'

export async function evaluateResponse(
  type: 'practice' | 'quiz' | 'reflection',
  context: string,
  userAnswer: string,
  previousEvaluations?: any[]
) {
  const prompt = `You are Monica, a warm and encouraging technical coach. Evaluate the user's ${type} for the following context.
  
  CONTEXT: ${context}
  USER ANSWER: ${userAnswer}
  ${previousEvaluations ? `PREVIOUS ATTEMPTS HISTORY: ${JSON.stringify(previousEvaluations)}` : ''}
  
  Return ONLY a JSON object:
  {
    "score": number (0-100),
    "feedback": "Short and sweet, encouraging feedback. Use 'friend' instead of 'darling'. Acknowledge progress.",
    "isCorrect": boolean,
    "improvement_areas": ["Brief point 1", "Brief point 2"],
    "explanation": "Basic and clear explanation of the correct approach. Keep it concise."
  }
  
  RULES:
  1. Be warm and friendly. Use 'friend' as your primary term of endearment if any.
  2. Keep all text fields short and sweet. No long walls of text.
  3. Explanations should be basic and easy to understand.
  4. If score is lower than last attempt, be extra encouraging.
  5. Return ONLY valid JSON.`

  const model = evaluationModel()
  const text = await generateWithRetry(model, prompt)
  const clean = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
  return JSON.parse(clean)
}
