import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AppProvider, useApp } from '../AppContext';
import { useEffect } from 'react';

const TestComponent = ({ actionCallback }) => {
  const { state, dispatch } = useApp();
  
  useEffect(() => {
    if (actionCallback) {
      actionCallback(dispatch);
    }
  }, [dispatch, actionCallback]);

  return <div data-testid="state">{JSON.stringify(state)}</div>;
};

describe('AppContext', () => {
  it('should provide default state', () => {
    render(
      <AppProvider>
        <TestComponent />
      </AppProvider>
    );
    const stateStr = screen.getByTestId('state').textContent;
    const state = JSON.parse(stateStr);
    expect(state.apiKey).toBe('');
    expect(state.mode).toBe('quick');
    expect(state.translationStatus).toBe('idle');
  });

  it('should update apiKey on SET_API_KEY', () => {
    render(
      <AppProvider>
        <TestComponent
          actionCallback={(dispatch) => {
            dispatch({ type: 'SET_API_KEY', payload: 'test-key' });
          }}
        />
      </AppProvider>
    );
    const state = JSON.parse(screen.getByTestId('state').textContent);
    expect(state.apiKey).toBe('test-key');
  });

  it('should set original subtitles', () => {
    render(
      <AppProvider>
        <TestComponent
          actionCallback={(dispatch) => {
            dispatch({
              type: 'SET_ORIGINAL_SUBTITLES',
              payload: { subtitles: [{ id: 1, text: 'Hello' }], fileName: 'test.srt' }
            });
          }}
        />
      </AppProvider>
    );
    const state = JSON.parse(screen.getByTestId('state').textContent);
    expect(state.originalSubtitles).toHaveLength(1);
    expect(state.fileName).toBe('test.srt');
  });
  
  it('should handle ADD_SUBTITLE_ABOVE', () => {
    render(
      <AppProvider>
        <TestComponent
          actionCallback={(dispatch) => {
            dispatch({
              type: 'SET_ORIGINAL_SUBTITLES',
              payload: { subtitles: [{ id: 1, startTime: '00:00:03,000', endTime: '00:00:05,000', text: 'Hello' }], fileName: 'test.srt' }
            });
            dispatch({
              type: 'SET_TRANSLATED_SUBTITLES',
              payload: [{ id: 1, startTime: '00:00:03,000', endTime: '00:00:05,000', text: 'Mingalaba' }]
            });
            dispatch({ type: 'ADD_SUBTITLE_ABOVE', payload: 1 });
          }}
        />
      </AppProvider>
    );
    const state = JSON.parse(screen.getByTestId('state').textContent);
    expect(state.originalSubtitles).toHaveLength(2);
    expect(state.translatedSubtitles).toHaveLength(2);
    // The new one is added before id 1
    expect(state.originalSubtitles[0].startTime).toBe('00:00:01,000');
    expect(state.originalSubtitles[0].endTime).toBe('00:00:03,000');
  });
});
