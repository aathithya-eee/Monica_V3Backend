import axios from 'axios'
import * as cheerio from 'cheerio'

/**
 * Attempts to scrape Stack Overflow annual developer survey for tech trend data.
 * Returns a short plain-text summary usable as context for Gemini.
 * Fails silently — returns empty string on any error.
 * @param {string} domain
 * @returns {Promise<string>}
 */
export async function scrapeStackOverflow(domain: string): Promise<string> {
    try {
        const response = await axios.get('https://survey.stackoverflow.co/2024/', {
            timeout: 8000,
            headers: { 'User-Agent': 'MonicaAI-OSINT/1.0 (educational tool)' },
        })

        const $ = cheerio.load(response.data)

        // Collect visible text from stat sections
        const textChunks: string[] = []
        $('h2, h3, p, li').each((_: number, el: cheerio.Element) => {
            const text = $(el).text().trim()
            if (text.length > 20 && text.length < 300) {
                textChunks.push(text)
            }
        })

        // Only keep lines relevant to the domain
        const domainHints: Record<string, string[]> = {
            Software: ['developer', 'javascript', 'python', 'cloud', 'ai', 'ml', 'framework', 'salary'],
            Hardware: ['embedded', 'hardware', 'iot', 'electrical'],
            'Arts & Science': ['design', 'ux', 'content', 'research'],
        }
        const hints = domainHints[domain] || []
        const relevant = textChunks
            .filter((t) => hints.some((h) => t.toLowerCase().includes(h)))
            .slice(0, 20)

        return relevant.join(' | ').slice(0, 1500) || ''
    } catch {
        return ''
    }
}
