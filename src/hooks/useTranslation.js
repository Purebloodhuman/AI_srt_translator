import { useRef, useCallback, startTransition } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { translateSubtitles } from '../utils/geminiClient';
import { cleanSubtitles } from '../utils/textCleaner';
import { QUICK_MODE_MODEL } from '../config/models';

export function useTranslation() {
  const { state, dispatch } = useApp();
  const navigate = useNavigate();
  const cancelTokenRef = useRef({ cancelled: false });

  const startTranslation = useCallback(async () => {
    const { apiKey, additionalApiKeys, mode, quickOptions, advancedOptions, originalSubtitles } = state;

    if (!apiKey || !originalSubtitles.length) return;

    // Collect all non-empty unique API keys
    const allKeys = [apiKey, ...(additionalApiKeys ?? [])]
      .map((k) => k.trim())
      .filter(Boolean)
      .filter((k, i, arr) => arr.indexOf(k) === i); // dedupe

    // Reset cancel token
    cancelTokenRef.current = { cancelled: false };

    // Determine settings based on mode
    const isQuick = mode === 'quick';
    // The maxBatchChars constraint will do the heavy lifting for batching.
    // We set a high fallback line limit (200) to prevent context windows from getting too massive.
    const batchSize = 200;
    const rpm = isQuick ? 15 : advancedOptions.rpm;
    const concurrency = isQuick ? 5 : advancedOptions.concurrency;
    const modelName = isQuick ? QUICK_MODE_MODEL : advancedOptions.model;
    const enableCache = isQuick ? (quickOptions.enableCache ?? true) : (advancedOptions.enableCache ?? true);
    const maxBatchChars = isQuick ? 3000 : (advancedOptions.maxBatchChars ?? 3000);

    // Pre-process subtitles based on active mode options
    const currentOptions = isQuick ? quickOptions : advancedOptions;
    const subtitlesToTranslate = cleanSubtitles(originalSubtitles, currentOptions);

    // flushSync ensures state is committed to context BEFORE navigate fires.
    // Without this, TranslatePage mounts with stale 'idle' status and bounces back to '/'.
    flushSync(() => {
      dispatch({ type: 'SET_TRANSLATION_STATUS', payload: 'translating' });
      dispatch({
        type: 'SET_TRANSLATION_PROGRESS',
        payload: { completed: 0, total: 0, latestText: '' },
      });
    });

    navigate('/translating');

    try {
      const translated = await translateSubtitles({
        subtitles: subtitlesToTranslate,
        apiKeys: allKeys,
        modelName,
        batchSize,
        concurrency,
        rpm,
        enableCache,
        maxBatchChars,
        onProgress: (progress) => {
          dispatch({ type: 'SET_TRANSLATION_PROGRESS', payload: progress });
        },
        cancelToken: cancelTokenRef.current,
        targetLanguage: state.targetLanguage,
      });

      if (!cancelTokenRef.current.cancelled) {
        // Navigate first — the page transition is instant.
        // Then dispatch the subtitle data as a low-priority update so React
        // doesn't block the navigation for the localStorage write.
        navigate('/editor');
        startTransition(() => {
          dispatch({ type: 'SET_TRANSLATED_SUBTITLES', payload: translated });
        });
      }
    } catch (err) {
      // Only report an error if the translation wasn't intentionally cancelled.
      // Cancellation throws 'Cancelled' from translateBatchWithRetry — we must
      // not overwrite the 'idle' status that cancelTranslation already set.
      if (!cancelTokenRef.current.cancelled) {
        dispatch({ type: 'SET_ERROR', payload: err.message || 'Translation failed.' });
      }
    }
  }, [state, dispatch, navigate]);

  const cancelTranslation = useCallback(() => {
    cancelTokenRef.current.cancelled = true;
    dispatch({ type: 'SET_TRANSLATION_STATUS', payload: 'idle' });
    navigate('/');
  }, [dispatch, navigate]);

  return { startTranslation, cancelTranslation };
}
