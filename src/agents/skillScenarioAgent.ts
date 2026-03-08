import { conceptModel, generateWithRetry } from '../config/gemini'

export async function skillScenarioAgent(skillName: string, domain: string, role: string) {
    try {
        const model = conceptModel()
        const prompt = `You are a skill assessor. Generate a realistic scenario and question to test someone's understanding of a skill.
The scenario must be practical and role-specific.
Return ONLY valid JSON:
{
  "scenario": "string (2-3 sentences, real world situation)",
  "question": "string (one clear question testing understanding)"
}
No markdown. No explanation.

Skill: ${skillName}
Domain: ${domain}
Role: ${role}
Generate a scenario and question to test this skill.`

        const geminiResponse = await generateWithRetry(model, prompt)
        const cleanJson = geminiResponse.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
        return JSON.parse(cleanJson)
    } catch (err) {
        console.error('[skillScenarioAgent] Error:', err)
        return {
            scenario: `You are working as a ${role} on a real project involving ${skillName}.`,
            question: `Explain how you would use ${skillName} in this context and why it matters for the success of the project.`
        }
    }
}
