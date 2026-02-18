export type MatchStatus = 'OPEN' | 'FULL' | 'CANCELLED' | 'FINISHED';
export type MatchLevel = 1 | 2 | 3 | 4 | 5;

export interface Players {
  host: string;
  pairA1?: string;
  pairA2?: string;
  pairB1?: string;
  pairB2?: string;
}

export interface Match {
  id: number;
  title: string;
  club: string;
  city: string;
  court: string;
  level: MatchLevel;
  dateTime: string;
  status: MatchStatus;
  players: Players;
  notes?: string;

  createdBy: string;
  createdAt: string;
}
