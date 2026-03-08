import { GoogleGenerativeAI, GenerativeModel } from '@google/generative-ai'

const MODEL = 'gemini-2.5-flash'

function makeClient(apiKey: string): GenerativeModel {
    if (!apiKey) throw new Error('Missing Gemini API key')
    const genAI = new GoogleGenerativeAI(apiKey)
    return genAI.getGenerativeModel({
        model: MODEL,
        generationConfig: { responseMimeType: "application/json" }
    })
}

// One client per agent — separate API keys for independent rate limits
export const jobRoleModel = () => makeClient(process.env.GEMINI_KEY_JOB_ROLE || '')
export const skillMapperModel = () => makeClient(process.env.GEMINI_KEY_SKILL_MAPPER || '')
export const roadmapModel = () => makeClient(process.env.GEMINI_KEY_ROADMAP || '')
export const conceptModel = () => makeClient(process.env.GEMINI_KEY_CONCEPT || '')
export const subtopicModel = () => makeClient(process.env.GEMINI_KEY_SUBTOPIC || '')
export const evaluationModel = () => makeClient(process.env.GEMINI_KEY_EVALUATION || '')
export const practiceModel = () => makeClient(process.env.GEMINI_KEY_PRACTICE || '')
export const revisionModel = () => makeClient(process.env.GEMINI_KEY_REVISION || '')
export const coachModel = () => makeClient(process.env.GEMINI_KEY_COACH || '')
export const reminderModel = () => makeClient(process.env.GEMINI_KEY_REMINDER || '')

/**
 * Calls model.generateContent with automatic retry on 429 rate-limit errors.
 * Waits 15s → 30s → 45s between attempts.
 */
export async function generateWithRetry(
    model: GenerativeModel,
    prompt: string,
    retries = 3
): Promise<string> {
    for (let i = 0; i < retries; i++) {
        try {
            const result = await model.generateContent(prompt)
            return result.response.text().trim()
        } catch (err: any) {
            // Check for 429 status code in Gemini error responses
            if (err?.status === 429 && i < retries - 1) {
                const delay = (i + 1) * 15_000 // 15s, 30s, 45s
                console.warn(`[Gemini] Rate limited (429). Retrying in ${delay / 1000}s... (attempt ${i + 1}/${retries})`)
                await new Promise((res) => setTimeout(res, delay))
            } else {
                throw err
            }
        }
    }
    throw new Error('generateWithRetry: all retries exhausted')
}
