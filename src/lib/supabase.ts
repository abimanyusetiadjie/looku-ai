import { createClient } from '@supabase/supabase-js';

const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
export const supabaseUrl = rawUrl.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Mock Data for offline fallback
const MOCK_LEADERBOARD = [
  {
    id: '1',
    user_name: 'Aisha Kirana',
    location: 'Jakarta',
    outfit_photo: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=400&q=80',
    color_palette: ['#EAE2B7', '#D62828', '#003049'],
    votes: 1240,
    rank: 1,
    avatar: 'https://i.pravatar.cc/150?u=aisha'
  },
  {
    id: '2',
    user_name: 'Bima Santoso',
    location: 'Bandung',
    outfit_photo: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=400&q=80',
    color_palette: ['#4A4E69', '#9A8C98', '#F2E9E4'],
    votes: 1050,
    rank: 2,
    avatar: 'https://i.pravatar.cc/150?u=bima'
  },
  {
    id: '3',
    user_name: 'Citra Dewi',
    location: 'Surabaya',
    outfit_photo: 'https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=400&q=80',
    color_palette: ['#2A9D8F', '#E9C46A', '#F4A261'],
    votes: 890,
    rank: 3,
    avatar: 'https://i.pravatar.cc/150?u=citra'
  },
  {
    id: '4',
    user_name: 'Reza Pratama',
    location: 'Jogja',
    outfit_photo: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=400&q=80',
    color_palette: ['#8D99AE', '#2B2D42', '#EDF2F4'],
    votes: 750,
    rank: 4,
    avatar: 'https://i.pravatar.cc/150?u=reza'
  },
  {
    id: '5',
    user_name: 'Sari Ayu',
    location: 'Medan',
    outfit_photo: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?w=400&q=80',
    color_palette: ['#9D8189', '#F4ACB7', '#FFE5D9'],
    votes: 620,
    rank: 5,
    avatar: 'https://i.pravatar.cc/150?u=sari'
  },
];

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured 
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export async function getCommunityChallenges() {
  if (!isSupabaseConfigured) {
    return MOCK_LEADERBOARD;
  }
  
  const { data, error } = await supabase!
    .from('challenge_entries')
    .select('*')
    .order('votes', { ascending: false })
    .limit(5);

  if (error) {
    console.error('Error fetching challenges:', error);
    return MOCK_LEADERBOARD;
  }

  return data;
}

export async function upvoteChallengeEntry(id: string) {
  if (!isSupabaseConfigured) {
    console.log(`Mock upvote for id ${id}`);
    return true;
  }

  const { error } = await supabase!.rpc('increment_vote', { row_id: id });
  if (error) {
    console.error('Error upvoting:', error);
    return false;
  }
  return true;
}

export async function unvoteChallengeEntry(id: string) {
  if (!isSupabaseConfigured) {
    console.log(`Mock unvote for id ${id}`);
    return true;
  }

  // Attempt decrement via RPC if exists or fallback update
  const { error } = await supabase!.rpc('decrement_vote', { row_id: id });
  if (error) {
    console.warn('Fallback unvote:', error);
  }
  return true;
}

export async function submitCommunityEntry(entry: any) {
  if (!isSupabaseConfigured) {
    console.log('Mock submit entry:', entry);
    return { success: true, data: entry };
  }

  const { data, error } = await supabase!
    .from('challenge_entries')
    .insert([entry]);

  if (error) {
    console.error('Error submitting entry:', error);
    return { success: false, error };
  }

  return { success: true, data };
}

export async function updateChallengeEntry(id: string, updates: { user_name?: string; location?: string; outfit_photo?: string; color_palette?: string[] }) {
  if (!isSupabaseConfigured) {
    console.log(`Mock update entry ${id}:`, updates);
    return { success: true };
  }

  const { data, error } = await supabase!
    .from('challenge_entries')
    .update(updates)
    .eq('id', id);

  if (error) {
    console.error('Error updating entry:', error);
    return { success: false, error };
  }
  return { success: true, data };
}

export async function deleteChallengeEntry(id: string) {
  if (!isSupabaseConfigured) {
    console.log(`Mock delete entry ${id}`);
    return { success: true };
  }

  const { error } = await supabase!
    .from('challenge_entries')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting entry:', error);
    return { success: false, error };
  }
  return { success: true };
}

import type { FashionCatalogItem } from './presets';

// ==========================================
// FASHION CATALOG & SEARCH
// ==========================================

export async function searchFashionCatalog(filters: { category?: string; skinTone?: string; query?: string; gender?: string; brandTier?: string }) {
  if (isSupabaseConfigured) {
    let query = supabase!.from('fashion_catalog').select('*');
    if (filters.category && filters.category !== 'Semua') query = query.eq('category', filters.category);
    if (filters.brandTier && filters.brandTier !== 'Semua') query = query.eq('brand_tier', filters.brandTier);
    if (filters.gender && filters.gender !== 'Semua') query = query.eq('gender', filters.gender);
    if (filters.query) query = query.ilike('name', `%${filters.query}%`);

    const { data, error } = await query;
    if (!error && data && data.length > 0) return data as FashionCatalogItem[];
  }

  // Lazy fallback to local catalog so auth-only routes (/profile, /admin) don't bundle full catalog
  const { FASHION_CATALOG_300 } = await import('./presets');
  return FASHION_CATALOG_300.filter(item => {
    if (filters.category && filters.category !== 'Semua' && item.category !== filters.category) return false;
    if (filters.brandTier && filters.brandTier !== 'Semua' && item.brandTier !== filters.brandTier) return false;
    if (filters.gender && filters.gender !== 'Semua' && item.gender !== filters.gender && item.gender !== 'unisex') return false;
    if (filters.skinTone && filters.skinTone !== 'Semua' && !item.suitableSkinTones.includes(filters.skinTone as any)) return false;
    if (filters.query) {
      const q = filters.query.toLowerCase();
      const match = item.name.toLowerCase().includes(q) ||
                    item.brandName.toLowerCase().includes(q) ||
                    item.material.toLowerCase().includes(q) ||
                    item.colorName.toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });
}

// ==========================================
// USER & CLOUD WARDROBE
// ==========================================

export async function signInWithGoogle() {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase!.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
      },
    });
    if (error) console.error('Error signing in:', error);
    return data;
  }
}

export async function getCurrentUser() {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    return user || null;
  } catch {
    return null;
  }
}

export async function syncLocalWardrobeToCloud(outfits: any[]) {
  if (!isSupabaseConfigured || !supabase) return false;
  const user = await getCurrentUser();
  if (!user) return false;

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  for (const outfit of outfits) {
    const record: Record<string, any> = {
      user_id: user.id,
      photo_url: outfit.heroImage || outfit.image || '',
      description: outfit.title || 'Outfit Look.u',
      color_palette: outfit.colorPalette || [],
      notes: outfit.notes || '',
      category: outfit.overallVibe || outfit.category || 'Lookbook',
      items: outfit.items || []
    };
    if (outfit.id && uuidRegex.test(String(outfit.id))) {
      record.id = outfit.id;
    }
    const { error } = await supabase.from('outfits').upsert(record);
    if (error) {
      console.warn('Wardrobe upsert warning:', error.message);
    }
  }
  return true;
}

export async function fetchCloudWardrobe() {
  if (!isSupabaseConfigured) return [];
  const user = await getCurrentUser();
  if (!user) return [];
  
  const { data } = await supabase!.from('outfits').select('*').eq('user_id', user.id);
  return data || [];
}

export async function deleteCloudWardrobeItem(id: string) {
  if (!isSupabaseConfigured) return true;
  const user = await getCurrentUser();
  if (!user) return false;

  const { error } = await supabase!.from('outfits').delete().eq('id', id).eq('user_id', user.id);
  return !error;
}

export async function updateCloudWardrobeItem(id: string, updates: { description?: string; notes?: string; category?: string }) {
  if (!isSupabaseConfigured) return true;
  const user = await getCurrentUser();
  if (!user) return false;

  const { error } = await supabase!.from('outfits').update(updates).eq('id', id).eq('user_id', user.id);
  return !error;
}

// ==========================================
// NEWSLETTER & WAITLIST SUBSCRIPTIONS
// ==========================================

export async function subscribeNewsletter(email: string) {
  if (!isSupabaseConfigured) {
    console.log('Mock subscribe newsletter:', email);
    return { success: true };
  }

  const { data, error } = await supabase!
    .from('newsletter_subscribers')
    .upsert([{ email: email.trim().toLowerCase(), is_active: true, subscribed_at: new Date().toISOString() }], { onConflict: 'email' });

  if (error) {
    console.error('Error subscribing newsletter to DB:', error);
    return { success: false, error: error.message };
  }
  return { success: true, data };
}

export async function unsubscribeNewsletter(email: string) {
  if (!isSupabaseConfigured) return { success: true };

  const { error } = await supabase!
    .from('newsletter_subscribers')
    .update({ is_active: false })
    .eq('email', email.trim().toLowerCase());

  return { success: !error };
}

export async function saveWaitlistToDatabase(entry: { email: string; whatsapp?: string; name?: string; favoriteStyle?: string }) {
  if (!isSupabaseConfigured) {
    console.log('Mock save waitlist:', entry);
    return { success: true };
  }

  const { data, error } = await supabase!
    .from('waitlist_subscribers')
    .insert([{
      email: entry.email.trim().toLowerCase(),
      whatsapp: entry.whatsapp?.trim() || null,
      name: entry.name?.trim() || null,
      favorite_style: entry.favoriteStyle || null,
      created_at: new Date().toISOString()
    }]);

  if (error) {
    console.error('Error saving waitlist to DB:', error);
    return { success: false, error: error.message };
  }
  return { success: true, data };
}

export async function syncLocalCalendarToCloud(calendarData: any) {
  if (!isSupabaseConfigured) return false;
  const user = await getCurrentUser();
  if (!user) return false;

  const { error } = await supabase!.from('weekly_calendar_plans').upsert({
    user_id: user.id,
    plan_data: calendarData,
    updated_at: new Date().toISOString()
  }, { onConflict: 'user_id' });

  return !error;
}

export async function getRealWaitlistCount(): Promise<number | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { count, error } = await supabase
      .from('waitlist_subscribers')
      .select('*', { count: 'exact', head: true });
    if (error || typeof count !== 'number') return null;
    return count;
  } catch {
    return null;
  }
}

export async function recordAffiliateClickToDb(record: {
  platform: string;
  query: string;
  itemName: string;
  source: string;
  timestamp?: string;
}) {
  if (!isSupabaseConfigured || !supabase) return { success: false, persisted: false };
  const { error } = await supabase.from('affiliate_clicks').insert([
    {
      platform: record.platform,
      query: record.query,
      item_name: record.itemName,
      source: record.source,
      created_at: record.timestamp || new Date().toISOString(),
    },
  ]);
  if (error) {
    return { success: false, persisted: false, error: error.message };
  }
  return { success: true, persisted: true };
}

export async function saveKuesionerResponse(payload: {
  respondentName?: string;
  respondentRole?: string;
  ageGroup?: string;
  evaluationPhase?: "before_redesign" | "after_redesign";
  susAnswers: Record<number, number>;
  susScore: number;
  validationAnswers: Record<number, number>;
  validationAvg: number;
  tasksCompleted?: string[];
  taskCompletionSec?: number | null;
  feedback?: string;
}) {
  if (!isSupabaseConfigured || !supabase) {
    return { success: false, persisted: false, errorCode: "NO_SUPABASE" };
  }

  const fullRow = {
    respondent_name: payload.respondentName || "Anonim",
    respondent_role: payload.respondentRole || "Pembeli / Konsumen Online",
    age_group: payload.ageGroup || "18-24",
    evaluation_phase: payload.evaluationPhase || "after_redesign",
    sus_answers: payload.susAnswers,
    sus_score: payload.susScore,
    validation_answers: payload.validationAnswers,
    validation_avg: payload.validationAvg,
    tasks_completed: payload.tasksCompleted || [],
    task_completion_sec: payload.taskCompletionSec ?? null,
    feedback: payload.feedback || null,
    created_at: new Date().toISOString(),
  };

  let { data, error } = await supabase
    .from("kuesioner_responses")
    .insert([fullRow])
    .select("id, created_at")
    .single();

  // Backward-compatible fallback if Supabase table only has legacy minimal columns
  if (error && error.message && /column/i.test(error.message)) {
    const retry = await supabase
      .from("kuesioner_responses")
      .insert([
        {
          sus_answers: payload.susAnswers,
          sus_score: payload.susScore,
          validation_answers: payload.validationAnswers,
          validation_avg: payload.validationAvg,
          feedback: payload.feedback || null,
          created_at: fullRow.created_at,
        },
      ])
      .select("id, created_at")
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) {
    return {
      success: false,
      persisted: false,
      error: error.message,
      errorCode: error.code || "INSERT_ERROR",
    };
  }
  return {
    success: true,
    persisted: true,
    id: data?.id as string | undefined,
    createdAt: data?.created_at as string | undefined,
  };
}

export async function fetchKuesionerResponses(limit = 500) {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, tableReady: false, rows: [], errorCode: "NO_SUPABASE" };
  }

  const { data, error } = await supabase
    .from("kuesioner_responses")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    const missing = error.code === "PGRST205" || /could not find the table/i.test(error.message || "");
    return {
      ok: false,
      tableReady: !missing,
      rows: [],
      error: error.message,
      errorCode: error.code || "SELECT_ERROR",
    };
  }

  return { ok: true, tableReady: true, rows: data || [] };
}
