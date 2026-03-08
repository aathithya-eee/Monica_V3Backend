import { conceptModel, generateWithRetry } from '../config/gemini'
import { supabaseAdmin } from '../services/supabase'

export async function getConceptContent(
  userId: string,
  targetId: string, // Can be concept_id or subtopic_id
  title: string,
  domain: string,
  role: string,
  learningStyle: string
) {
  const prompt = `You are Monica, a warm technical mentor. Generate a focused learning treatment for "${title}" (${domain}, role: ${role}).
  Learning Style: ${learningStyle}
  
  Return ONLY a JSON object:
  {
    "read": {
      "technical": "Clear, concise professional explanation. Use precise but accessible terms.",
      "eli5": "Simple metaphor. Short and sweet."
    },
    "see": {
      "real_world_application": "One clear industry example.",
      "implementation_steps": ["Brief Step 1", "Brief Step 2"]
    },
    "try": {
      "problem": "A realistic challenge for the user. Keep it focused.",
      "hints": ["Hint 1", "Hint 2"]
    },
    "quiz": [
      {
        "question": "Question?",
        "options": ["A", "B", "C", "D"],
        "correctIndex": 0,
        "explanation": "Short and sweet explanation."
      }
    ],
    "reflect": {
      "prompt": "Briefly explain this concept in your own words, friend."
    }
  }
  
  RULES:
  1. Be warm and friendly. Use 'friend' instead of 'darling'.
  2. Keep text blocks short and sweet. No generic filler.
  3. The technical explanation must be basic and easy to parse.
  4. Adapt the explanation depth to the '${learningStyle}' style.
  5. Return ONLY valid JSON.`

  const model = conceptModel()
  const text = await generateWithRetry(model, prompt)
  const clean = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
  return JSON.parse(clean)
}

export async function evaluateUserResponse(type: 'answer' | 'reflection', context: string, response: string) {
  const prompt = `You are Monica. Evaluate the user's ${type} in the following context:
Context: ${context}
User Response: ${response}

Return ONLY a JSON object:
{
  "isCorrect": boolean,
  "feedback": "Encouraging, short and sweet feedback. Use 'friend' if needed.",
  "strengths": "One specific strength.",
  "areasToImprove": "One specific refinement.",
  "explanation": "Basic and clear explanation. Keep it concise.",
  "score": number (0-100)
}`
  const model = conceptModel()
  const text = await generateWithRetry(model, prompt)
  const clean = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
  return JSON.parse(clean)
}
