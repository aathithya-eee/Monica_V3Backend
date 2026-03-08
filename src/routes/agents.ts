import { Router, Request, Response } from 'express'
import { z } from 'zod'
import { getJobRoles } from '../agents/jobRoleAgent'
import { getSkillsForRole } from '../agents/skillMapperAgent'
import { generateRoadmap } from '../agents/roadmapAgent'
import { chatWithMonica } from '../agents/chatAgent'
import { supabaseAdmin } from '../services/supabase'
import { requireAuth } from '../middleware/auth'
import { getConceptContent, evaluateUserResponse } from '../agents/conceptAgent'
import { generateSubtopics } from '../agents/subtopicAgent'
import { evaluateResponse } from '../agents/evaluationAgent'
import { generatePracticeProblem } from '../agents/practiceAgent'
import { generateRevisionContent } from '../agents/revisionAgent'
import { getResourcesForConcept } from '../agents/resourceAgent'
import { addDays } from 'date-fns'
import { skillScenarioAgent } from '../agents/skillScenarioAgent'

const router = Router()

// ─── POST /api/agents/job-roles ───────────────────────────────────────────────
const JobRolesSchema = z.object({ domain: z.string().min(1) })

router.post('/job-roles', async (req: Request, res: Response) => {
    const parsed = JobRolesSchema.safeParse(req.body)
    if (!parsed.success) {
        res.status(400).json({ error: 'domain is required' })
        return
    }
    try {
        const roles = await getJobRoles(parsed.data.domain)
        res.json({ roles })
    } catch (err) {
        console.error('[/api/agents/job-roles]', err)
        res.status(500).json({ error: 'Failed to fetch job roles' })
    }
})

// ─── POST /api/agents/skill-mapper ────────────────────────────────────────────
const SkillMapperSchema = z.object({
    domain: z.string().min(1),
    role: z.string().min(1),
})

router.post('/skill-mapper', async (req: Request, res: Response) => {
    const parsed = SkillMapperSchema.safeParse(req.body)
    if (!parsed.success) {
        res.status(400).json({ error: 'domain and role are required' })
        return
    }
    try {
        const skills = await getSkillsForRole(parsed.data.domain, parsed.data.role)
        res.json({ skills })
    } catch (err) {
        console.error('[/api/agents/skill-mapper]', err)
        res.status(500).json({ error: 'Failed to map skills' })
    }
})

// ─── POST /api/agents/roadmap ─────────────────────────────────────────────────
const RoadmapSchema = z.object({
    domain: z.string().min(1),
    role: z.string().min(1),
    allSkills: z.array(z.string()),
    knownSkills: z.array(z.string()),
    previousRoadmap: z.string(),
    daysPerWeek: z.string(),
    hoursPerDay: z.string(),
    timeline: z.string(),
    learningStyle: z.string(),
})

router.post('/roadmap', requireAuth, async (req: Request, res: Response) => {
    const parsed = RoadmapSchema.safeParse(req.body)
    if (!parsed.success) {
        res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() })
        return
    }

    try {
        const roadmapData = await generateRoadmap(parsed.data) as any

        // 1. Update Profile (goal, learning_style)
        const learningStyleMap: Record<string, string> = {
            'videos': 'visual',
            'reading': 'reading',
            'hands-on practice': 'hands-on',
            'mixed': 'mixed',
        }
        const mappedStyle = learningStyleMap[
            parsed.data.learningStyle.toLowerCase()
        ] ?? 'mixed'

        await supabaseAdmin
            .from('profiles')
            .upsert({
                id: req.user!.id,
                goal: parsed.data.role,
                learning_style: mappedStyle as any,
                updated_at: new Date().toISOString()
            }, { onConflict: 'id' })

        // 2. Save Skill Gap
        const gapSkills = parsed.data.allSkills.filter(s => !parsed.data.knownSkills.includes(s))
        const score = Math.round((parsed.data.knownSkills.length / Math.max(parsed.data.allSkills.length, 1)) * 100)

        await supabaseAdmin
            .from('skill_gaps')
            .upsert({
                user_id: req.user!.id,
                current_skills: parsed.data.knownSkills,
                target_skills: parsed.data.allSkills,
                gap_skills: gapSkills,
                score,
                updated_at: new Date().toISOString()
            }, { onConflict: 'user_id' })

        // 3. Save to Supabase roadmaps table
        const { data: roadmap, error: roadmapError } = await supabaseAdmin
            .from('roadmaps')
            .upsert(
                {
                    user_id: req.user!.id,
                    goal: parsed.data.role,
                    total_weeks: roadmapData.totalWeeks ?? 4,
                    phases: roadmapData.phases ?? [],
                    current_week: 1,
                    current_phase: 0,
                    updated_at: new Date().toISOString(),
                },
                { onConflict: 'user_id' }
            )
            .select()
            .single()

        if (roadmapError) console.error('[/api/agents/roadmap] Roadmap save error:', roadmapError)

        // 4. Initialize Concept Progress (Locked)
        const allConcepts = roadmapData.phases.flatMap((p: any) =>
            p.weeks.flatMap((w: any) =>
                w.concepts.map((c: any) => ({
                    user_id: req.user!.id,
                    concept_id: c.id,
                    concept_title: c.title,
                    status: w.weekNumber === 1 ? 'learning' : 'locked',
                    xp_earned: 0
                }))
            )
        )

        if (allConcepts.length > 0) {
            await supabaseAdmin
                .from('concept_progress')
                .upsert(allConcepts, { onConflict: 'user_id,concept_id' })
        }


        res.json({ roadmap: roadmap ?? roadmapData })
    } catch (err) {
        console.error('[/api/agents/roadmap]', err)
        res.status(500).json({ error: 'Failed to generate and save roadmap' })
    }
})

// ─── POST /api/agents/chat ────────────────────────────────────────────────────
router.post('/chat', async (req: Request, res: Response) => {
    const { message, context, history } = req.body
    if (!message || !context) {
        res.status(400).json({ error: 'message and context are required' })
        return
    }
    try {
        const reply = await chatWithMonica(message, context, history)
        res.json({ reply })
    } catch (err) {
        console.error('[/api/agents/chat]', err)
        res.status(500).json({ error: 'Failed to get chat response' })
    }
})

// ─── POST /api/agents/subtopics ──────────────────────────────────────────────
router.post('/subtopics', requireAuth, async (req: Request, res: Response) => {
    const { conceptId, conceptTitle, domain, role } = req.body
    if (!conceptId || !conceptTitle || !domain || !role) {
        res.status(400).json({ error: 'Missing parameters' })
        return
    }
    try {
        // 1. Check if subtopics already exist
        const { data: existing } = await supabaseAdmin
            .from('subtopics')
            .select('*')
            .eq('user_id', req.user!.id)
            .eq('concept_id', conceptId)

        if (existing && existing.length > 0) {
            res.json({ subtopics: existing })
            return
        }

        // 2. Generate new subtopics
        const subtopicList = await generateSubtopics(conceptTitle, domain, role)
        const subtopicRows = subtopicList.map((s: any, i: number) => ({
            concept_id: conceptId,
            user_id: req.user!.id,
            title: s.title,
            description: s.description,
            status: i === 0 ? 'learning' : 'locked',
            order_index: i
        }))

        const { data: saved, error } = await supabaseAdmin
            .from('subtopics')
            .insert(subtopicRows)
            .select()

        if (error) throw error

        // 3. Mark concept_progress as subtopics_generated
        await supabaseAdmin
            .from('concept_progress')
            .update({ subtopics_generated: true })
            .eq('user_id', req.user!.id)
            .eq('concept_id', conceptId)

        res.json({ subtopics: saved })
    } catch (err) {
        console.error('[/api/agents/subtopics]', err)
        res.status(500).json({ error: 'Failed to generate subtopics' })
    }
})

// ─── POST /api/agents/concept ────────────────────────────────────────────────
router.post('/concept', requireAuth, async (req: Request, res: Response) => {
    const { conceptId, subtopicId, title, domain, role, learningStyle } = req.body
    const targetId = subtopicId || conceptId
    if (!title || !domain || !role || !targetId) {
        res.status(400).json({ error: 'Missing required concept/subtopic parameters' })
        return
    }
    try {
        const content = await getConceptContent(
            req.user!.id,
            targetId,
            title,
            domain,
            role,
            learningStyle || 'Artisan'
        )
        res.json(content)
    } catch (err) {
        console.error('[/api/agents/concept]', err)
        res.status(500).json({ error: 'Failed to generate content' })
    }
})

// ─── POST /api/agents/evaluate-response ──────────────────────────────────────
router.post('/evaluate-response', requireAuth, async (req: Request, res: Response) => {
    const { type, context, answer, targetId } = req.body // type: 'practice' | 'quiz' | 'reflection'
    if (!type || !context || !answer || !targetId) {
        res.status(400).json({ error: 'Missing required evaluation parameters' })
        return
    }
    try {
        // 1. Fetch previous evaluations for progress tracking
        const { data: history } = await supabaseAdmin
            .from('evaluations')
            .select('*')
            .eq('user_id', req.user!.id)
            .eq('target_id', targetId)
            .eq('type', type)
            .order('created_at', { ascending: false })
            .limit(3)

        // 2. Evaluate
        const evaluation = await evaluateResponse(type, context, answer, history || [])

        // 3. Save evaluation
        await supabaseAdmin
            .from('evaluations')
            .insert({
                user_id: req.user!.id,
                target_id: targetId,
                type,
                user_answer: answer,
                score: evaluation.score,
                feedback: evaluation.feedback,
                improvement_areas: evaluation.improvement_areas,
                previous_evaluation_id: history?.[0]?.id || null
            })

        res.json(evaluation)
    } catch (err) {
        console.error('[/api/agents/evaluate-response]', err)
        res.status(500).json({ error: 'Failed to evaluate response' })
    }
})

// ─── POST /api/agents/generate-practice ──────────────────────────────────────
router.post('/generate-practice', requireAuth, async (req: Request, res: Response) => {
    const { difficulty, scope, type, domain } = req.body
    if (!difficulty || !scope || !type || !domain) {
        res.status(400).json({ error: 'Missing practice generation parameters' })
        return
    }
    try {
        const problem = await generatePracticeProblem({ difficulty, scope, type }, domain)
        res.json(problem)
    } catch (err) {
        console.error('[/api/agents/generate-practice]', err)
        res.status(500).json({ error: 'Failed to generate practice problem' })
    }
})

// ─── GET /api/agents/evaluation-history ──────────────────────────────────────
router.get('/evaluation-history', requireAuth, async (req: Request, res: Response) => {
    const { targetId, type } = req.query
    if (!targetId || !type) {
        res.status(400).json({ error: 'targetId and type are required' })
        return
    }
    try {
        const { data: history } = await supabaseAdmin
            .from('evaluations')
            .select('*')
            .eq('user_id', req.user!.id)
            .eq('target_id', targetId as string)
            .eq('type', type as string)
            .order('created_at', { ascending: false })

        res.json({ history })
    } catch (err) {
        console.error('[/api/agents/evaluation-history]', err)
        res.status(500).json({ error: 'Failed to fetch history' })
    }
})

// ─── POST /api/agents/concept-complete ───────────────────────────────────────
router.post('/concept-complete', requireAuth, async (req: Request, res: Response) => {
    const { conceptId, conceptTitle, quizScore } = req.body
    const userId = req.user!.id
    if (!conceptId || !conceptTitle) {
        res.status(400).json({ error: 'Missing conceptId or conceptTitle' })
        return
    }

    try {
        // 1. Update concept_progress
        await supabaseAdmin
            .from('concept_progress')
            .upsert({
                user_id: userId,
                concept_id: conceptId,
                status: 'completed',
                quiz_score: quizScore,
                completed_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            }, { onConflict: 'user_id,concept_id' })

        // 2. Schedule Initial Revision (today + 2 days)
        await supabaseAdmin
            .from('revisions')
            .upsert({
                user_id: userId,
                concept_id: conceptId,
                concept_title: conceptTitle,
                due_date: addDays(new Date(), 2).toISOString(),
                interval: 2,
                repetitions: 0,
                ease_factor: 2.5,
                created_at: new Date().toISOString()
            }, { onConflict: 'user_id,concept_id' })

        // 3. Award XP (+50)
        const { data: profile } = await supabaseAdmin
            .from('profiles')
            .select('xp')
            .eq('id', userId)
            .single()

        const newXp = (profile?.xp || 0) + 50
        await supabaseAdmin
            .from('profiles')
            .update({ xp: newXp })
            .eq('id', userId)

        res.json({ success: true, nextRevisionDate: addDays(new Date(), 2), xpEarned: 50 })
    } catch (err) {
        console.error('[/api/agents/concept-complete]', err)
        res.status(500).json({ error: 'Failed to record completion' })
    }
})

// ─── POST /api/agents/revision-complete ──────────────────────────────────────
router.post('/revision-complete', requireAuth, async (req: Request, res: Response) => {
    const { conceptId, conceptTitle, revisionNumber, answeredCorrectly } = req.body
    const userId = req.user!.id

    if (!conceptId || !conceptTitle || revisionNumber === undefined) {
        res.status(400).json({ error: 'Missing required parameters' })
        return
    }

    try {
        // 1. Fetch current revision
        const { data: revision } = await supabaseAdmin
            .from('revisions')
            .select('*')
            .eq('user_id', userId)
            .eq('concept_id', conceptId)
            .single()

        const interval = revision?.interval || 1
        const easeFactor = revision?.ease_factor || 2.5
        const repetitions = revision?.repetitions || 0

        // 2. Calculate new SM2 values
        let newEaseFactor = easeFactor
        let newInterval = 1

        if (answeredCorrectly) {
            newEaseFactor = Math.max(1.3, easeFactor + 0.1)
            newInterval = Math.round(interval * newEaseFactor)
        } else {
            newEaseFactor = Math.max(1.3, easeFactor - 0.2)
            newInterval = 1
        }

        const nextDueDate = addDays(new Date(), newInterval)
        const newRepetitions = repetitions + 1
        const masteryAchieved = revisionNumber === 5 && answeredCorrectly

        // 3. Update revisions table
        await supabaseAdmin
            .from('revisions')
            .update({
                due_date: nextDueDate.toISOString(),
                interval: newInterval,
                ease_factor: newEaseFactor,
                repetitions: newRepetitions,
                last_reviewed: new Date().toISOString()
            })
            .eq('user_id', userId)
            .eq('concept_id', conceptId)

        // 4. If masteryAchieved
        if (masteryAchieved) {
            await supabaseAdmin
                .from('concept_progress')
                .update({
                    status: 'completed',
                    completed_at: new Date().toISOString()
                })
                .eq('user_id', userId)
                .eq('concept_id', conceptId)
        }

        // 5. Award XP
        const xpToAdd = (masteryAchieved ? 100 : 0) + 20
        const { data: profile } = await supabaseAdmin
            .from('profiles')
            .select('xp')
            .eq('id', userId)
            .single()

        const currentXp = profile?.xp || 0
        await supabaseAdmin
            .from('profiles')
            .update({ xp: currentXp + xpToAdd })
            .eq('id', userId)

        res.json({
            success: true,
            masteryAchieved,
            nextDueDate,
            newInterval,
            xpEarned: xpToAdd
        })
    } catch (err) {
        console.error('[/api/agents/revision-complete]', err)
        res.status(500).json({ error: 'Failed to complete revision' })
    }
})

// ─── POST /api/agents/resources ──────────────────────────────────────────────
router.post('/resources', requireAuth, async (req: Request, res: Response) => {
    const { conceptTitle, domain, role, preferredLanguage } = req.body
    if (!conceptTitle || !domain || !role) {
        res.status(400).json({ error: 'Missing parameters' })
        return
    }
    try {
        const subtopics = await getResourcesForConcept(conceptTitle, domain, role, preferredLanguage)
        res.json({ subtopics })
    } catch (err) {
        console.error('[/api/agents/resources]', err)
        res.status(500).json({ error: 'Failed to fetch resources' })
    }
})

// ─── POST /api/agents/evaluate-resource ──────────────────────────────────────
router.post('/evaluate-resource', requireAuth, async (req: Request, res: Response) => {
    const { conceptTitle, resourceUrl, resourceTitle, subtopic, userAnswer } = req.body
    if (!conceptTitle || !resourceUrl || !resourceTitle || !userAnswer) {
        res.status(400).json({ error: 'Missing evaluation parameters' })
        return
    }
    try {
        // 1. Evaluate using existing function
        const evaluation = await evaluateUserResponse('reflection', resourceTitle, userAnswer)

        // 2. Fetch previous attempts for this resource
        const { data: previousAttempts } = await supabaseAdmin
            .from('resource_evaluations')
            .select('*')
            .eq('user_id', req.user!.id)
            .eq('resource_url', resourceUrl)
            .order('attempt_number', { ascending: false })

        const attemptNumber = (previousAttempts?.length || 0) + 1
        const previousScore = previousAttempts?.[0]?.score || null

        // 3. Insert new evaluation
        await supabaseAdmin
            .from('resource_evaluations')
            .insert({
                user_id: req.user!.id,
                concept_title: conceptTitle,
                resource_url: resourceUrl,
                resource_title: resourceTitle,
                subtopic,
                attempt_number: attemptNumber,
                user_answer: userAnswer,
                score: evaluation.score,
                strengths: evaluation.strengths,
                areas_to_improve: evaluation.areasToImprove,
                evaluated_at: new Date().toISOString()
            })

        res.json({
            score: evaluation.score,
            strengths: evaluation.strengths,
            areasToImprove: evaluation.areasToImprove,
            attemptNumber,
            previousScore,
            scoreIncreased: previousScore !== null ? evaluation.score > previousScore : null
        })
    } catch (err) {
        console.error('[/api/agents/evaluate-resource]', err)
        res.status(500).json({ error: 'Failed to evaluate resource' })
    }
})

// ─── GET /api/agents/resource-history/:conceptTitle ──────────────────────────
router.get('/resource-history/:conceptTitle', requireAuth, async (req: Request, res: Response) => {
    const { conceptTitle } = req.params
    try {
        const { data: evaluations } = await supabaseAdmin
            .from('resource_evaluations')
            .select('*')
            .eq('user_id', req.user!.id)
            .eq('concept_title', conceptTitle)
            .order('evaluated_at', { ascending: false })

        // Group by resource_url
        const history: Record<string, any[]> = {}
        evaluations?.forEach(ev => {
            if (!history[ev.resource_url]) {
                history[ev.resource_url] = []
            }
            history[ev.resource_url].push(ev)
        })

        res.json({ history })
    } catch (err) {
        console.error('[/api/agents/resource-history]', err)
        res.status(500).json({ error: 'Failed to fetch resource history' })
    }
})

// ─── POST /api/agents/revision ───────────────────────────────────────────────
router.post('/revision', requireAuth, async (req: Request, res: Response) => {
    const { conceptTitle, domain, revisionNumber } = req.body
    if (!conceptTitle || !domain) {
        res.status(400).json({ error: 'Missing parameters' })
        return
    }
    try {
        const content = await generateRevisionContent(conceptTitle, domain, revisionNumber || 1)
        res.json(content)
    } catch (err) {
        console.error('[/api/agents/revision]', err)
        res.status(500).json({ error: 'Failed to generate revision content' })
    }
})

// ─── POST /api/agents/skill-scenario ──────────────────────────────────────────
router.post('/skill-scenario', async (req: Request, res: Response) => {
    const { skillName, domain, role } = req.body
    if (!skillName || !domain || !role) {
        res.status(400).json({ error: 'Missing parameters' })
        return
    }
    try {
        const result = await skillScenarioAgent(skillName, domain, role)
        res.json(result)
    } catch (err) {
        console.error('[/api/agents/skill-scenario]', err)
        res.status(500).json({ error: 'Failed to generate skill scenario' })
    }
})

// ─── POST /api/agents/evaluate-skill ──────────────────────────────────────────
router.post('/evaluate-skill', async (req: Request, res: Response) => {
    const { skillName, scenario, question, userAnswer, domain, role } = req.body
    if (!skillName || !scenario || !question || !userAnswer || !domain || !role) {
        res.status(400).json({ error: 'Missing parameters' })
        return
    }
    try {
        const context = `Scenario: ${scenario}\nQuestion: ${question}`
        const evaluation = await evaluateUserResponse('reflection', skillName, userAnswer)

        const score = evaluation.score
        const verdict = score >= 50 ? 'mastered' : 'needs_work'

        res.json({
            score,
            strengths: evaluation.strengths,
            areasToImprove: evaluation.areasToImprove,
            verdict
        })
    } catch (err) {
        console.error('[/api/agents/evaluate-skill]', err)
        res.status(500).json({ error: 'Failed to evaluate skill answer' })
    }
})

export default router
