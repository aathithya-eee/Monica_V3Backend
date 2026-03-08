import { scrapeRemoteOK } from '../scrapers/remoteOKScraper'
import { scrapeStackOverflow } from '../scrapers/stackOverflowScraper'
import { jobRoleModel, generateWithRetry } from '../config/gemini'

// ─── Fallback data if Gemini/scraping fails ───────────────────────────────────
const fallbacks: Record<string, object[]> = {
    Software: [
        { title: 'Full Stack Developer', icon: '💻', description: 'Build web apps end-to-end', currentDemand: 'High', futureDemand: 'Booming', reason: 'AI-assisted dev keeps demand soaring' },
        { title: 'AI/ML Engineer', icon: '🤖', description: 'Build and train AI models', currentDemand: 'High', futureDemand: 'Booming', reason: 'AI adoption is accelerating across every industry' },
        { title: 'DevOps Engineer', icon: '⚙️', description: 'Automate and run cloud infra', currentDemand: 'High', futureDemand: 'Stable', reason: 'Cloud workloads continue to grow' },
        { title: 'Cybersecurity Analyst', icon: '🔒', description: 'Protect systems from threats', currentDemand: 'Growing', futureDemand: 'Booming', reason: 'Cyber threats are escalating globally' },
        { title: 'Mobile App Developer', icon: '📱', description: 'Build iOS and Android apps', currentDemand: 'Growing', futureDemand: 'Stable', reason: 'Mobile usage stays strong globally' },
        { title: 'Data Engineer', icon: '📊', description: 'Build data pipelines and warehouses', currentDemand: 'High', futureDemand: 'Booming', reason: 'Data-driven decisions dominate every sector' },
    ],
    Hardware: [
        { title: 'Embedded Systems Engineer', icon: '🔧', description: 'Program microcontrollers and firmware', currentDemand: 'High', futureDemand: 'Booming', reason: 'IoT and smart devices need embedded expertise' },
        { title: 'VLSI Design Engineer', icon: '🖥️', description: 'Design integrated circuits at chip level', currentDemand: 'Growing', futureDemand: 'Booming', reason: 'Chip demand is at record highs globally' },
        { title: 'Robotics Engineer', icon: '🤖', description: 'Build and program robots', currentDemand: 'Growing', futureDemand: 'Booming', reason: 'Automation in manufacturing is accelerating' },
        { title: 'IoT Solutions Architect', icon: '📡', description: 'Connect devices to cloud systems', currentDemand: 'High', futureDemand: 'Booming', reason: 'Billions of IoT devices need architects' },
        { title: 'PCB Design Engineer', icon: '⚡', description: 'Design printed circuit boards', currentDemand: 'Stable', futureDemand: 'Stable', reason: 'Essential for all hardware products' },
        { title: 'Power Electronics Engineer', icon: '🔋', description: 'Design power systems and converters', currentDemand: 'Growing', futureDemand: 'Booming', reason: 'EV and renewable energy surge drives demand' },
    ],
    'Arts & Science': [
        { title: 'UX/UI Designer', icon: '🎨', description: 'Design beautiful user experiences', currentDemand: 'High', futureDemand: 'Stable', reason: 'Every product needs great design' },
        { title: 'Data Scientist', icon: '🔬', description: 'Extract insights from complex data', currentDemand: 'High', futureDemand: 'Booming', reason: 'AI/data roles exploding across all sectors' },
        { title: 'Content Strategist', icon: '✍️', description: 'Plan and create engaging content', currentDemand: 'Growing', futureDemand: 'Stable', reason: 'Content is critical for digital brands' },
        { title: 'Neuroscience Researcher', icon: '🧠', description: 'Study brain and behavior', currentDemand: 'Stable', futureDemand: 'Booming', reason: 'BCI and neurotech are emerging fields' },
        { title: 'Environmental Scientist', icon: '🌱', description: 'Research and protect ecosystems', currentDemand: 'Growing', futureDemand: 'Booming', reason: 'Climate tech and ESG drive massive hiring' },
        { title: 'Biomedical Engineer', icon: '💊', description: 'Develop medical devices and systems', currentDemand: 'Growing', futureDemand: 'Booming', reason: 'Healthcare tech investment at all-time high' },
    ],
}

/**
 * Job Role Agent — combines live scraping with Gemini analysis.
 * @param {string} domain
 * @returns {Promise<object[]>} array of 8 job role objects
 */
export async function getJobRoles(domain: string): Promise<object[]> {
    // ── Step 1: Scrape in parallel ────────────────────────────────────────────
    const [remoteOKData, soData] = await Promise.all([
        scrapeRemoteOK(domain),
        scrapeStackOverflow(domain),
    ])

    let scrapedContext = 'Not available'
    if (remoteOKData.length > 0 || soData) {
        const parts: string[] = []
        if (remoteOKData.length > 0) {
            const roleList = remoteOKData.map((r) => `${r.title} (${r.count} listings)`).join(', ')
            parts.push(`RemoteOK live job frequency: ${roleList}`)
        }
        if (soData) parts.push(`StackOverflow survey excerpts: ${soData}`)
        scrapedContext = parts.join('\n')
    }

    // ── Step 2: Call Gemini ───────────────────────────────────────────────────
    try {
        const model = jobRoleModel()
        const systemPrompt = `You are a career market analyst AI. You will be given a domain and optionally some live scraped job market data.
Return a JSON array of exactly 8 job roles.
Each role must have:
- title: string
- description: string (max 10 words, present-tense action phrase)
- icon: single relevant emoji
- currentDemand: one of "High" | "Growing" | "Stable"
- futureDemand: one of "Booming" | "Stable" | "Declining"
- reason: one sentence explaining the future demand rating
Use the scraped data if available, otherwise use your own knowledge of 2024-2025 job market trends.
Return ONLY a valid JSON array. No markdown fences. No explanation. No trailing commas.`

        const userPrompt = `Domain: ${domain}
Live market data: ${scrapedContext}
Return 8 roles.`

        const text = await generateWithRetry(model, `${systemPrompt}\n\n${userPrompt}`)

        // Strip markdown fences if Gemini wraps them anyway
        const clean = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
        const roles = JSON.parse(clean)
        if (Array.isArray(roles) && roles.length > 0) return roles
    } catch (err) {
        console.error('[JobRoleAgent] Gemini error:', err)
    }

    // ── Step 3: Fallback ──────────────────────────────────────────────────────
    return (fallbacks as any)[domain] || fallbacks['Software']
}
