import { useMemo, useState, useEffect } from 'react';
import { DataTable, type DataTableSortStatus } from 'mantine-datatable';
import { cellStyle, header, nameCellStyle, tableProps } from '../DataTable/tableTheme';
import sortBy from 'lodash/sortBy';
import type { Prediction } from '../../types/predictions';
import { SegmentedControl, Select } from "@mantine/core";
import { useSearchParams } from 'react-router-dom';
import { handleSearchParams } from '../Helper/HandleSearchParams';
import { apiFetch } from '../../lib/api';
import { parseAwayTeam, shortDate } from '../../utils/predictions';

const RESULT_FILTERS = [
    { value: 'all', label: 'All' },
    { value: 'correct', label: 'Correct' },
    { value: 'incorrect', label: 'Missed' },
    { value: 'pending', label: 'Not played' },
];

function confidence(row: Prediction): number {
    return row.predicted_home_win ? row.home_win_probability : 1 - row.home_win_probability;
}


export function PredictionsTable({ records }: { records: Prediction[]}) {
    const [sortStatus, setSortStatus] = useState<DataTableSortStatus<Prediction>>({
        columnAccessor: 'game_date',
        direction: 'desc',
    });
    const [searchParams, setSearchParams] = useSearchParams();
    const [teamFilter, setTeamFilter] = useState([])
    const resultFilter = searchParams.get('result_filter') as 'all' | 'correct' | 'incorrect' | 'pending' || 'all';
    const selectedTeamParam = searchParams.get('team');

    useEffect(() => {
        apiFetch("/api/nba/db/list_all_teams")
            .then(r => r.json())
            .then(setTeamFilter);
    }, []);

    const teamOptions = teamFilter.map((p: any) => ({
        value: String(p.team_name),
        label: p.team_name,
    }));

    const filtered = useMemo(() => {
        return records.filter((row) => {
            if (selectedTeamParam !== null && !row.matchup.includes(selectedTeamParam)) {
                return false;
            }
            if (resultFilter === 'all') {
                return true;
            }
            // unplayed: neither correct nor incorrect
            if (typeof row.actual_home_win !== 'boolean') {
                return resultFilter === 'pending';
            }
            if (resultFilter === 'pending') {
                return false;
            }
            const correct = row.predicted_home_win === row.actual_home_win;
            return resultFilter === 'correct' ? correct : !correct;
        });
    }, [records, resultFilter, selectedTeamParam]);


    const sorted = useMemo(() => {
        const data = sortStatus.columnAccessor === 'confidence'
            ? sortBy(filtered, confidence)
            : sortBy(filtered, sortStatus.columnAccessor);
        return sortStatus.direction === 'desc' ? data.reverse() : data;
    }, [filtered, sortStatus]);

    const handleSearchParamsChange = (key: string, value: string | null) => {
        handleSearchParams(setSearchParams, key, value);
    }


    return (
        <div style={{ width: '100%' }}>
            <div style={{ display: 'flex', gap: 16, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 14 }}>
                <SegmentedControl
                    aria-label="Filter by result"
                    data={RESULT_FILTERS}
                    value={resultFilter}
                    onChange={(v) => handleSearchParamsChange('result_filter', v === 'all' ? null : v)}
                />
                <Select
                    style={{ width: 240 }}
                    aria-label="Filter by team"
                    placeholder="All teams"
                    data={teamOptions}
                    value={selectedTeamParam}
                    onChange={(v) => handleSearchParamsChange('team', v)}
                    searchable
                    clearable
                />
                <span className="label" style={{ marginLeft: 'auto' }}>{sorted.length} games</span>
            </div>
            <div style={{ width: '100%', height: 520 }}>
            <DataTable<Prediction>
                {...tableProps}
                idAccessor="game_id"
                records={sorted}
                emptyState={null}
                columns={[
                    {
                        accessor: 'game_date', title: header('Date', 'Date the game was played'), width: 90, sortable: true,
                        cellsStyle: () => cellStyle,
                        render: (row) => shortDate(row.game_date),
                    },
                    {
                        accessor: 'matchup', title: header('Game', 'Away team at home team'), sortable: true, cellsStyle: () => cellStyle,
                        render: (row) => `${parseAwayTeam(row.matchup, row.home_team_name)} @ ${row.home_team_name}`,
                    },
                    {
                        accessor: 'pick', title: header('Pick', 'The side the model backed'), cellsStyle: () => nameCellStyle,
                        render: (row) => (row.predicted_home_win ? row.home_team_name : parseAwayTeam(row.matchup, row.home_team_name)),
                    },
                    {
                        accessor: 'confidence', title: header('Confidence', 'Probability the model gave its pick'), width: 190, sortable: true,
                        cellsStyle: () => cellStyle,
                        render: (row) => {
                            const pct = Math.round(confidence(row) * 100);
                            return (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                    <span aria-hidden style={{ width: 100, height: 8, background: 'var(--track)', display: 'inline-block' }}>
                                        {/* 50% is a coin flip, so the bar starts there. */}
                                        <span style={{ display: 'block', height: '100%', width: `${(pct - 50) * 2}%`, background: 'var(--accent)' }} />
                                    </span>
                                    {pct}%
                                </span>
                            );
                        },
                    },
                    {
                        accessor: 'result', title: header('Result', 'Whether the call turned out right'), width: 110,
                        cellsStyle: () => cellStyle,
                        render: (row) => {
                            if (typeof row.actual_home_win !== 'boolean') {
                                return <span style={{ color: 'var(--text-3)' }}>Not played</span>;
                            }
                            const correct = row.predicted_home_win === row.actual_home_win;
                            return (
                                <span style={{ color: correct ? 'var(--good)' : 'var(--bad)', fontWeight: 600 }}>
                                    {correct ? 'Correct' : 'Missed'}
                                </span>
                            );
                        },
                    },
                ]}
                sortStatus={sortStatus}
                onSortStatusChange={setSortStatus}
            />
            </div>
        </div>
    );
}
