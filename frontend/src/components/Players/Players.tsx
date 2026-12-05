import { useLatestPlayerBoxScores } from '../../hooks/useLatestPlayerBoxScores';
import { useStatsSeason } from '../../hooks/useStatsSeason';
import { HotCold } from './HotCold';
import { Postseason } from './Postseason';
import { SeasonLeaders } from './SeasonLeaders';
import { TopPlayers } from './TopPlayers';
import { PageHero } from '../ui/PageHero';

export function Players() {
    const topPlayers = useLatestPlayerBoxScores();
    const season = useStatsSeason();

    return (
        <>
            <PageHero
                compact
                eyebrow="Players"
                title="Who's playing well"
                blurb="The best lines from the latest games, season leaders, and who is running hot or cold."
            />
            <TopPlayers topPlayers={topPlayers} />
            <SeasonLeaders season={season} />
            <HotCold />
            <Postseason />
        </>
    );
}
