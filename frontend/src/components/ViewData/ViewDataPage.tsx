import { apiFetch } from "../../lib/api";
import NBADataTable from "../DataTable/NBADataTable";
import TeamDataTable from "../DataTable/TeamDataTable";
import { AdvancedPlayerTable, AdvancedTeamTable } from "../DataTable/AdvancedDataTable";
import { SegmentedControl, Select, TextInput } from "@mantine/core";
import { HeroStat, PageHero } from "../ui/PageHero";
import { useState, useEffect } from "react";
import type { SeasonOption, SeasonPlayerStats } from "../../types/player";
import type { SeasonTeamStats } from "../../types/team";
import type { SeasonAdvancedPlayerStats, SeasonAdvancedTeamStats } from "../../types/stats";
import { useViewDataFilters } from "./ViewDataFiltersContext";
import { STAGE_TO_SEASON_TYPE } from "./stages";

// Fills the screen below the filters, so the table scrolls inside itself with its header pinned.
const TABLE_HEIGHT = 'max(480px, calc(100vh - 260px))';

export function ViewDataPage() {
    const [seasons, setSeasons] = useState<SeasonOption[]>([]);
    const [teams, setTeams] = useState([]);
    const {
        viewMode, setViewMode,
        statSet, setStatSet,
        selectedSeason, setSelectedSeason,
        selectedTeam, setSelectedTeam,
        selectedStage, setSelectedStage,
        selectedPosition, setSelectedPosition,
        playerQuery, setPlayerQuery,
    } = useViewDataFilters();
    const [rows, setRows] = useState<SeasonPlayerStats[]>([]);
    const [teamRows, setTeamRows] = useState<SeasonTeamStats[]>([]);
    const [advPlayerRows, setAdvPlayerRows] = useState<SeasonAdvancedPlayerStats[]>([]);
    const [advTeamRows, setAdvTeamRows] = useState<SeasonAdvancedTeamStats[]>([]);
    const [loading, setLoading] = useState(false);

    // Season options track the stage: the two don't always cover the same seasons.
    useEffect(() => {
        const seasonType = STAGE_TO_SEASON_TYPE[selectedStage];
        apiFetch(`/api/nba/db/list_all_seasons?has_stats=true&season_type=${seasonType}`)
            .then(r => r.json())
            .then((data: SeasonOption[]) => {
                setSeasons(data);
                const names = data.map(s => String(s.season_name));
                const latest = [...names].sort((a, b) => a.localeCompare(b)).at(-1);
                // Fall back to the newest, so switching stage never empties the table.
                setSelectedSeason(current =>
                    current && names.includes(current) ? current : latest ?? null
                );
            });
    }, [selectedStage]);

    useEffect(() => {
        apiFetch("/api/nba/db/list_all_teams")
            .then(r => r.json())
            .then(setTeams);
    }, []);

    useEffect(() => {
        if (selectedSeason === null) {
            setRows([]);
            setTeamRows([]);
            setAdvPlayerRows([]);
            setAdvTeamRows([]);
            return;
        }
        const params = new URLSearchParams({
            season_name: selectedSeason,
            season_type: STAGE_TO_SEASON_TYPE[selectedStage],
        });
        if (selectedTeam !== null) params.set("team_id", selectedTeam);

        const teams = viewMode === "Teams";
        const advanced = statSet === "Advanced";
        const endpoint = advanced
            ? (teams ? "season_advanced_team_stats" : "season_advanced_player_stats")
            : (teams ? "season_team_stats" : "season_player_stats");

        const controller = new AbortController();
        setLoading(true);
        apiFetch(`/api/nba/db/${endpoint}?${params}`, { signal: controller.signal })
            .then(r => r.json())
            .then(data => {
                if (advanced) return teams ? setAdvTeamRows(data) : setAdvPlayerRows(data);
                return teams ? setTeamRows(data) : setRows(data);
            })
            .then(() => setLoading(false))
            .catch(() => { });
        return () => controller.abort();
    }, [selectedSeason, selectedTeam, selectedStage, viewMode, statSet]);

    const seasonOptions = seasons.map((p: any) => ({
        value: String(p.season_name),
        label: String(p.season_name),
    }));

    const teamOptions = teams.map((t: any) => ({
        value: String(t.team_id),
        label: t.team_name,
    }));

    // The roster feed only ever gives G, F, C and hyphenated combos of them.
    const positionOptions = ["G", "F", "C"];

    const query = playerQuery.trim().toLowerCase();
    const visibleRows = rows.filter(row => {
        // Split on the hyphen so a "G-F" player lists under both G and F.
        const positions = (row.position ?? "").toUpperCase().split("-");
        const matchesPosition = selectedPosition === null || positions.includes(selectedPosition);
        const matchesQuery = query === ""
            || row.player_name.toLowerCase().includes(query);
        return matchesPosition && matchesQuery;
    });

    const visibleTeamRows = query === ""
        ? teamRows
        : teamRows.filter(row => row.team_name.toLowerCase().includes(query));

    const byName = <T extends { player_name?: string | null; team_name?: string | null }>(list: T[]) =>
        query === ""
            ? list
            : list.filter(r => (r.player_name ?? r.team_name ?? "").toLowerCase().includes(query));

    const visibleAdvPlayers = byName(advPlayerRows);
    const visibleAdvTeams = byName(advTeamRows);

    const showingTeams = viewMode === "Teams";
    const showingAdvanced = statSet === "Advanced";

    const visibleCount = showingAdvanced
        ? (showingTeams ? visibleAdvTeams.length : visibleAdvPlayers.length)
        : (showingTeams ? visibleTeamRows.length : visibleRows.length);
    const totalCount = showingAdvanced
        ? (showingTeams ? advTeamRows.length : advPlayerRows.length)
        : (showingTeams ? teamRows.length : rows.length);

    return (
        <>
            <PageHero
                compact
                eyebrow="Data"
                title="Every season in the warehouse"
                blurb="Every player and team season we hold, basic or advanced. Filter it down, then sort any column."
            >
                <HeroStat label="Seasons loaded" value={seasons.length ? String(seasons.length) : '—'} />
            </PageHero>

            <div
                role="group"
                aria-label="Filters"
                style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, padding: '14px 0', borderTop: '1px solid var(--rule)', borderBottom: '1px solid var(--rule)' }}
            >
                <SegmentedControl aria-label="Stat set" value={statSet} onChange={value => setStatSet(value as typeof statSet)} data={['Basic', 'Advanced']} />
                <SegmentedControl aria-label="Players or teams" value={viewMode} onChange={value => setViewMode(value as typeof viewMode)} data={['Players', 'Teams']} />
                <SegmentedControl aria-label="Stage" value={selectedStage} onChange={value => setSelectedStage(value as typeof selectedStage)} data={['Regular', 'Playoffs', 'Preseason']} />
                <Select
                    aria-label="Season"
                    style={{ width: 130 }}
                    placeholder="Season"
                    data={seasonOptions}
                    value={selectedSeason}
                    onChange={setSelectedSeason}
                    searchable
                />
                <Select
                    aria-label="Team"
                    style={{ width: 200 }}
                    placeholder="All teams"
                    data={teamOptions}
                    value={selectedTeam}
                    onChange={setSelectedTeam}
                    clearable
                    searchable
                />
                <TextInput
                    aria-label={showingTeams ? "Search teams" : "Search players"}
                    style={{ width: 220 }}
                    placeholder={showingTeams ? "Search for a team" : "Search for a player"}
                    value={playerQuery}
                    onChange={event => setPlayerQuery(event.currentTarget.value)}
                />
                {/* Teams have no position, so the filter only shows for players. */}
                {!showingTeams && (
                    <SegmentedControl
                        aria-label="Position"
                        value={selectedPosition ?? 'All'}
                        onChange={value => setSelectedPosition(value === 'All' ? null : value)}
                        data={['All', ...positionOptions]}
                    />
                )}
            </div>

            <p className="label" style={{ margin: '12px 0 8px' }}>
                {loading
                    ? 'Loading\u2026'
                    : `${visibleCount}${visibleCount === totalCount ? '' : ` of ${totalCount}`} ${showingTeams ? 'teams' : 'players'}`}
            </p>
            <div style={{ height: TABLE_HEIGHT }}>
                {showingAdvanced
                    ? (showingTeams
                        ? <AdvancedTeamTable rows={visibleAdvTeams} />
                        : <AdvancedPlayerTable rows={visibleAdvPlayers} />)
                    : (showingTeams
                        ? <TeamDataTable teamData={visibleTeamRows} />
                        : <NBADataTable nbaData={visibleRows} />)}
            </div>
            {!loading && visibleCount === 0 && (
                <p style={{ color: 'var(--text-3)', fontSize: 14, marginTop: 10 }}>
                    No {showingTeams ? 'teams' : 'players'} match these filters.
                </p>
            )}
        </>
    );
}
