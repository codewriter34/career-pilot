import { searchCompanyCareers } from './company-boards';
import { plainText, titleMatches, type RawJob } from './discovery-policy';

const headers = { 'User-Agent': 'CareerPilot/0.1', Accept: 'application/json' };

type JobicyJob = {
  id: number;
  url: string;
  jobTitle: string;
  companyName: string;
  jobGeo?: string;
  jobDescription?: string;
  pubDate?: string;
};

type RemoteOkJob = {
  id?: string | number;
  company?: string;
  position?: string;
  description?: string;
  location?: string;
  url?: string;
  date?: string;
  tags?: string[];
};

type ArbeitnowJob = {
  slug: string;
  company_name: string;
  title: string;
  description?: string;
  remote?: boolean;
  url: string;
  tags?: string[];
  location?: string;
  created_at?: number;
};

async function readJson<T>(url: string, extra: Record<string, string> = {}): Promise<T> {
  const response = await fetch(url, {
    headers: { ...headers, ...extra },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    throw new Error(`${response.status} from ${url}`);
  }
  return (await response.json()) as T;
}

function decodeXml(value: string) {
  return value
    .replace(/<!\[CDATA\[|\]\]>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function xmlTag(item: string, name: string) {
  const match = item.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  return match ? decodeXml(match[1]) : '';
}

function workplaceFrom(location: string, remote: boolean): RawJob['workplace'] {
  if (/hybrid/i.test(location)) return 'hybrid';
  return remote ? 'remote' : 'onsite';
}

export async function searchJobicy(terms: string[]): Promise<RawJob[]> {
  const tags = ['software-engineering', 'backend'];
  const collected = new Map<number, JobicyJob>();
  for (const tag of tags) {
    const payload = await readJson<{ jobs?: JobicyJob[] }>(
      `https://jobicy.com/api/v2/remote-jobs?count=50&tag=${tag}`,
    );
    for (const job of payload.jobs ?? []) collected.set(job.id, job);
  }
  return [...collected.values()]
    .filter((job) => titleMatches(job.jobTitle, [], terms))
    .slice(0, 40)
    .map((job) => ({
      sourceKey: 'jobicy',
      sourceName: 'Jobicy',
      externalId: String(job.id),
      company: job.companyName,
      title: job.jobTitle,
      location: job.jobGeo || 'Remote',
      workplace: 'remote' as const,
      url: job.url,
      description: plainText(job.jobDescription ?? '').slice(0, 8000),
      discoveredAt: job.pubDate || new Date().toISOString(),
    }));
}

export async function searchArbeitnow(terms: string[]): Promise<RawJob[]> {
  const payload = await readJson<{ data?: ArbeitnowJob[] }>(
    'https://www.arbeitnow.com/api/job-board-api',
  );
  return (payload.data ?? [])
    .filter((job) => titleMatches(job.title, job.tags ?? [], terms))
    .slice(0, 40)
    .map((job) => {
      const location = job.location || (job.remote ? 'Remote' : 'Unspecified');
      const created = job.created_at ? new Date(job.created_at * 1000) : new Date();
      return {
        sourceKey: 'arbeitnow',
        sourceName: 'Arbeitnow',
        externalId: job.slug,
        company: job.company_name,
        title: job.title,
        location,
        workplace: workplaceFrom(location, Boolean(job.remote)),
        url: job.url,
        description: plainText(job.description ?? '').slice(0, 8000),
        discoveredAt: Number.isNaN(created.getTime())
          ? new Date().toISOString()
          : created.toISOString(),
      };
    });
}

export async function searchRemoteOk(terms: string[]): Promise<RawJob[]> {
  const payload = await readJson<RemoteOkJob[]>('https://remoteok.com/api');
  return payload
    .filter((job) => job.id && job.position && job.url)
    .filter((job) => titleMatches(job.position ?? '', job.tags ?? [], terms))
    .slice(0, 40)
    .map((job) => ({
      sourceKey: 'remoteok',
      sourceName: 'Remote OK',
      externalId: String(job.id),
      company: job.company || 'Unknown company',
      title: job.position ?? '',
      location: job.location || 'Remote',
      workplace: 'remote' as const,
      url: job.url ?? '',
      description: plainText(job.description ?? '').slice(0, 8000),
      discoveredAt: job.date || new Date().toISOString(),
    }));
}

type RemoteFirstJob = {
  id: string;
  url: string;
  company_name: string;
  title: string;
  description?: string;
  locations?: string[];
  published_at?: string;
};

type StartupJob = {
  id: number;
  title: string;
  url: string;
  published_at?: string;
  workplace_type?: string;
  location?: {
    city?: string | null;
    state?: string | null;
    country?: string | null;
  };
  company?: { name?: string };
  description_html?: string;
};

export async function searchRemoteFirst(terms: string[]): Promise<RawJob[]> {
  const query = encodeURIComponent(terms[0] || 'software engineer');
  const payload = await readJson<{ jobs?: RemoteFirstJob[] }>(
    `https://remotefirstjobs.com/api/search-jobs?query=${query}&category=software-development&page=0`,
  );
  return (payload.jobs ?? [])
    .filter((job) => titleMatches(job.title, [], terms))
    .slice(0, 40)
    .map((job) => ({
      sourceKey: 'remotefirst',
      sourceName: 'Remote First Jobs',
      externalId: job.id,
      company: job.company_name,
      title: job.title,
      location: job.locations?.filter(Boolean).join(', ') || 'Remote',
      workplace: 'remote' as const,
      url: job.url,
      description: plainText(job.description ?? '').slice(0, 8000),
      discoveredAt: job.published_at || new Date().toISOString(),
    }));
}

export async function searchStartupJobs(terms: string[]): Promise<RawJob[]> {
  const key = process.env.STARTUP_JOBS_API_KEY?.trim();
  if (key) return searchStartupJobsApi(terms, key);
  return searchStartupJobsFeed(terms);
}

async function searchStartupJobsApi(terms: string[], key: string): Promise<RawJob[]> {
  const query = encodeURIComponent(terms[0] || 'software engineer');
  const payload = await readJson<{ data?: StartupJob[] }>(
    `https://api.startup.jobs/v1/jobs?q=${query}&role=software-engineer&workplace_type=remote&limit=50`,
    { Authorization: `Bearer ${key}` },
  );
  return (payload.data ?? [])
    .filter((job) => titleMatches(job.title, [], terms))
    .slice(0, 40)
    .map((job) => {
      const place = [job.location?.city, job.location?.state, job.location?.country]
        .filter(Boolean)
        .join(', ');
      return {
        sourceKey: 'startupjobs',
        sourceName: 'Startup Jobs',
        externalId: String(job.id),
        company: job.company?.name || 'Unknown company',
        title: job.title,
        location: place || 'Remote',
        workplace:
          job.workplace_type === 'hybrid'
            ? 'hybrid'
            : job.workplace_type === 'on-site'
              ? 'onsite'
              : 'remote',
        url: job.url,
        description: plainText(job.description_html ?? '').slice(0, 8000),
        discoveredAt: job.published_at || new Date().toISOString(),
      };
    });
}

async function searchStartupJobsFeed(terms: string[]): Promise<RawJob[]> {
  const response = await fetch(
    'https://startup.jobs/feeds/jobs?role=engineering&workplace=remote',
    { headers, signal: AbortSignal.timeout(20000) },
  );
  if (!response.ok) {
    throw new Error(`${response.status} from https://startup.jobs/feeds/jobs`);
  }
  const xml = await response.text();
  return xml
    .split('<item>')
    .slice(1)
    .map((item) => {
      const titleLine = xmlTag(item, 'title');
      const splitAt = titleLine.lastIndexOf(' at ');
      const title = splitAt > 0 ? titleLine.slice(0, splitAt) : titleLine;
      const company = splitAt > 0 ? titleLine.slice(splitAt + 4) : 'Unknown company';
      const link = xmlTag(item, 'guid') || xmlTag(item, 'link').split('?')[0];
      const description = xmlTag(item, 'description');
      const lastLine =
        description
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .at(-1) ?? '';
      const location =
        lastLine.length < 80 && /remote|hybrid|,/i.test(lastLine)
          ? lastLine.split('·')[0].trim()
          : 'Remote';
      return {
        sourceKey: 'startupjobs',
        sourceName: 'Startup Jobs',
        externalId: link.split('/').filter(Boolean).at(-1) || link,
        company,
        title,
        location,
        workplace: workplaceFrom(location, true),
        url: link,
        description: plainText(description).slice(0, 8000),
        discoveredAt: xmlTag(item, 'pubDate') || new Date().toISOString(),
      };
    })
    .filter((job) => job.title && job.url && titleMatches(job.title, [], terms))
    .slice(0, 40);
}

type RemotiveJob = {
  id: number;
  url: string;
  title: string;
  company_name: string;
  candidate_required_location?: string;
  publication_date?: string;
  description?: string;
  tags?: string[];
};

type NomadJob = {
  url: string;
  title: string;
  company_name?: string;
  description?: string;
  location?: string;
  pub_date?: string;
  tags?: string;
};

type HimalayaJob = {
  title: string;
  companyName?: string;
  description?: string;
  applicationLink?: string;
  guid?: string;
  pubDate?: number;
  locationRestrictions?: string[];
};

export async function searchRemotive(terms: string[]): Promise<RawJob[]> {
  const query = encodeURIComponent(terms[0] || 'software engineer');
  const payload = await readJson<{ jobs?: RemotiveJob[] }>(
    `https://remotive.com/api/remote-jobs?search=${query}&limit=50`,
  );
  return (payload.jobs ?? [])
    .filter((job) => job.id && job.url && titleMatches(job.title, job.tags ?? [], terms))
    .slice(0, 40)
    .map((job) => ({
      sourceKey: 'remotive',
      sourceName: 'Remotive',
      externalId: String(job.id),
      company: job.company_name || 'Unknown company',
      title: job.title,
      location: job.candidate_required_location || 'Remote',
      workplace: 'remote' as const,
      url: job.url,
      description: plainText(job.description ?? '').slice(0, 8000),
      discoveredAt: job.publication_date || new Date().toISOString(),
    }));
}

export async function searchWorkingNomads(terms: string[]): Promise<RawJob[]> {
  const payload = await readJson<NomadJob[]>('https://www.workingnomads.com/api/exposed_jobs');
  return payload
    .filter((job) => job.url && titleMatches(job.title, (job.tags ?? '').split(','), terms))
    .slice(0, 40)
    .map((job) => ({
      sourceKey: 'workingnomads',
      sourceName: 'Working Nomads',
      externalId: job.url.split('/').filter(Boolean).at(-1) || job.url,
      company: job.company_name || 'Unknown company',
      title: job.title,
      location: job.location || 'Remote',
      workplace: 'remote' as const,
      url: job.url,
      description: plainText(job.description ?? '').slice(0, 8000),
      discoveredAt: job.pub_date || new Date().toISOString(),
    }));
}

export async function searchHimalayas(terms: string[]): Promise<RawJob[]> {
  const query = encodeURIComponent(terms[0] || 'software engineer');
  const payload = await readJson<{ jobs?: HimalayaJob[] }>(
    `https://himalayas.app/jobs/api?q=${query}&limit=50`,
  );
  return (payload.jobs ?? [])
    .filter((job) => job.title && (job.applicationLink || job.guid))
    .filter((job) => titleMatches(job.title, [], terms))
    .slice(0, 40)
    .map((job) => {
      const published = job.pubDate
        ? new Date(job.pubDate > 10_000_000_000 ? job.pubDate : job.pubDate * 1000)
        : new Date();
      const restrictions = (job.locationRestrictions ?? []).filter(Boolean).join(', ');
      return {
        sourceKey: 'himalayas',
        sourceName: 'Himalayas',
        externalId: job.guid || job.applicationLink || job.title,
        company: job.companyName || 'Unknown company',
        title: job.title,
        location: restrictions || 'Remote',
        workplace: 'remote' as const,
        url: job.applicationLink || job.guid || '',
        description: plainText(job.description ?? '').slice(0, 8000),
        discoveredAt: Number.isNaN(published.getTime())
          ? new Date().toISOString()
          : published.toISOString(),
      };
    });
}

export async function searchWeWorkRemotely(terms: string[]): Promise<RawJob[]> {
  const response = await fetch(
    'https://weworkremotely.com/categories/remote-programming-jobs.rss',
    { headers, signal: AbortSignal.timeout(20000) },
  );
  if (!response.ok) {
    throw new Error(`${response.status} from https://weworkremotely.com/categories/remote-programming-jobs.rss`);
  }
  const xml = await response.text();
  return xml
    .split('<item>')
    .slice(1)
    .map((item) => {
      const titleLine = xmlTag(item, 'title');
      const splitAt = titleLine.indexOf(': ');
      const company = splitAt > 0 ? titleLine.slice(0, splitAt) : 'Unknown company';
      const title = splitAt > 0 ? titleLine.slice(splitAt + 2) : titleLine;
      const link = xmlTag(item, 'link');
      return {
        sourceKey: 'weworkremotely',
        sourceName: 'We Work Remotely',
        externalId: link.split('/').filter(Boolean).at(-1) || link,
        company,
        title,
        location: xmlTag(item, 'region') || 'Remote',
        workplace: 'remote' as const,
        url: link,
        description: plainText(xmlTag(item, 'description')).slice(0, 8000),
        discoveredAt: xmlTag(item, 'pubDate') || new Date().toISOString(),
      };
    })
    .filter((job) => job.title && job.url && titleMatches(job.title, [], terms))
    .slice(0, 40);
}

export const sourceCatalog = [
  {
    key: 'jobicy',
    name: 'Jobicy',
    detail: 'Remote software roles from the public Jobicy board.',
    search: searchJobicy,
  },
  {
    key: 'remoteok',
    name: 'Remote OK',
    detail: 'Remote roles from the public Remote OK board.',
    search: searchRemoteOk,
  },
  {
    key: 'arbeitnow',
    name: 'Arbeitnow',
    detail: 'Public European board. Only titles that match your search are kept.',
    search: searchArbeitnow,
  },
  {
    key: 'remotefirst',
    name: 'Remote First Jobs',
    detail: 'Remote software roles from the public Remote First Jobs board.',
    search: searchRemoteFirst,
  },
  {
    key: 'startupjobs',
    name: 'Startup Jobs',
    detail:
      'Remote engineering roles from Startup Jobs. Uses their public feed, or the API when STARTUP_JOBS_API_KEY is set.',
    search: searchStartupJobs,
  },
  {
    key: 'remotive',
    name: 'Remotive',
    detail: 'Remote software roles from the public Remotive board.',
    search: searchRemotive,
  },
  {
    key: 'workingnomads',
    name: 'Working Nomads',
    detail: 'Remote roles from the public Working Nomads board.',
    search: searchWorkingNomads,
  },
  {
    key: 'himalayas',
    name: 'Himalayas',
    detail: 'Remote roles from the public Himalayas board.',
    search: searchHimalayas,
  },
  {
    key: 'weworkremotely',
    name: 'We Work Remotely',
    detail: 'Programming roles from the public We Work Remotely feed.',
    search: searchWeWorkRemotely,
  },
  {
    key: 'companycareers',
    name: 'Company careers',
    detail:
      'Public company career boards via Greenhouse, Lever, and Ashby. Google, Indeed, and LinkedIn are not searched.',
    search: searchCompanyCareers,
  },
] as const;
