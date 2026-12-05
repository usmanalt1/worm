export function PlayerHeadShots({ playerId, name, height = 100 }: { playerId: number; name: string; height?: number }) {
    return (
        <img
            src={`https://cdn.nba.com/headshots/nba/latest/260x190/${playerId}.png`}
            alt={name}
            loading="lazy"
            style={{ display: 'block', height, width: 'auto' }}
        />
    );
}
