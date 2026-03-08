import 'dotenv/config'
import express, { Request, Response, NextFunction } from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'

import authRoutes from './routes/auth'
import userRoutes from './routes/user'
import aiRoutes from './routes/ai'
import revisionsRoutes from './routes/revisions'
import emailRoutes from './routes/email'
import agentsRoutes from './routes/agents'

// ─── App Setup ────────────────────────────────────────────────────────────────
const app = express()
const PORT = 4000
const CLIENT_URL = process.env.CLIENT_URL ?? 'http://localhost:3000'

// ─── Security & Logging Middleware ────────────────────────────────────────────
app.use(helmet())
app.use(
    cors({
        origin: CLIENT_URL,
        credentials: true,
        methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
    })
)
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'))
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true }))

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/health', (_req: Request, res: Response) => {
    res.json({
        status: 'ok',
        service: 'monica-server',
        timestamp: new Date().toISOString(),
        version: process.env.npm_package_version ?? '1.0.0',
    })
})

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes)
app.use('/api/user', userRoutes)
app.use('/api/ai', aiRoutes)
app.use('/api/revisions', revisionsRoutes)
app.use('/api/email', emailRoutes)
app.use('/api/agents', agentsRoutes)

// ─── 404 Not Found ────────────────────────────────────────────────────────────
app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' })
})

// ─── Global Error Handler ─────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Monica Server Error]', err.message)
    res.status(500).json({
        error:
            process.env.NODE_ENV === 'production'
                ? 'Internal server error'
                : err.message,
    })
})

// ─── Start ────────────────────────────────────────────────────────────────────
const server = app.listen(PORT, () => {
    console.log(`\n🟣 Monica Server running on http://localhost:${PORT}`)
    console.log(`📡 Accepting requests from: ${CLIENT_URL}`)
    console.log(`🏥 Health check: http://localhost:${PORT}/health\n`)
})

// ✅ Graceful shutdown — properly releases port 4000 on exit
process.on('SIGTERM', () => {
    console.log('SIGTERM received — shutting down gracefully')
    server.close(() => process.exit(0))
})

process.on('SIGINT', () => {
    console.log('SIGINT received — shutting down gracefully')
    server.close(() => process.exit(0))
})

export default app
