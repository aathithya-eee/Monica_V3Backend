import { Router, Request, Response } from 'express'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth'
import { analyzeSkillGap, generateRoadmap } from '../services/ai'
import { supabaseAdmin } from '../services/supabase'

const router = Router()

// ─── POST /api/ai/analyze-gap ─────────────────────────────────────────────────
const AnalyzeGapSchema = z.object({
    currentSkills: z.array(z.string().min(1)).min(1, 'At least one current skill required'),
    targetSkills: z.array(z.string().min(1)).min(1, 'At least one target skill required'),
})

router.post('/analyze-gap', requireAuth, async (req: Request, res: Response) => {
    const parsed = AnalyzeGapSchema.safeParse(req.body)
    if (!parsed.success) {
        res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() })
        return
    }

    try {
        const result = analyzeSkillGap(parsed.data.currentSkills, parsed.data.targetSkills)

        // Persist skill gap to Supabase
        await supabaseAdmin
            .from('skill_gaps')
            .upsert(
                {
                    user_id: req.user!.id,
                    current_skills: result.currentSkills,
                    target_skills: result.targetSkills,
                    gap_skills: result.gapSkills,
                    score: result.score,
                    updated_at: new Date().toISOString(),
                },
                { onConflict: 'user_id' }
            )

        res.json(result)
    } catch {
        res.status(500).json({ error: 'Failed to analyze skill gap' })
    }
})

// ─── POST /api/ai/generate-roadmap ───────────────────────────────────────────
const GenerateRoadmapSchema = z.object({
    goal: z.string().min(3, 'Goal must be at least 3 characters').max(500),
    gapSkills: z.array(z.string().min(1)).min(1, 'At least one gap skill required'),
})

router.post('/generate-roadmap', requireAuth, async (req: Request, res: Response) => {
    const parsed = GenerateRoadmapSchema.safeParse(req.body)
    if (!parsed.success) {
        res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() })
        return
    }

    try {
        const roadmap = generateRoadmap(parsed.data.goal, parsed.data.gapSkills)

        // Persist roadmap to Supabase
        await supabaseAdmin
            .from('roadmaps')
            .upsert(
                {
                    user_id: req.user!.id,
                    goal: roadmap.goal,
                    total_weeks: roadmap.totalWeeks,
                    phases: roadmap.phases,
                    current_week: 1,
                    current_phase: 0,
                    updated_at: new Date().toISOString(),
                },
                { onConflict: 'user_id' }
            )

        res.json(roadmap)
    } catch {
        res.status(500).json({ error: 'Failed to generate roadmap' })
    }
})

export default router
