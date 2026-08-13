import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SubtitleRow from '../SubtitleRow';
import * as AppContextModule from '../../../context/AppContext';

describe('SubtitleRow', () => {
  let mockDispatch;

  beforeEach(() => {
    mockDispatch = vi.fn();
    vi.spyOn(AppContextModule, 'useApp').mockImplementation(() => ({
      state: {},
      dispatch: mockDispatch,
    }));
  });

  const englishSub = { id: 1, startTime: '00:00:01,000', endTime: '00:00:02,000', text: 'Hello' };
  const myanmarSub = { id: 1, startTime: '00:00:01,000', endTime: '00:00:02,000', text: 'Mingalaba' };

  it('renders the subtitle block correctly', () => {
    render(<SubtitleRow originalSub={englishSub} translatedSub={myanmarSub} blockNumber={1} index={0} />);
    
    // We can't rely just on text because textareas use 'value' attribute
    expect(screen.getByDisplayValue('Hello')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Mingalaba')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument(); // blockNumber
  });

  it('dispatches UPDATE_TRANSLATED_SUBTITLE when changing myanmar text', () => {
    render(<SubtitleRow originalSub={englishSub} translatedSub={myanmarSub} blockNumber={1} index={0} />);
    
    const textareas = screen.getAllByRole('textbox');
    // textareas[0] is English, textareas[1] is Myanmar
    fireEvent.change(textareas[1], { target: { value: 'New text' } });
    
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'UPDATE_TRANSLATED_SUBTITLE',
      payload: { id: 1, changes: { text: 'New text' } }
    });
  });

  it('dispatches UPDATE_ORIGINAL_SUBTITLE when changing english text', () => {
    render(<SubtitleRow originalSub={englishSub} translatedSub={myanmarSub} blockNumber={1} index={0} />);
    
    const textareas = screen.getAllByRole('textbox');
    fireEvent.change(textareas[0], { target: { value: 'New EN text' } });
    
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'UPDATE_ORIGINAL_SUBTITLE',
      payload: { id: 1, changes: { text: 'New EN text' } }
    });
  });

  it('dispatches ADD_SUBTITLE_ABOVE when clicking add above button', () => {
    render(<SubtitleRow originalSub={englishSub} translatedSub={myanmarSub} blockNumber={1} index={0} />);
    
    const addAboveBtn = screen.getByTitle('Add empty subtitle above');
    fireEvent.click(addAboveBtn);
    
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'ADD_SUBTITLE_ABOVE', payload: 1 });
  });

  it('dispatches ADD_SUBTITLE_BELOW when clicking add below button', () => {
    render(<SubtitleRow originalSub={englishSub} translatedSub={myanmarSub} blockNumber={1} index={0} />);
    
    const addBelowBtn = screen.getByTitle('Add empty subtitle below');
    fireEvent.click(addBelowBtn);
    
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'ADD_SUBTITLE_BELOW', payload: 1 });
  });

  it('dispatches DELETE_SUBTITLE when clicking delete button', () => {
    // Mock window.confirm
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    
    render(<SubtitleRow originalSub={englishSub} translatedSub={myanmarSub} blockNumber={1} index={0} />);
    
    const deleteBtn = screen.getByTitle('Delete subtitle');
    fireEvent.click(deleteBtn);
    
    expect(mockDispatch).toHaveBeenCalledWith({ type: 'DELETE_SUBTITLE', payload: 1 });
  });
});
