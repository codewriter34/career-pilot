import { plainText, titleMatches, type RawJob } from './discovery-policy';

const headers = { 'User-Agent': 'CareerPilot/0.1', Accept: 'application/json' };

type Board = {
  kind: 'greenhouse' | 'lever' | 'ashby';
  token: string;
  company: string;
};

// Public company career boards (Greenhouse, Lever, Ashby). These are the same
// feeds the company careers pages use. Google, Indeed, and LinkedIn are not used.
const COMPANY_BOARDS: Board[] = [
  { kind: 'greenhouse', token: 'stripe', company: 'Stripe' },
  { kind: 'greenhouse', token: 'cloudflare', company: 'Cloudflare' },
  { kind: 'greenhouse', token: 'datadog', company: 'Datadog' },
  { kind: 'greenhouse', token: 'gitlab', company: 'GitLab' },
  { kind: 'greenhouse', token: 'airbnb', company: 'Airbnb' },
  { kind: 'greenhouse', token: 'discord', company: 'Discord' },
  { kind: 'greenhouse', token: 'figma', company: 'Figma' },
  { kind: 'greenhouse', token: 'coinbase', company: 'Coinbase' },
  { kind: 'greenhouse', token: 'robinhood', company: 'Robinhood' },
  { kind: 'greenhouse', token: 'duolingo', company: 'Duolingo' },
  { kind: 'greenhouse', token: 'airtable', company: 'Airtable' },
  { kind: 'greenhouse', token: 'twilio', company: 'Twilio' },
  { kind: 'greenhouse', token: 'dropbox', company: 'Dropbox' },
  { kind: 'greenhouse', token: 'mongodb', company: 'MongoDB' },
  { kind: 'greenhouse', token: 'elastic', company: 'Elastic' },
  { kind: 'lever', token: 'spotify', company: 'Spotify' },
  { kind: 'lever', token: 'palantir', company: 'Palantir' },
  { kind: 'ashby', token: 'linear', company: 'Linear' },
  { kind: 'ashby', token: 'vercel', company: 'Vercel' },
  { kind: 'ashby', token: 'ramp', company: 'Ramp' },
  { kind: 'ashby', token: 'openai', company: 'OpenAI' },
  { kind: 'ashby', token: 'resend', company: 'Resend' },
  { kind: 'ashby', token: 'supabase', company: 'Supabase' },
];

async function readJson<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

function workplaceFrom(location: string, remoteHint = false): RawJob['workplace'] {
  if (/hybrid/i.test(location)) return 'hybrid';
  if (remoteHint || /\bremote\b/i.test(location) || /\banywhere\b/i.test(location)) {
    return 'remote';
  }
  return 'onsite';
}

async function mapPool<T, R>(items: T[], size: number, work: (item: T) => Promise<R[]>) {
  const out: R[] = [];
  for (let index = 0; index < items.length; index += size) {
    const batch = items.slice(index, index + size);
    const parts = await Promise.all(batch.map((item) => work(item)));
    for (const part of parts) out.push(...part);
  }
  return out;
}

async function searchGreenhouse(board: Board, terms: string[]): Promise<RawJob[]> {
  const payload = await readJson<{
    jobs?: Array<{
      id: number;
      title: string;
      absolute_url: string;
      updated_at?: string;
      location?: { name?: string };
      content?: string;
    }>;
  }>(`https://boards-api.greenhouse.io/v1/boards/${board.token}/jobs?content=true`);
  return (payload?.jobs ?? [])
    .filter((job) => titleMatches(job.title, [], terms))
    .slice(0, 20)
    .map((job) => {
      const location = job.location?.name?.trim() || 'Remote';
      return {
        sourceKey: 'companycareers',
        sourceName: 'Company careers',
        externalId: `greenhouse:${board.token}:${job.id}`,
        company: board.company,
        title: job.title,
        location,
        workplace: workplaceFrom(location),
        url: job.absolute_url,
        description: plainText(job.content ?? '').slice(0, 8000),
        discoveredAt: job.updated_at || new Date().toISOString(),
      };
    });
}

async function searchLever(board: Board, terms: string[]): Promise<RawJob[]> {
  const payload = await readJson<
    Array<{
      id: string;
      text: string;
      hostedUrl: string;
      createdAt?: number;
      descriptionPlain?: string;
      description?: string;
      categories?: { location?: string; commitment?: string };
    }>
  >(`https://api.lever.co/v0/postings/${board.token}?mode=json`);
  return (payload ?? [])
    .filter((job) => titleMatches(job.text, [], terms))
    .slice(0, 20)
    .map((job) => {
      const location = job.categories?.location?.trim() || 'Remote';
      const created = job.createdAt ? new Date(job.createdAt).toISOString() : new Date().toISOString();
      return {
        sourceKey: 'companycareers',
        sourceName: 'Company careers',
        externalId: `lever:${board.token}:${job.id}`,
        company: board.company,
        title: job.text,
        location,
        workplace: workplaceFrom(location),
        url: job.hostedUrl,
        description: plainText(job.descriptionPlain || job.description || '').slice(0, 8000),
        discoveredAt: created,
      };
    });
}

async function searchAshby(board: Board, terms: string[]): Promise<RawJob[]> {
  const payload = await readJson<{
    jobs?: Array<{
      id: string;
      title: string;
      jobUrl: string;
      location?: string;
      isRemote?: boolean;
      publishedAt?: string;
      descriptionPlain?: string;
      descriptionHtml?: string;
    }>;
  }>(`https://api.ashbyhq.com/posting-api/job-board/${board.token}`);
  return (payload?.jobs ?? [])
    .filter((job) => titleMatches(job.title, [], terms))
    .slice(0, 20)
    .map((job) => {
      const location = job.location?.trim() || (job.isRemote ? 'Remote' : 'Remote');
      return {
        sourceKey: 'companycareers',
        sourceName: 'Company careers',
        externalId: `ashby:${board.token}:${job.id}`,
        company: board.company,
        title: job.title,
        location,
        workplace: workplaceFrom(location, Boolean(job.isRemote)),
        url: job.jobUrl,
        description: plainText(job.descriptionPlain || job.descriptionHtml || '').slice(0, 8000),
        discoveredAt: job.publishedAt || new Date().toISOString(),
      };
    });
}

export async function searchCompanyCareers(terms: string[]): Promise<RawJob[]> {
  const jobs = await mapPool(COMPANY_BOARDS, 5, async (board) => {
    if (board.kind === 'greenhouse') return searchGreenhouse(board, terms);
    if (board.kind === 'lever') return searchLever(board, terms);
    return searchAshby(board, terms);
  });
  return jobs.slice(0, 80);
}
