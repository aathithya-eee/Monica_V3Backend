import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)
const FROM = 'Monica <noreply@yourdomain.com>'

// ─── Welcome Email ────────────────────────────────────────────────────────────
export async function sendWelcomeEmail(to: string, name: string) {
    return resend.emails.send({
        from: FROM,
        to,
        subject: '👋 Welcome to Monica — Your AI Learning Coach',
        html: `
      <div style="font-family:sans-serif;max-width:600px;margin:auto;background:#1A1A2E;color:#F5F3FF;padding:40px;border-radius:16px">
        <h1 style="color:#A78BFA;font-size:28px;margin-bottom:8px">Welcome, ${name}! 🎉</h1>
        <p style="color:#9CA3AF;font-size:16px;line-height:1.6">
          Monica is here to help you close your skill gaps and reach your goals faster.
          Your personalized roadmap is ready — let's get started!
        </p>
        <a href="${process.env.CLIENT_URL}/onboarding/welcome"
           style="display:inline-block;margin-top:24px;padding:14px 28px;background:#7C3AED;color:#fff;border-radius:12px;text-decoration:none;font-weight:600">
          Start Your Journey →
        </a>
      </div>
    `,
    })
}

// ─── Revision Reminder ────────────────────────────────────────────────────────
export async function sendRevisionReminder(
    to: string,
    name: string,
    concepts: { title: string; dueDate: string }[]
) {
    const conceptList = concepts
        .map((c) => `<li style="margin-bottom:8px"><strong>${c.title}</strong> — due ${c.dueDate}</li>`)
        .join('')

    return resend.emails.send({
        from: FROM,
        to,
        subject: '🔔 You have revisions due today!',
        html: `
      <div style="font-family:sans-serif;max-width:600px;margin:auto;background:#1A1A2E;color:#F5F3FF;padding:40px;border-radius:16px">
        <h1 style="color:#A78BFA;font-size:24px">Hey ${name}, time to revise! 🧠</h1>
        <p style="color:#9CA3AF">These concepts are due for review today:</p>
        <ul style="color:#F5F3FF;padding-left:20px;line-height:1.8">
          ${conceptList}
        </ul>
        <a href="${process.env.CLIENT_URL}/revisions"
           style="display:inline-block;margin-top:24px;padding:14px 28px;background:#7C3AED;color:#fff;border-radius:12px;text-decoration:none;font-weight:600">
          Start Revisions →
        </a>
      </div>
    `,
    })
}

// ─── Streak Alert ─────────────────────────────────────────────────────────────
export async function sendStreakAlert(to: string, name: string, streak: number) {
    return resend.emails.send({
        from: FROM,
        to,
        subject: `⚠️ Don't lose your ${streak}-day streak, ${name}!`,
        html: `
      <div style="font-family:sans-serif;max-width:600px;margin:auto;background:#1A1A2E;color:#F5F3FF;padding:40px;border-radius:16px">
        <h1 style="color:#FBBF24;font-size:24px">Your streak is at risk! 🔥</h1>
        <p style="color:#9CA3AF;font-size:16px;line-height:1.6">
          You have a <strong style="color:#FBBF24">${streak}-day streak</strong> — don't break it now!
          Complete at least one revision today to keep it alive.
        </p>
        <a href="${process.env.CLIENT_URL}/dashboard"
           style="display:inline-block;margin-top:24px;padding:14px 28px;background:#7C3AED;color:#fff;border-radius:12px;text-decoration:none;font-weight:600">
          Keep My Streak →
        </a>
      </div>
    `,
    })
}
