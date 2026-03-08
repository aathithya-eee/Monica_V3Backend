import { roadmapModel, generateWithRetry } from '../config/gemini'

interface RoadmapPayload {
  domain: string
  role: string
  allSkills: string[]
  knownSkills: string[]
  previousRoadmap: string
  daysPerWeek: string
  hoursPerDay: string
  timeline: string
  learningStyle: string
}

export async function generateRoadmap(payload: RoadmapPayload): Promise<object> {
  const {
    domain, role, allSkills, knownSkills,
    previousRoadmap, daysPerWeek, hoursPerDay, timeline, learningStyle,
  } = payload

  // Include gap skills with a reasonable cap to avoid payload issues
  const gapSkills = allSkills.filter((s: string) => !knownSkills.includes(s)).slice(0, 30)

  // Shortened experience tag
  const expTag = previousRoadmap.includes('completed')
    ? 'experienced'
    : previousRoadmap.includes('midway')
      ? 'incomplete'
      : 'beginner'

  const prompt = `You are Monica, a warm and encouraging technical coach. Build a friendly, basic learning roadmap as JSON.
  
  CONTEXT:
  Domain: ${domain} | Role: ${role}
  Skills to Master: ${gapSkills.join(', ')}
  Schedule: ${daysPerWeek} days/week, ${hoursPerDay}/day
  Timeline: ${timeline} | Style: ${learningStyle} | Level: ${expTag}
  
  OUTPUT: Return only raw JSON in this shape:
  {"totalWeeks":N,"phases":[{"phaseNumber":N,"title":"Phase I: ...","description":"","weeks":[{"weekNumber":N,"title":"","focus":"","concepts":[{"id":"unique-id","title":"","estimatedHours":N,"importance":"Core|Supporting|Advanced"}]}]}]}
  
  RULES:
  1. Be warm and friendly. Use 'friend' instead of 'darling'.
  2. Exactly 3 Phases: Foundation, Building, Mastery.
  3. Keep descriptions and titles short and sweet.
  4. Explanations should be basic and clear.
  5. Map these skills into the concepts: ${gapSkills.join(', ')}
  6. Return ONLY valid JSON structure.`

  try {
    const model = roadmapModel()
    const text = await generateWithRetry(model, prompt)
    const clean = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
    const roadmap = JSON.parse(clean)
    if (roadmap && Array.isArray(roadmap.phases)) return roadmap
  } catch (err) {
    console.error('[RoadmapAgent] Gemini error:', err)
  }

  // Improved Fallback with more concepts
  return {
    totalWeeks: 8,
    phases: [{
      phaseNumber: 1,
      title: 'Foundation',
      description: 'Core fundamentals to get you started.',
      weeks: [
        {
          weekNumber: 1,
          title: 'Foundational Roadmap',
          focus: 'Core Principles',
          concepts: gapSkills.slice(0, 4).map((s: string, i: number) => ({
            id: `foundation-${i + 1}`,
            title: s,
            estimatedHours: 2,
            importance: 'Core',
          })),
        },
        {
          weekNumber: 2,
          title: 'Deepening Data',
          focus: 'Applied Logic',
          concepts: gapSkills.slice(4, 8).map((s: string, i: number) => ({
            id: `foundation-b-${i + 1}`,
            title: s,
            estimatedHours: 3,
            importance: 'Core',
          })),
        }
      ],
    }],
  }
}
