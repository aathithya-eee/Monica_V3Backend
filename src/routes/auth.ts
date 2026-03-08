import { Router, Request, Response } from 'express'
import { supabaseAdmin } from '../services/supabase'
import { requireAuth } from '../middleware/auth'

const router = Router()

// ─── GET /api/auth/me ─────────────────────────────────────────────────────────
// Returns the currently authenticated user
router.get('/me', requireAuth, async (req: Request, res: Response) => {
    try {
        const { data, error } = await supabaseAdmin.auth.admin.getUserById(req.user!.id)
        if (error || !data.user) {
            res.status(404).json({ error: 'User not found' })
            return
        }
        res.json({
            id: data.user.id,
            email: data.user.email,
            name: data.user.user_metadata?.full_name ?? null,
            avatarUrl: data.user.user_metadata?.avatar_url ?? null,
            createdAt: data.user.created_at,
        })
    } catch {
        res.status(500).json({ error: 'Internal server error' })
    }
})

// ─── POST /api/auth/logout ────────────────────────────────────────────────────
// Signs out the user (server-side session cleanup)
router.post('/logout', requireAuth, async (req: Request, res: Response) => {
    try {
        await supabaseAdmin.auth.admin.signOut(req.user!.id)
        res.json({ message: 'Logged out successfully' })
    } catch {
        res.status(500).json({ error: 'Logout failed' })
    }
})

// ─── GET /api/auth/callback ───────────────────────────────────────────────────
// Supabase OAuth callback handler (used if handling server-side OAuth flow)
router.get('/callback', async (req: Request, res: Response) => {
    const { code } = req.query
    if (!code || typeof code !== 'string') {
        res.status(400).json({ error: 'Missing auth code' })
        return
    }
    // Exchange code for session — Supabase handles this client-side via the JS SDK
    // This endpoint exists for server-side OAuth flows if needed
    res.redirect(`${process.env.CLIENT_URL}/dashboard`)
})

export default router
