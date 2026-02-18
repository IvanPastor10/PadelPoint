import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, catchError, of, forkJoin, switchMap } from 'rxjs';
import { Match } from '../models/match.model';

@Injectable({ providedIn: 'root' })
export class MatchService {
  private readonly baseUrl = '/api/matches';

  constructor(private http: HttpClient) {}

  /**
   * Regla: si la fecha del partido ya pasó y NO está cancelado,
   * lo marcamos automáticamente como FINALIZADO (FINISHED).
   */
  private shouldAutoFinish(m: Match, nowMs: number): boolean {
    if (!m?.dateTime) return false;

    const time = new Date(m.dateTime).getTime();
    if (Number.isNaN(time)) return false;

    return time < nowMs && m.status !== 'CANCELLED' && m.status !== 'FINISHED';
  }

  private toFinished(m: Match): Match {
    return { ...m, status: 'FINISHED' };
  }

  getMatches(): Observable<Match[]> {
    return this.http.get<Match[]>(this.baseUrl).pipe(
      switchMap((list) => {
        const now = Date.now();

        const toUpdate = (list ?? []).filter((m) => this.shouldAutoFinish(m, now));
        if (toUpdate.length === 0) return of(list ?? []);

        // Persistimos en backend simulado (PUT) para que se quede guardado.
        const updates$ = toUpdate.map((m) => this.updateMatch(this.toFinished(m)));

        return forkJoin(updates$).pipe(
          map((updatedOnes) => {
            const byId = new Map(updatedOnes.map((u) => [u.id, u]));
            return (list ?? []).map((m) => byId.get(m.id) ?? m);
          }),
          // Si fallase el update, devolvemos la lista original (sin romper la app)
          catchError(() => of(list ?? []))
        );
      }),
      catchError(() => of([]))
    );
  }

  getMatch(id: number): Observable<Match | undefined> {
    return this.http.get<Match | undefined>(`${this.baseUrl}/${id}`).pipe(
      switchMap((m) => {
        if (!m) return of(undefined);

        const now = Date.now();
        if (!this.shouldAutoFinish(m, now)) return of(m);

        // Si está en el pasado, lo actualizamos y devolvemos ya finalizado.
        return this.updateMatch(this.toFinished(m)).pipe(
          map((updated) => updated),
          catchError(() => of(m))
        );
      }),
      catchError(() => of(undefined))
    );
  }

  createMatch(match: Omit<Match, 'id'>): Observable<Match> {
    return this.http.post<Match>(this.baseUrl, match);
  }

  updateMatch(match: Match): Observable<Match> {
    return this.http.put<Match>(`${this.baseUrl}/${match.id}`, match);
  }

  deleteMatch(id: number): Observable<boolean> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`).pipe(
      map(() => true),
      catchError(() => of(false))
    );
  }
}
