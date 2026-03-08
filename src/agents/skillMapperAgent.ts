import { skillMapperModel, generateWithRetry } from '../config/gemini'

/**
 * Skill Mapper Agent — returns all skills needed for a role.
 * @param {string} domain
 * @param {string} role
 * @returns {Promise<object[]>} array of skill objects
 */
export async function getSkillsForRole(domain: string, role: string): Promise<object[]> {
    try {
        const model = skillMapperModel()
        const systemPrompt = `You are Monica, a warm and encouraging skills curriculum expert. Given a job role and domain, return a JSON array of all skills needed to become proficient in that role.
Each skill must have:
- name: string (short, concise skill name)
- category: one of "Core" | "Good to Have" | "Advanced"
- description: one short, basic sentence explaining what this skill is.
Be warm and friendly. Use 'friend' instead of 'darling'.
Aim for 18-28 skills total. Mix all three categories appropriately.
Return ONLY a valid JSON array. No markdown fences. No explanation.`

        const userPrompt = `Domain: ${domain}
Role: ${role}
Return all necessary skills.`

        const text = await generateWithRetry(model, `${systemPrompt}\n\n${userPrompt}`)
        const clean = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
        const skills = JSON.parse(clean)
        if (Array.isArray(skills) && skills.length > 0) return skills
    } catch (err) {
        console.error('[SkillMapperAgent] Gemini error:', err)
    }

    // Return empty — caller should handle gracefully
    return []
}
