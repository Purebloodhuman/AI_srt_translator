import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useTranslation } from '../useTranslation';
import * as AppContextModule from '../../context/AppContext';
import * as geminiClient from '../../utils/geminiClient';
import { BrowserRouter } from 'react-router-dom';

vi.mock('../../utils/geminiClient', () => ({
  translateSubtitles: vi.fn(),
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('useTranslation', () => {
  let mockDispatch;
  let mockState;

  beforeEach(() => {
    mockDispatch = vi.fn();
    mockState = {
      apiKey: 'test-key',
      originalSubtitles: [{ id: 1, text: 'Hello' }],
      mode: 'quick',
      quickOptions: { enableCache: true },
      additionalApiKeys: [],
    };

    vi.spyOn(AppContextModule, 'useApp').mockImplementation(() => ({
      state: mockState,
      dispatch: mockDispatch,
    }));
    
    vi.clearAllMocks();
  });

  it('should navigate and dispatch correct actions on startTranslation', async () => {
    geminiClient.translateSubtitles.mockResolvedValue([{ id: 1, text: 'Mingalaba' }]);

    const { result } = renderHook(() => useTranslation(), {
      wrapper: ({ children }) => <BrowserRouter>{children}</BrowserRouter>,
    });

    await act(async () => {
      await result.current.startTranslation();
    });

    // It should set status to translating
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'SET_TRANSLATION_STATUS', payload: 'translating' });
    expect(mockNavigate).toHaveBeenCalledWith('/translating');
    
    // It should call geminiClient
    expect(geminiClient.translateSubtitles).toHaveBeenCalled();
    
    // It should set translated subtitles and navigate to editor
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'SET_TRANSLATED_SUBTITLES',
      payload: [{ id: 1, text: 'Mingalaba' }]
    });
    expect(mockNavigate).toHaveBeenCalledWith('/editor');
  });

  it('should handle cancelTranslation correctly', () => {
    const { result } = renderHook(() => useTranslation(), {
      wrapper: ({ children }) => <BrowserRouter>{children}</BrowserRouter>,
    });

    act(() => {
      result.current.cancelTranslation();
    });

    expect(mockDispatch).toHaveBeenCalledWith({ type: 'SET_TRANSLATION_STATUS', payload: 'idle' });
    expect(mockNavigate).toHaveBeenCalledWith('/');
  });

  it('should handle translation errors', async () => {
    geminiClient.translateSubtitles.mockRejectedValue(new Error('API Error'));

    const { result } = renderHook(() => useTranslation(), {
      wrapper: ({ children }) => <BrowserRouter>{children}</BrowserRouter>,
    });

    await act(async () => {
      await result.current.startTranslation();
    });

    expect(mockDispatch).toHaveBeenCalledWith({ type: 'SET_ERROR', payload: 'API Error' });
  });
});
