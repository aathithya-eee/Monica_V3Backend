import axios from 'axios'

interface JobListing {
    position?: string
    tags?: string[]
    legal?: boolean
    [key: string]: unknown
}

// Domain → keywords to match against RemoteOK tags/positions
const domainKeywords: Record<string, string[]> = {
    Software: ['software', 'developer', 'engineer', 'frontend', 'backend', 'fullstack', 'data', 'ai', 'ml', 'devops', 'cloud', 'cybersecurity', 'mobile', 'react', 'python'],
    Hardware: ['hardware', 'embedded', 'electronics', 'firmware', 'robotics', 'iot', 'fpga', 'circuit', 'electrical', 'mechanical'],
    'Arts & Science': ['design', 'ux', 'ui', 'graphic', 'creative', 'biology', 'psychology', 'science', 'research', 'content', 'writing'],
}

/**
 * Scrapes RemoteOK public API for job listings and counts role frequency.
 */
export async function scrapeRemoteOK(domain: string): Promise<Array<{ title: string; count: number }>> {
    try {
        const keywords = domainKeywords[domain] ?? []
        const response = await axios.get<JobListing[]>('https://remoteok.com/api', {
            timeout: 8000,
            headers: { 'User-Agent': 'MonicaAI-OSINT/1.0 (educational tool)' },
        })

        const listings = response.data
        if (!Array.isArray(listings)) return []

        // Filter for domain-relevant positions
        const relevant = listings.filter((job: JobListing) => {
            if (!job || job.legal) return false
            const position = (job.position ?? '').toLowerCase()
            const tags = (job.tags ?? []).map((t: string) => t.toLowerCase())
            return keywords.some((kw) => position.includes(kw) || tags.includes(kw))
        })

        // Count frequency of each normalized job title
        const freqMap: Record<string, number> = {}
        for (const job of relevant) {
            const raw = (job.position ?? '').trim()
            if (!raw) continue
            const normalized = raw
                .replace(/^(senior|junior|lead|principal|staff|mid|entry[- ]level)\s+/i, '')
                .trim()
            freqMap[normalized] = (freqMap[normalized] ?? 0) + 1
        }

        // Return top 15 most frequent roles
        return Object.entries(freqMap)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 15)
            .map(([title, count]) => ({ title, count }))
    } catch {
        return []
    }
}
