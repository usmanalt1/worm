import { useTeam, type TeamColours, type TeamKey } from '../../context/TeamColoursProvider';

interface TeamChipProps {
    /** An id, abbreviation or name, or a useTeamPair side with the swap applied. */
    team: TeamKey | TeamColours;
}

function isResolved(team: TeamKey | TeamColours): team is TeamColours {
    return typeof team === 'object' && team !== null;
}

export function TeamChip({ team }: TeamChipProps) {
    // The hook has to run either way, so a resolved team looks up null and ignores it.
    const looked = useTeam(isResolved(team) ? null : team);
    const resolved = isResolved(team) ? team : looked;
    const known = resolved?.known ?? false;

    return (
        <span
            title={resolved?.name ?? 'Unknown team'}
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 30,
                height: 20,
                flexShrink: 0,
                borderRadius: 3,
                fontSize: 10,
                fontWeight: 700,
                background: known && resolved ? resolved.colour : 'var(--surface)',
                color: known && resolved ? resolved.text : 'var(--text-2)',
                // Keeps an unknown chip reading as a chip, not a smudge on the page.
                border: known ? '1px solid transparent' : '1px solid var(--rule)',
                boxSizing: 'border-box',
            }}
        >
            {resolved?.abbr || '—'}
        </span>
    );
}
