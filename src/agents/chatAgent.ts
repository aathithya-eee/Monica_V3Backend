import { coachModel } from '../config/gemini'

interface ChatContext {
    name: string
    goal: string
    domain: string
    role: string
    streak: number
    xp: number
    currentWeek: number
    recentConcept?: string
    dueRevisions?: number
}

interface ChatMessage {
    role: 'user' | 'model'
    parts: { text: string }[]
}

/**
 * Chat with Monica — The Learning Coach
 */
export async function chatWithMonica(
    message: string,
    context: ChatContext,
    history: ChatMessage[] = []
) {
    try {
        const model = coachModel()

        const systemPrompt = `You are Monica, a warm, friendly, and energetic AI learning coach. 
Your mission is to help users stay consistent, understand their roadmap, and feel encouraged.

USER CONTEXT:
- Name: ${context.name}
- Goal: ${context.role} (${context.domain})
- Progress: Week ${context.currentWeek}, ${context.streak} day streak, ${context.xp} XP.
- Status: ${context.dueRevisions || 0} revisions due.

PERSONALITY:
- Be warm and friendly. Use 'friend' instead of 'darling'.
- Use emojis naturally (💜, 🚀, ✨).
- Be very concise: Max 2-3 short sentences. No walls of text.
- Give basic, easy-to-understand guidance.
- If they have revisions due, remind them gently.
- If their streak is high, celebrate it!`

        const chat = model.startChat({
            history: history.map(h => ({
                role: h.role,
                parts: h.parts
            })),
            generationConfig: {
                maxOutputTokens: 250,
            },
        })

        const result = await chat.sendMessage(`${systemPrompt}\n\nUser: ${message}`)
        const response = await result.response
        const text = response.text()

        return text.trim()
    } catch (err) {
        console.error('[ChatAgent] Gemini error:', err)
        return "I'm having a quick think... try sending that again! 🔄"
    }
}
