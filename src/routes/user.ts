import { Router, Request, Response } from 'express'
import { z } from 'zod'
import { supabaseAdmin } from '../services/supabase'
import { requireAuth } from '../middleware/auth'

const router = Router()

// ─── GET /api/user/profile ────────────────────────────────────────────────────
// Returns the full profiles row for the authenticated user.
// The row is auto-created on signup by the DB trigger.
router.get('/profile', requireAuth, async (req: Request, res: Response) => {
    try {
        const { data, error } = await supabaseAdmin
            .from('profiles')
            .select('*')
            .eq('id', req.user!.id)
            .single()

        if (error) {
            res.status(404).json({ error: 'Profile not found' })
            return
        }
        res.json(data)
    } catch {
        res.status(500).json({ error: 'Internal server error' })
    }
})

// ─── PATCH /api/user/profile ──────────────────────────────────────────────────
// Updatable fields — all optional.
// xp and streak are incremented via dedicated endpoints below.
const UpdateProfileSchema = z.object({
    full_name: z.string().min(1).max(100).optional(),
    avatar_url: z.string().url().optional(),
    goal: z.string().max(500).optional(),
    why: z.string().max(1000).optional(),
    learning_style: z.enum(['visual', 'reading', 'hands-on', 'mixed']).optional(),
})

router.patch('/profile', requireAuth, async (req: Request, res: Response) => {
    const parsed = UpdateProfileSchema.safeParse(req.body)
    if (!parsed.success) {
        res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() })
        return
    }

    try {
        const { data, error } = await supabaseAdmin
            .from('profiles')
            .update({ ...parsed.data, updated_at: new Date().toISOString() })
            .eq('id', req.user!.id)
            .select()
            .single()

        if (error) {
            res.status(400).json({ error: error.message })
            return
        }
        res.json(data)
    } catch {
        res.status(500).json({ error: 'Internal server error' })
    }
})

// ─── POST /api/user/xp ───────────────────────────────────────────────────────
// Increments xp on the profiles table.
const XPSchema = z.object({ points: z.number().int().positive() })

router.post('/xp', requireAuth, async (req: Request, res: Response) => {
    const parsed = XPSchema.safeParse(req.body)
    if (!parsed.success) {
        res.status(400).json({ error: 'Invalid request' })
        return
    }

    try {
        // Read current XP first, then increment
        const { data: current, error: readErr } = await supabaseAdmin
            .from('profiles')
            .select('xp')
            .eq('id', req.user!.id)
            .single()

        if (readErr) throw readErr

        const { data, error } = await supabaseAdmin
            .from('profiles')
            .update({
                xp: (current.xp ?? 0) + parsed.data.points,
                updated_at: new Date().toISOString(),
            })
            .eq('id', req.user!.id)
            .select('xp')
            .single()

        if (error) throw error
        res.json({ xp: data.xp })
    } catch {
        res.status(500).json({ error: 'Failed to update XP' })
    }
})

// ─── POST /api/user/streak ────────────────────────────────────────────────────
// Increments or resets streak on the profiles table.
const StreakSchema = z.object({ action: z.enum(['increment', 'reset']) })

router.post('/streak', requireAuth, async (req: Request, res: Response) => {
    const parsed = StreakSchema.safeParse(req.body)
    if (!parsed.success) {
        res.status(400).json({ error: 'Invalid request' })
        return
    }

    try {
        const { data: current, error: readErr } = await supabaseAdmin
            .from('profiles')
            .select('streak')
            .eq('id', req.user!.id)
            .single()

        if (readErr) throw readErr

        const newStreak =
            parsed.data.action === 'increment'
                ? (current.streak ?? 0) + 1
                : 0

        const { data, error } = await supabaseAdmin
            .from('profiles')
            .update({ streak: newStreak, updated_at: new Date().toISOString() })
            .eq('id', req.user!.id)
            .select('streak')
            .single()

        if (error) throw error
        res.json({ streak: data.streak })
    } catch {
        res.status(500).json({ error: 'Failed to update streak' })
    }
})

export default router
