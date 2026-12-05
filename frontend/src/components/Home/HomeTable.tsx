import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTeamResolver } from '../../context/TeamColoursProvider';
import { useSeasonTeamStats } from '../../hooks/useSeasonStats';
import type { SeasonTeamStats } from '../../types/team';
import { RankCell } from '../ui/RankCell';
import { SectionHeader } from '../ui/SectionHeader';

const ROWS_SHOWN = 10;

type NumericKey = 'average_plus_minus' | 'average_points' | 'average_rebounds' | 'average_assists' | 'average_turnovers';

const COLUMNS: { key: NumericKey; label: string; lowerIsBetter?: boolean; signed?: boolean }[] = [
    { key: 'average_plus_minus', label: 'Margin', signed: true },
    { key: 'average_points', label: 'Points' },
    { key: 'average_rebounds', label: 'Rebounds' },
    { key: 'average_assists', label: 'Assists' },
    { key: 'average_turnovers', label: 'Turnovers', lowerIsBetter: true },
];

function format(value: number | null, signed?: boolean): string {
    if (value === null) return '—';
    return `${signed && value > 0 ? '+' : ''}${value.toFixed(1)}`;
}

const headStyle = { padding: '8px 10px', fontSize: 12, fontWeight: 600, color: 'var(--text-3)', textAlign: 'right' } as const;

export function HomeTable({ season }: { season: string | null }) {
    const { rows, loading } = useSeasonTeamStats(season);
    const resolveTeam = useTeamResolver();

    const populations = useMemo(
        () => Object.fromEntries(COLUMNS.map(({ key }) => [key, rows.map((team) => team[key]).filter((v): v is number => v !== null)])),
        [rows],
    );
    const top = useMemo(
        () => [...rows].sort((a, b) => (b.average_plus_minus ?? 0) - (a.average_plus_minus ?? 0)).slice(0, ROWS_SHOWN),
        [rows],
    );

    const body = (team: SeasonTeamStats) => (
        <tr key={team.team_id} style={{ borderBottom: '1px solid var(--rule)' }}>
            <th scope="row" style={{ padding: '9px 10px', textAlign: 'left', fontWeight: 600, whiteSpace: 'nowrap' }}>
                <span
                    aria-hidden
                    style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, marginRight: 8, background: resolveTeam(team.team_name)?.colour ?? 'var(--track)' }}
                />
                {team.team_name}
            </th>
            <td style={{ padding: '9px 10px', textAlign: 'right' }}>{team.wins}–{team.losses}</td>
            {COLUMNS.map(({ key, lowerIsBetter, signed }) => (
                <RankCell key={key} value={team[key]} population={populations[key]} lowerIsBetter={lowerIsBetter}>
                    {format(team[key], signed)}
                </RankCell>
            ))}
        </tr>
    );

    return (
        <section style={{ marginBottom: 'var(--section-gap)' }}>
            <SectionHeader
                title={`Top ${ROWS_SHOWN} by scoring margin`}
                subtitle={season ? `${season} per-game averages. Shading is league rank: blue is near the top, orange near the bottom.` : undefined}
                meta={<Link to="/teams" style={{ fontSize: 14, fontWeight: 600 }}>All teams →</Link>}
            />
            {loading ? (
                <p style={{ fontSize: 14, color: 'var(--text-3)' }}>Reading the table…</p>
            ) : top.length === 0 ? (
                <p style={{ fontSize: 14, color: 'var(--text-3)' }}>No team stats for {season ?? 'this season'} yet.</p>
            ) : (
                <div style={{ overflowX: 'auto' }}>
                    <table className="num" style={{ width: '100%', minWidth: 680, borderCollapse: 'collapse', fontSize: 14 }}>
                        <thead>
                            <tr style={{ borderBottom: '1px solid var(--rule-strong)' }}>
                                <th scope="col" style={{ ...headStyle, textAlign: 'left' }}>Team</th>
                                <th scope="col" style={headStyle}>W–L</th>
                                {COLUMNS.map(({ key, label }) => <th key={key} scope="col" style={headStyle}>{label}</th>)}
                            </tr>
                        </thead>
                        <tbody>{top.map(body)}</tbody>
                    </table>
                </div>
            )}
        </section>
    );
}
