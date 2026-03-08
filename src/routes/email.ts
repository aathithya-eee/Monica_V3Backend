import { Router, Request, Response } from 'express'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth'
import {
    sendWelcomeEmail,
    sendRevisionReminder,
    sendStreakAlert,
} from '../services/email'
import { supabaseAdmin } from '../services/supabase'

const router = Router()

// ─── POST /api/email/welcome ──────────────────────────────────────────────────
router.post('/welcome', requireAuth, async (req: Request, res: Response) => {
    try {
        const { data: user } = await supabaseAdmin.auth.admin.getUserById(req.user!.id)
        if (!user?.user) {
            res.status(404).json({ error: 'User not found' })
            return
        }

        const name = user.user.user_metadata?.full_name ?? 'there'
        const email = user.user.email!

        await sendWelcomeEmail(email, name)
        res.json({ message: 'Welcome email sent' })
    } catch {
        res.status(500).json({ error: 'Failed to send welcome email' })
    }
})

// ─── POST /api/email/revision-reminder ───────────────────────────────────────
const RevisionReminderSchema = z.object({
    concepts: z.array(
        z.object({
            title: z.string(),
            dueDate: z.string(),
        })
    ).min(1),
})

router.post('/revision-reminder', requireAuth, async (req: Request, res: Response) => {
    const parsed = RevisionReminderSchema.safeParse(req.body)
    if (!parsed.success) {
        res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() })
        return
    }

    try {
        const { data: user } = await supabaseAdmin.auth.admin.getUserById(req.user!.id)
        if (!user?.user) {
            res.status(404).json({ error: 'User not found' })
            return
        }

        const name = user.user.user_metadata?.full_name ?? 'there'
        const email = user.user.email!

        await sendRevisionReminder(email, name, parsed.data.concepts)
        res.json({ message: 'Revision reminder sent' })
    } catch {
        res.status(500).json({ error: 'Failed to send revision reminder' })
    }
})

// ─── POST /api/email/streak-alert ────────────────────────────────────────────
const StreakAlertSchema = z.object({
    streak: z.number().int().min(1),
})

router.post('/streak-alert', requireAuth, async (req: Request, res: Response) => {
    const parsed = StreakAlertSchema.safeParse(req.body)
    if (!parsed.success) {
        res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() })
        return
    }

    try {
        const { data: user } = await supabaseAdmin.auth.admin.getUserById(req.user!.id)
        if (!user?.user) {
            res.status(404).json({ error: 'User not found' })
            return
        }

        const name = user.user.user_metadata?.full_name ?? 'there'
        const email = user.user.email!

        await sendStreakAlert(email, name, parsed.data.streak)
        res.json({ message: 'Streak alert sent' })
    } catch {
        res.status(500).json({ error: 'Failed to send streak alert' })
    }
})

export default router
