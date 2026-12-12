import { SAMPLE_POSTS } from './sampleHistory';
import { useStore } from './store';
import { supabase } from './supabase';
import type { PostComment, PublicPost } from './types';

const cloud = () => (useStore.getState().mode === 'cloud' && supabase ? supabase : null);
const friendly = (e: { message: string }) => new Error(e.message.replace(/^.*?ERROR:\s*/, ''));

// Demo mode keeps shared posts, reactions and comments in memory for this session.
const demo = { posts: [...SAMPLE_POSTS], liked: new Set<string>(), comments: new Map<string, PostComment[]>() };

async function withStats(posts: PublicPost[]): Promise<PublicPost[]> {
  const sb = cloud();
  if (!sb || !posts.length) return posts;
  const { data } = await sb.rpc('post_stats', { ids: posts.map((p) => p.id) });
  const m = new Map(((data ?? []) as { post_id: string; reactions: number; comments: number; mine: boolean }[]).map((s) => [s.post_id, s]));
  return posts.map((p) => ({ ...p, reactions: m.get(p.id)?.reactions ?? 0, comments: m.get(p.id)?.comments ?? 0, mine: m.get(p.id)?.mine ?? false }));
}

export async function listPosts(view: 'public' | 'mine', opts: { historyEntryId?: string } = {}): Promise<PublicPost[]> {
  const sb = cloud();
  const uid = useStore.getState().userId;
  if (!sb) {
    return demo.posts
      .filter((p) => (view === 'mine' ? p.author_id === 'demo' : p.status === 'public'))
      .filter((p) => !opts.historyEntryId || p.history_entry_id === opts.historyEntryId)
      .map((p) => ({ ...p, mine: demo.liked.has(p.id), reactions: (p.reactions ?? 0) + (demo.liked.has(p.id) ? 1 : 0), comments: (p.comments ?? 0) + (demo.comments.get(p.id)?.length ?? 0) }));
  }
  let q = sb.from('public_posts').select('*');
  q = view === 'mine' ? q.eq('author_id', uid!).neq('status', 'removed') : q.eq('status', 'public');
  if (opts.historyEntryId) q = q.eq('history_entry_id', opts.historyEntryId);
  const { data, error } = await q.order('created_at', { ascending: false }).limit(50);
  if (error) throw friendly(error);
  return withStats(data as PublicPost[]);
}

export async function getPost(id: string): Promise<PublicPost | null> {
  const sb = cloud();
  if (!sb) return (await listPosts('public')).concat(await listPosts('mine')).find((p) => p.id === id) ?? null;
  const { data } = await sb.from('public_posts').select('*').eq('id', id).maybeSingle();
  return data ? (await withStats([data as PublicPost]))[0] : null;
}

export async function listComments(postId: string): Promise<PostComment[]> {
  const sb = cloud();
  if (!sb) return demo.comments.get(postId) ?? [];
  const { data } = await sb.from('post_comments').select('*').eq('post_id', postId).order('created_at');
  return (data ?? []) as PostComment[];
}

export async function addComment(postId: string, body: string, authorName: string | null) {
  const sb = cloud();
  if (!sb) {
    const list = demo.comments.get(postId) ?? [];
    demo.comments.set(postId, [...list, { id: String(Date.now()), post_id: postId, user_id: 'demo', author_name: authorName, body, created_at: new Date().toISOString() }]);
    return;
  }
  const { error } = await sb.from('post_comments').insert({ post_id: postId, body, author_name: authorName });
  if (error) throw friendly(error);
}

export async function toggleReaction(post: PublicPost) {
  const sb = cloud();
  if (!sb) { if (demo.liked.has(post.id)) demo.liked.delete(post.id); else demo.liked.add(post.id); return; }
  const uid = useStore.getState().userId!;
  const { error } = post.mine
    ? await sb.from('post_reactions').delete().eq('post_id', post.id).eq('user_id', uid)
    : await sb.from('post_reactions').insert({ post_id: post.id });
  if (error) throw friendly(error);
}

export interface ShareDraft { title: string; body: string; event_date: string | null; place: string | null; kind: PublicPost['kind']; author_name: string | null; allow_comments: boolean; history_entry_id: string | null; source_record_id: string | null }

export async function sharePost(d: ShareDraft): Promise<string> {
  const sb = cloud();
  if (!sb) {
    const id = `demo-${Date.now()}`;
    demo.posts.unshift({ ...d, id, author_id: 'demo', status: 'public', created_at: new Date().toISOString(), reactions: 0, comments: 0 });
    return id;
  }
  const { data, error } = await sb.from('public_posts').insert({ ...d, tree_id: useStore.getState().treeId }).select('id').single();
  if (error) throw friendly(error);
  return (data as { id: string }).id;
}

export async function setPostStatus(id: string, status: 'public' | 'hidden') {
  const sb = cloud();
  if (!sb) { const p = demo.posts.find((x) => x.id === id); if (p) p.status = status; return; }
  const { error } = await sb.from('public_posts').update({ status }).eq('id', id);
  if (error) throw friendly(error);
}

export async function report(target_type: 'post' | 'comment' | 'entry', target_id: string, reason: string) {
  const sb = cloud();
  if (!sb) return;
  const { error } = await sb.from('reports').insert({ target_type, target_id, reason });
  if (error) throw friendly(error);
}
