import { NumberInput, SegmentedControl, Select } from '@mantine/core';
import type { ReactNode } from 'react';
import { STAGES, type Stage } from '../ViewData/stages';
import type { AnalyticsQuery } from './useAnalyticsQuery';
import type { AnalyticsScope } from '../../types/analytics';

interface ScopeBarProps {
    query: AnalyticsQuery;
    seasons: string[];
    onScope: (scope: AnalyticsScope) => void;
    onSeason: (season: string | null) => void;
    onStage: (stage: Stage) => void;
    onMinGames: (value: number) => void;
}

const SCOPE_OPTIONS = [
    { value: 'player', label: 'Players' },
    { value: 'team', label: 'Teams' },
    { value: 'season', label: 'Seasons' },
];

function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
            <span className="label">{label}</span>
            {children}
        </div>
    );
}

export function ScopeBar({ query, seasons, onScope, onSeason, onStage, onMinGames }: ScopeBarProps) {
    const seasonScope = query.scope === 'season';

    return (
        <div
            style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'flex-end',
                gap: '12px 24px',
                borderBottom: '1px solid var(--rule)',
            }}
        >
            <div role="group" aria-label="Scope" style={{ display: 'flex', gap: 26 }}>
                {SCOPE_OPTIONS.map(option => {
                    const active = query.scope === option.value;
                    return (
                        <button
                            key={option.value}
                            type="button"
                            aria-pressed={active}
                            onClick={() => onScope(option.value as AnalyticsScope)}
                            style={{
                                font: 'inherit',
                                fontSize: 17,
                                fontWeight: active ? 600 : 400,
                                color: active ? 'var(--text)' : 'var(--text-3)',
                                background: 'none',
                                border: 'none',
                                borderBottom: `3px solid ${active ? 'var(--rule-strong)' : 'transparent'}`,
                                padding: '10px 0',
                                minHeight: 44,
                                cursor: 'pointer',
                            }}
                        >
                            {option.label}
                        </button>
                    );
                })}
            </div>

            <span style={{ flex: 1 }} />

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 16, paddingBottom: 10 }}>
                <Field label="Stage">
                    <SegmentedControl
                        size="xs"
                        value={query.stage}
                        onChange={value => onStage(value as Stage)}
                        data={[...STAGES]}
                    />
                </Field>

                <Field label={seasonScope ? 'Highlight season' : 'Season'}>
                    <Select
                        size="xs"
                        style={{ width: 120 }}
                        data={seasons}
                        value={query.season}
                        onChange={onSeason}
                        searchable
                        allowDeselect={false}
                        placeholder={seasons.length ? 'Pick a season' : 'Loading…'}
                    />
                </Field>

                {/* Season scope aggregates whole seasons, so there is nothing to qualify. */}
                {!seasonScope && (
                    <Field label="Min games">
                        <NumberInput
                            size="xs"
                            style={{ width: 80 }}
                            min={0}
                            max={82}
                            step={1}
                            clampBehavior="strict"
                            value={query.minGames}
                            onChange={value => onMinGames(Number(value) || 0)}
                        />
                    </Field>
                )}
            </div>
        </div>
    );
}
