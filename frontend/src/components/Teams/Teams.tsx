import { useStatsSeason } from '../../hooks/useStatsSeason';
import { SeasonStandings } from '../Analytics/SeasonStandings';
import { PageHero } from '../ui/PageHero';
import { SectionHeader } from '../ui/SectionHeader';
import { AroundTheLeague } from './AroundTheLeague';

export function Teams() {
    const season = useStatsSeason();

    return (
        <>
            <PageHero
                compact
                eyebrow="Teams"
                title="Every team this season"
                blurb="The full table for the season, and every recent result with whether the model called it."
            />
            <section style={{ marginBottom: 'var(--section-gap)' }}>
                <SectionHeader title="Standings" subtitle={season ? `${season} regular season. Click a column to sort.` : undefined} />
                <SeasonStandings season={season} seasonType="regular" stageLabel="Regular" />
            </section>
            <section style={{ marginBottom: 'var(--section-gap)' }}>
                <SectionHeader title="Around the league" subtitle="Recent final scores and the model's call on each. Open a game for its box score." />
                <AroundTheLeague season={season} />
            </section>
        </>
    );
}
