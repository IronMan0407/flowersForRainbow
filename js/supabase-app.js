const SUPABASE_URL = 'https://eqzvvdslirbnnbvgmiki.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVxenZ2ZHNsaXJibm5idmdtaWtpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgwNDM3ODksImV4cCI6MjA5MzYxOTc4OX0.BJuKOgTCoE3t35KV6iSSNCP4y8fII7eqTZ6bRS9ANoM';

export async function supabaseFetch(path, options = {}) {
    const finalOptions = {
        method: options.method || 'GET',
        headers: {
            'apikey': SUPABASE_KEY,
            'Authorization': `Bearer ${SUPABASE_KEY}`,
            'Content-Type': 'application/json',
            ...(options.headers || {})  // user headers merge
        },
        body: options.body || null
    };

    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, finalOptions);

    if (!res.ok) {
        const text = await res.text();
        console.error("Supabase Error:", text);
        throw new Error(`Supabase request failed: ${res.status}`);
    }

    const text = await res.text();
    return text ? JSON.parse(text) : null;
}

export const SUPABASE_BUCKET = "memories";
export const SUPABASE = { url: SUPABASE_URL, key: SUPABASE_KEY };
