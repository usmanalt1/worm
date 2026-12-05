import { createContext, useContext } from 'react';
import type { PredictionHistoryState } from '../hooks/usePredictionHistory';

export const PredictionHistoryContext = createContext<PredictionHistoryState | null>(null);

export function usePredictionHistory(): PredictionHistoryState {
    const history = useContext(PredictionHistoryContext);
    if (!history) throw new Error('usePredictionHistory must be used inside PredictionHistoryProvider');
    return history;
}
