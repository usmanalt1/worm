import { ActionIcon, useComputedColorScheme, useMantineColorScheme } from '@mantine/core';
import { IconMoon, IconSun } from '@tabler/icons-react';

export function ColorSchemeToggle() {
    const { setColorScheme } = useMantineColorScheme();
    const isDark = useComputedColorScheme('light') === 'dark';
    const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

    return (
        <ActionIcon
            variant="default"
            size="lg"
            aria-label={label}
            title={label}
            onClick={() => setColorScheme(isDark ? 'light' : 'dark')}
        >
            {isDark ? <IconSun size={18} /> : <IconMoon size={18} />}
        </ActionIcon>
    );
}
