import { Request, Response, NextFunction } from 'express'
import { verifyToken } from '../services/supabase'

// Extend Express Request to carry the authenticated user
declare global {
    namespace Express {
        interface Request {
            user?: {
                id: string
                email?: string
            }
        }
    }
}

/**
 * requireAuth middleware
 * Extracts Bearer token from Authorization header,
 * verifies it with Supabase, and attaches the user to req.user.
 * Returns 401 if token is missing or invalid.
 */
export async function requireAuth(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Missing or invalid Authorization header' })
        return
    }

    const token = authHeader.split(' ')[1]
    const user = await verifyToken(token)

    if (!user) {
        res.status(401).json({ error: 'Invalid or expired token' })
        return
    }

    req.user = { id: user.id, email: user.email }
    next()
}
