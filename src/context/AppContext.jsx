/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useReducer, useRef } from 'react';
import { QUICK_MODE_MODEL } from '../config/models';

const STORAGE_KEY = 'srt_translator_state_v1';

const defaultState = {
  apiKey: '',
  additionalApiKeys: [],   // extra keys for parallel translation (optional)
  mode: 'quick',
  quickOptions: {
    removeSongSymbols: false,
    removeBrackets: false,
    removeItalicTags: false,
    enableCache: true,
  },
  advancedOptions: {
    batchSize: 40,
    rpm: 15,
    concurrency: 5,
    model: QUICK_MODE_MODEL,
    enableCache: true,      // Translation Memory toggle
    maxBatchChars: 3000,    // Character limit for dynamic batching
    removeSongSymbols: false,
    removeBrackets: false,
    removeItalicTags: false,
  },
  optimalBatchSize: null,   // Calculated after file upload
  originalSubtitles: [],
  translatedSubtitles: [],
  translationStatus: 'idle', // idle | translating | done | error
  translationProgress: { completed: 0, total: 0, latestText: '' },
  fileName: '',
  errorMessage: '',
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState;
    const saved = JSON.parse(raw);
    // Always reset translating status on page load
    return {
      ...defaultState,
      ...saved,
      translationStatus:
        saved.translationStatus === 'translating' ? 'idle' : saved.translationStatus,
      translationProgress: { completed: 0, total: 0, latestText: '' },
    };
  } catch {
    return defaultState;
  }
}

function saveState(state) {
  try {
    // Don't save progress details — just the data
    const toSave = { ...state, translationProgress: defaultState.translationProgress };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
  } catch {
    // localStorage might be full — ignore silently
  }
}

function reducer(state, action) {
  switch (action.type) {
    case 'SET_API_KEY':
      return { ...state, apiKey: action.payload };
    case 'SET_ADDITIONAL_API_KEYS':
      return { ...state, additionalApiKeys: action.payload };
    case 'SET_MODE':
      return { ...state, mode: action.payload };
    case 'SET_QUICK_OPTIONS':
      return { ...state, quickOptions: { ...state.quickOptions, ...action.payload } };
    case 'SET_ADVANCED_OPTIONS':
      return { ...state, advancedOptions: { ...state.advancedOptions, ...action.payload } };
    case 'SET_ORIGINAL_SUBTITLES': {
      // Calculate optimal batch size based on average subtitle length
      const subs = action.payload.subtitles;
      const totalChars = subs.reduce((sum, s) => sum + s.text.length, 0);
      const avgLen = subs.length > 0 ? totalChars / subs.length : 30;
      const optimal = Math.max(10, Math.min(200, Math.floor(3000 / avgLen)));
      return {
        ...state,
        originalSubtitles: subs,
        fileName: action.payload.fileName,
        translatedSubtitles: [],
        translationStatus: 'idle',
        optimalBatchSize: optimal,
      };
    }
    case 'SET_TRANSLATION_STATUS':
      return { ...state, translationStatus: action.payload };
    case 'SET_TRANSLATION_PROGRESS':
      return { ...state, translationProgress: action.payload };
    case 'SET_TRANSLATED_SUBTITLES':
      return { ...state, translatedSubtitles: action.payload, translationStatus: 'done' };
    case 'UPDATE_TRANSLATED_SUBTITLE': {
      const updated = state.translatedSubtitles.map((s) =>
        s.id === action.payload.id ? { ...s, ...action.payload.changes } : s
      );
      return { ...state, translatedSubtitles: updated };
    }
    case 'BATCH_UPDATE_TRANSLATED_SUBTITLES': {
      const updatesMap = new Map();
      action.payload.forEach((u) => updatesMap.set(u.id, u.changes));
      const updated = state.translatedSubtitles.map((s) => {
        const changes = updatesMap.get(s.id);
        return changes ? { ...s, ...changes } : s;
      });
      return { ...state, translatedSubtitles: updated };
    }
    case 'SET_ERROR':
      return { ...state, translationStatus: 'error', errorMessage: action.payload };
    case 'RESET':
      return { ...defaultState, apiKey: state.apiKey };
    default:
      return state;
  }
}

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);
  const saveTimerRef = useRef(null);

  useEffect(() => {
    // Debounce localStorage writes so rapid dispatches (e.g. batch progress
    // updates) don't trigger a JSON.stringify of the full state on every tick.
    // 300 ms is imperceptible to the user but prevents the navigation-blocking
    // synchronous write that caused the delay after 100%.
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => saveState(state), 300);
    return () => clearTimeout(saveTimerRef.current);
  }, [state]);

  return <AppContext.Provider value={{ state, dispatch }}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
