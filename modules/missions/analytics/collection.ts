import 'server-only'

// Keep development and branch previews out of the production numbers.
export function collectionEnabled() {
  return !!process.env.SUPABASE_SERVICE_ROLE_KEY
    && process.env.NODE_ENV === 'production'
    && process.env.VERCEL_ENV !== 'preview'
    && process.env.MISSION_ANALYTICS_DISABLED !== '1'
}
