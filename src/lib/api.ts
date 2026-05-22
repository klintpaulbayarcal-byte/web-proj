// Shared API utility — resolves backend URL for dev and production

const rawBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/$/, '') ?? ''

export function apiUrl(path: string): string {
    if (import.meta.env.DEV) return `/api${path}`
    if (rawBase && !rawBase.includes('localhost') && !rawBase.includes('127.0.0.1')) return `${rawBase}${path}`
    return `https://web-proj.42web.io/bay${path}`
}

export function currency(v: number) {
    return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(v)
}

export const BACKEND = rawBase && !rawBase.includes('localhost') ? rawBase : 'https://web-proj.42web.io/bay'
