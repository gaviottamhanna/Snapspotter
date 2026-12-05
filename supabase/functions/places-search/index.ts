// Lebanon photo map (PLAN.md Part H): studios, photographers and heritage sites from Google Places.
//
// Deploy:  supabase functions deploy places-search
// Key:     supabase secrets set GOOGLE_PLACES_KEY=...   (Google Cloud → Places API (New); see SETUP_KEYS.md 2d)
// The key stays on the server: the app never sees it. Answers are kept 12 hours per running
// instance, and the app keeps them a day, so Google is called rarely.
import { FIELD_MASK, QUERIES, SEARCH_URL, mergePlaces, parseSearch, searchBody, type MapPlace } from './places.ts';

const KEY = Deno.env.get('GOOGLE_PLACES_KEY') ?? '';
const MAX_PAGES = 3; // 20 results a page → up to 60 per search
const KEEP_MS = 12 * 60 * 60 * 1000;
let memo: { at: number; places: MapPlace[] } | null = null;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function search(text: string, category: MapPlace['category']): Promise<MapPlace[]> {
  const out: MapPlace[] = [];
  let token: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await fetch(SEARCH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': FIELD_MASK },
      body: JSON.stringify(searchBody(text, token)),
    });
    if (!res.ok) throw new Error(`Google Places ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const { places, next } = parseSearch(await res.json(), category);
    out.push(...places);
    if (!next) break;
    token = next;
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (!KEY) return Response.json({ error: 'NO_KEY' }, { status: 503, headers: cors });
  try {
    if (!memo || Date.now() - memo.at > KEEP_MS) {
      const lists = await Promise.all(QUERIES.map((q) => search(q.text, q.category)));
      memo = { at: Date.now(), places: mergePlaces(lists) };
    }
    return Response.json({ places: memo.places, fetchedAt: memo.at }, { headers: cors });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502, headers: cors });
  }
});
