import { Component, inject } from '@angular/core';
import { NgFor, NgIf, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Match, MatchStatus } from '../../models/match.model';
import { MatchService } from '../../services/match';

type StatusFilter = 'ALL' | MatchStatus;

@Component({
  selector: 'app-matches-list',
  standalone: true,
  imports: [NgIf, NgFor, RouterLink, DatePipe],
  templateUrl: './matches-list.html',
  styleUrls: ['./matches-list.css'],
})
export class MatchesListComponent {
  private matchService = inject(MatchService);

  loading = true;
  error = '';

  matches: Match[] = [];
  filtered: Match[] = [];

  query = '';
  status: StatusFilter = 'ALL';

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';

    this.matchService.getMatches().subscribe({
      next: (list) => {
        this.matches = list ?? [];
        this.applyFilter();
        this.loading = false;
      },
      error: (e: unknown) => {
        this.loading = false;
        this.error = (e as any)?.message ?? 'Error cargando partidos';
      },
    });
  }

  applyFilter(): void {
    const q = this.query.trim().toLowerCase();

    this.filtered = this.matches
      .filter((m) => {
        const matchQuery =
          !q ||
          m.title.toLowerCase().includes(q) ||
          m.club.toLowerCase().includes(q) ||
          m.city.toLowerCase().includes(q);

        const matchStatus = this.status === 'ALL' ? true : m.status === this.status;

        return matchQuery && matchStatus;
      })
      .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());
  }

  statusLabel(s: MatchStatus): string {
    if (s === 'OPEN') return 'Abierto';
    if (s === 'FULL') return 'Completo';
    if (s === 'CANCELLED') return 'Cancelado';
    return 'Finalizado';
  }
}
