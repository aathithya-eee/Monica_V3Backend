// ─── Types ────────────────────────────────────────────────────────────────────
export interface SkillGapResult {
    currentSkills: string[]
    targetSkills: string[]
    gapSkills: string[]
    score: number          // 0–100, how close the user is to the target
    strengthAreas: string[]
    weakAreas: string[]
}

export interface RoadmapPhase {
    id: string
    title: string
    description: string
    weekStart: number
    weekEnd: number
    concepts: RoadmapConcept[]
}

export interface RoadmapConcept {
    id: string
    title: string
    description: string
    status: 'locked' | 'unlocked'
    xpReward: number
    estimatedHours: number
    tags: string[]
}

export interface GeneratedRoadmap {
    goal: string
    totalWeeks: number
    phases: RoadmapPhase[]
}

// ─── Skill Gap Analysis ───────────────────────────────────────────────────────
/**
 * Computes the skill gap between current and target skills.
 * In production, replace the gap logic with an AI model call (Gemini/OpenAI).
 */
export function analyzeSkillGap(
    currentSkills: string[],
    targetSkills: string[]
): SkillGapResult {
    const currentSet = new Set(currentSkills.map((s) => s.toLowerCase().trim()))
    const targetSet = new Set(targetSkills.map((s) => s.toLowerCase().trim()))

    const gapSkills = targetSkills.filter(
        (s) => !currentSet.has(s.toLowerCase().trim())
    )

    const strengthAreas = currentSkills.filter((s) =>
        targetSet.has(s.toLowerCase().trim())
    )

    const weakAreas = gapSkills.slice(0, Math.ceil(gapSkills.length / 2))

    // Score: % of target skills already known
    const score =
        targetSkills.length === 0
            ? 100
            : Math.round(
                ((targetSkills.length - gapSkills.length) / targetSkills.length) * 100
            )

    return {
        currentSkills,
        targetSkills,
        gapSkills,
        score,
        strengthAreas,
        weakAreas,
    }
}

// ─── Roadmap Generation ───────────────────────────────────────────────────────
/**
 * Generates a structured learning roadmap from a goal and gap skills.
 * Currently returns a structured stub. Replace with AI (Gemini/OpenAI) call
 * to generate truly dynamic, personalized roadmaps.
 */
export function generateRoadmap(
    goal: string,
    gapSkills: string[]
): GeneratedRoadmap {
    const chunkSize = 3 // skills per phase
    const phases: RoadmapPhase[] = []

    // Split gap skills into phases of chunkSize each
    for (let i = 0; i < gapSkills.length; i += chunkSize) {
        const phaseSkills = gapSkills.slice(i, i + chunkSize)
        const phaseIndex = Math.floor(i / chunkSize)
        const weekStart = phaseIndex * 2 + 1
        const weekEnd = weekStart + 1

        phases.push({
            id: `phase-${phaseIndex + 1}`,
            title: `Phase ${phaseIndex + 1}: ${phaseSkills[0]}`,
            description: `Master ${phaseSkills.join(', ')} to progress toward your goal.`,
            weekStart,
            weekEnd,
            concepts: phaseSkills.map((skill, conceptIdx) => ({
                id: `concept-${phaseIndex}-${conceptIdx}`,
                title: skill,
                description: `Deep dive into ${skill} with hands-on practice and review.`,
                status: phaseIndex === 0 && conceptIdx === 0 ? 'unlocked' : 'locked',
                xpReward: 50,
                estimatedHours: 3,
                tags: [skill.toLowerCase().replace(/\s+/g, '-')],
            })),
        })
    }

    return {
        goal,
        totalWeeks: phases.length * 2,
        phases,
    }
}
