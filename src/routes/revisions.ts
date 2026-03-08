import { Router, Request, Response } from 'express'
import { z } from 'zod'
import { addDays, isBefore, isAfter, startOfDay, format } from 'date-fns'
import { requireAuth } from '../middleware/auth'
import { supabaseAdmin } from '../services/supabase'

const router = Router()

// ─── SM-2 Spaced Repetition ───────────────────────────────────────────────────
const MIN_EASE = 1.3
const INITIAL_INTERVAL = 1
const INITIAL_EASE = 2.5

function calculateNextReview(
    quality: number,     // 0–5 (0=blackout, 5=perfect)
    repetitions: number,
    interval: number,
    easeFactor: number
) {
    let newReps = repetitions
    let newInterval = interval
    let newEase = easeFactor

    if (quality >= 3) {
        // Correct response
        if (repetitions === 0) newInterval = INITIAL_INTERVAL
        else if (repetitions === 1) newInterval = 6
        else newInterval = Math.round(interval * easeFactor)
        newReps = repetitions + 1
    } else {
        // Incorrect — reset
        newReps = 0
        newInterval = INITIAL_INTERVAL
    }

    // Update ease factor
    newEase = Math.max(
        MIN_EASE,
        easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
    )

    const nextDue = addDays(new Date(), newInterval)

    return {
        repetitions: newReps,
        interval: newInterval,
        easeFactor: newEase,
        due_date: nextDue.toISOString(),
    }
}

// ─── GET /api/revisions ───────────────────────────────────────────────────────
// Returns all revision items due today or overdue
router.get('/', requireAuth, async (req: Request, res: Response) => {
    try {
        const today = startOfDay(new Date()).toISOString()

        const { data, error } = await supabaseAdmin
            .from('revisions')
            .select('*')
            .eq('user_id', req.user!.id)
            .lte('due_date', today)
            .order('due_date', { ascending: true })

        if (error) {
            res.status(400).json({ error: error.message })
            return
        }
        res.json(data ?? [])
    } catch {
        res.status(500).json({ error: 'Internal server error' })
    }
})

// ─── GET /api/revisions/upcoming ─────────────────────────────────────────────
// Returns revision items due in the next 7 days
router.get('/upcoming', requireAuth, async (req: Request, res: Response) => {
    try {
        const today = startOfDay(new Date())
        const nextWeek = addDays(today, 7)

        const { data, error } = await supabaseAdmin
            .from('revisions')
            .select('*')
            .eq('user_id', req.user!.id)
            .gte('due_date', today.toISOString())
            .lte('due_date', nextWeek.toISOString())
            .order('due_date', { ascending: true })

        if (error) {
            res.status(400).json({ error: error.message })
            return
        }
        res.json(data ?? [])
    } catch {
        res.status(500).json({ error: 'Internal server error' })
    }
})

// ─── POST /api/revisions/:conceptId/review ───────────────────────────────────
// Record the result of a revision review and update SM-2 schedule
const ReviewSchema = z.object({
    quality: z.number().int().min(0).max(5),
    conceptTitle: z.string().optional(),
})

router.post('/:conceptId/review', requireAuth, async (req: Request, res: Response) => {
    const { conceptId } = req.params
    const parsed = ReviewSchema.safeParse(req.body)

    if (!parsed.success) {
        res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() })
        return
    }

    try {
        // Fetch current revision state
        const { data: existing } = await supabaseAdmin
            .from('revisions')
            .select('repetitions, interval, ease_factor')
            .eq('user_id', req.user!.id)
            .eq('concept_id', conceptId)
            .single()

        const current = existing ?? {
            repetitions: 0,
            interval: INITIAL_INTERVAL,
            ease_factor: INITIAL_EASE,
        }

        const next = calculateNextReview(
            parsed.data.quality,
            current.repetitions,
            current.interval,
            current.ease_factor
        )

        // Upsert the revision row
        const { data, error } = await supabaseAdmin
            .from('revisions')
            .upsert(
                {
                    user_id: req.user!.id,
                    concept_id: conceptId,
                    concept_title: parsed.data.conceptTitle ?? conceptId,
                    repetitions: next.repetitions,
                    interval: next.interval,
                    ease_factor: next.easeFactor,
                    due_date: next.due_date,
                    last_reviewed: new Date().toISOString(),
                },
                { onConflict: 'user_id,concept_id' }
            )
            .select()
            .single()

        if (error) {
            res.status(400).json({ error: error.message })
            return
        }
        res.json({ ...data, due_date: next.due_date })
    } catch {
        res.status(500).json({ error: 'Internal server error' })
    }
})

export default router
