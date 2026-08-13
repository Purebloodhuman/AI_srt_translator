/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useReducer, useRef } from 'react';
import { QUICK_MODE_MODEL } from '../config/models';
import { timeToMs, msToTime } from '../utils/srtParser';

const STORAGE_KEY = 'srt_translator_state_v1';

const defaultState = {
  apiKey: '',
  additionalApiKeys: [],   // extra keys for parallel translation (optional)
  targetLanguage: 'Myanmar (Burmese)',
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
    case 'SET_TARGET_LANGUAGE':
      return { ...state, targetLanguage: action.payload };
    case 'SET_MODE':
      return { ...state, mode: action.payload };
    case 'SET_QUICK_OPTIONS':
      return { ...state, quickOptions: { ...state.quickOptions, ...action.payload } };
    case 'SET_ADVANCED_OPTIONS':
      return { ...state, advancedOptions: { ...state.advancedOptions, ...action.payload } };
    case 'SET_ORIGINAL_SUBTITLES': {
      const subs = action.payload.subtitles;
      return {
        ...state,
        originalSubtitles: subs,
        fileName: action.payload.fileName,
        translatedSubtitles: [],
        translationStatus: 'idle',
      };
    }
    case 'SET_TRANSLATION_STATUS':
      return { ...state, translationStatus: action.payload };
    case 'SET_TRANSLATION_PROGRESS':
      return { ...state, translationProgress: action.payload };
    case 'SET_TRANSLATED_SUBTITLES':
      return { ...state, translatedSubtitles: action.payload, translationStatus: 'done' };
    case 'UPDATE_ORIGINAL_SUBTITLE': {
      const updated = state.originalSubtitles.map((s) =>
        s.id === action.payload.id ? { ...s, ...action.payload.changes } : s
      );
      return { ...state, originalSubtitles: updated };
    }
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
    case 'BATCH_UPDATE_ORIGINAL_SUBTITLES': {
      const updatesMap = new Map();
      action.payload.forEach((u) => updatesMap.set(u.id, u.changes));
      const updated = state.originalSubtitles.map((s) => {
        const changes = updatesMap.get(s.id);
        return changes ? { ...s, ...changes } : s;
      });
      return { ...state, originalSubtitles: updated };
    }
    case 'ADD_SUBTITLE_ABOVE': {
      const idToFind = action.payload;
      const origIndex = state.originalSubtitles.findIndex(s => s.id === idToFind);
      const transIndex = state.translatedSubtitles.findIndex(s => s.id === idToFind);
      
      if (origIndex === -1 || transIndex === -1) return state;

      const currentOrig = state.originalSubtitles[origIndex];
      const endMs = timeToMs(currentOrig.startTime);
      const startMs = Math.max(0, endMs - 2000);
      
      const uniqueId = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const newSub = {
        id: uniqueId,
        startTime: msToTime(startMs),
        endTime: msToTime(endMs),
        text: ''
      };

      const newOrigList = [...state.originalSubtitles];
      newOrigList.splice(origIndex, 0, { ...newSub });
      
      const newTransList = [...state.translatedSubtitles];
      newTransList.splice(transIndex, 0, { ...newSub });

      return {
        ...state,
        originalSubtitles: newOrigList,
        translatedSubtitles: newTransList
      };
    }
    case 'ADD_SUBTITLE_BELOW': {
      const idToFind = action.payload;
      const origIndex = state.originalSubtitles.findIndex(s => s.id === idToFind);
      const transIndex = state.translatedSubtitles.findIndex(s => s.id === idToFind);
      
      if (origIndex === -1 || transIndex === -1) return state;

      const currentOrig = state.originalSubtitles[origIndex];
      const startMs = timeToMs(currentOrig.endTime);
      const endMs = startMs + 2000;
      
      const uniqueId = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      const newSub = {
        id: uniqueId,
        startTime: msToTime(startMs),
        endTime: msToTime(endMs),
        text: ''
      };

      const newOrigList = [...state.originalSubtitles];
      newOrigList.splice(origIndex + 1, 0, { ...newSub });
      
      const newTransList = [...state.translatedSubtitles];
      newTransList.splice(transIndex + 1, 0, { ...newSub });

      return {
        ...state,
        originalSubtitles: newOrigList,
        translatedSubtitles: newTransList
      };
    }
    case 'DELETE_SUBTITLE': {
      const idToDelete = action.payload;
      const newOrigList = state.originalSubtitles.filter(s => s.id !== idToDelete);
      const newTransList = state.translatedSubtitles.filter(s => s.id !== idToDelete);
      
      return {
        ...state,
        originalSubtitles: newOrigList,
        translatedSubtitles: newTransList
      };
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
