import type { ReactNode } from 'react';
import { useLoadPredictionHistory } from '../hooks/usePredictionHistory';
import { PredictionHistoryContext } from './predictionHistoryContext';

/** Loads the prediction record once for the shell, so the scores strip and pages share it. */
export function PredictionHistoryProvider({ children }: { children: ReactNode }) {
    const history = useLoadPredictionHistory();
    return <PredictionHistoryContext.Provider value={history}>{children}</PredictionHistoryContext.Provider>;
}
