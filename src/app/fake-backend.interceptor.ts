import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { delay } from 'rxjs/operators';
import { Match } from './models/match.model';

const STORAGE_KEY = 'pp_matches_v2';

function nowIso(): string {
  return new Date().toISOString();
}

function seedMatches(): Match[] {
  return [
    {
      id: 1,
      title: 'Americano afterclass',
      club: 'Padel District',
      city: 'Sevilla',
      court: 'Pista 2',
      level: 3,
      dateTime: new Date(Date.now() + 86400000).toISOString(),
      status: 'OPEN',
      players: { host: 'Iván', pairA1: 'Juan', pairA2: 'Sergio', pairB1: 'Ana', pairB2: 'Laura' },
      notes: 'Bolas nuevas y llegar 15 min antes',
      createdBy: 'Iván',
      createdAt: nowIso(),
    },
    {
      id: 2,
      title: 'Partido rápido',
      club: 'Pádel Center',
      city: 'Cádiz',
      court: 'Pista 1',
      level: 4,
      dateTime: new Date(Date.now() + 2 * 86400000).toISOString(),
      status: 'FULL',
      players: { host: 'Mario', pairA1: 'Dani', pairA2: 'Pablo', pairB1: 'Carlos', pairB2: 'Hugo' },
      createdBy: 'Mario',
      createdAt: nowIso(),
    },
  ];
}

function migrate(m: any): Match {
  return {
    ...m,
    createdBy: (m?.createdBy ?? m?.players?.host ?? 'system') as string,
    createdAt: (m?.createdAt ?? nowIso()) as string,
  } as Match;
}

function loadMatches(): Match[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = seedMatches();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as any[];
    const list = Array.isArray(parsed) ? parsed.map(migrate) : [];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return list;
  } catch {
    return [];
  }
}

function saveMatches(matches: Match[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(matches));
}

function nextId(matches: Match[]): number {
  return matches.length > 0 ? Math.max(...matches.map(m => m.id)) + 1 : 1;
}

function ok<T>(body: T, status = 200): Observable<HttpResponse<T>> {
  return of(new HttpResponse<T>({ status, body })).pipe(delay(200));
}

function noContent(): Observable<HttpResponse<null>> {
  return of(new HttpResponse<null>({ status: 204, body: null })).pipe(delay(200));
}

function notFound(message = 'Not found') {
  return throwError(() => ({ status: 404, message }));
}

function getPathname(rawUrl: string): string {
  try {
    const u = new URL(rawUrl, window.location.origin);
    return u.pathname;
  } catch {
    return rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
  }
}

export const fakeBackendInterceptor: HttpInterceptorFn = (req, next) => {
  const path = getPathname(req.url);

  if (!path.startsWith('/api/matches')) return next(req);

  const matches = loadMatches();

  // GET /api/matches
  if (req.method === 'GET' && (path === '/api/matches' || path === '/api/matches/')) {
    return ok(matches);
  }

  const idMatch = path.match(/^\/api\/matches\/(\d+)\/?$/);

  // GET /api/matches/:id
  if (req.method === 'GET' && idMatch) {
    const id = Number(idMatch[1]);
    const found = matches.find(m => m.id === id);
    return ok(found as any);
  }

  // POST /api/matches
  if (req.method === 'POST' && (path === '/api/matches' || path === '/api/matches/')) {
    const body = req.body as Omit<Match, 'id'>;

    const created: Match = migrate({
      ...body,
      id: nextId(matches),
      createdAt: body.createdAt ?? nowIso(),
    });

    matches.push(created);
    saveMatches(matches);

    return ok(created, 201);
  }

  // PUT /api/matches/:id
  if (req.method === 'PUT' && idMatch) {
    const id = Number(idMatch[1]);
    const idx = matches.findIndex(m => m.id === id);
    if (idx === -1) return notFound('Match not found');

    const body = req.body as Match;
    const updated: Match = migrate({ ...body, id });

    matches[idx] = updated;
    saveMatches(matches);

    return ok(updated, 200);
  }

  // DELETE /api/matches/:id
  if (req.method === 'DELETE' && idMatch) {
    const id = Number(idMatch[1]);
    const idx = matches.findIndex(m => m.id === id);
    if (idx === -1) return notFound('Match not found');

    matches.splice(idx, 1);
    saveMatches(matches);

    return noContent();
  }

  return notFound('Endpoint not implemented in fake backend');
};
