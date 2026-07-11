import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import DropZone from '../DropZone';
import * as AppContextModule from '../../../context/AppContext';
import * as toast from 'react-hot-toast';

vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  }
}));

describe('DropZone', () => {
  let mockDispatch;
  
  beforeEach(() => {
    mockDispatch = vi.fn();
    vi.spyOn(AppContextModule, 'useApp').mockImplementation(() => ({
      state: { originalSubtitles: [], fileName: '' },
      dispatch: mockDispatch,
    }));
  });

  it('renders the upload area correctly', () => {
    render(<DropZone />);
    expect(screen.getByText(/Drop your SRT file here/i)).toBeInTheDocument();
  });

  it('shows selected file name when loaded', () => {
    vi.spyOn(AppContextModule, 'useApp').mockImplementation(() => ({
      state: { originalSubtitles: [{ id: 1, text: 'Hello' }], fileName: 'movie.srt' },
      dispatch: mockDispatch,
    }));
    
    render(<DropZone />);
    expect(screen.getByText('movie.srt')).toBeInTheDocument();
    expect(screen.getByText(/1 subtitles loaded/i)).toBeInTheDocument();
  });

  it('clears file when remove button is clicked', () => {
    vi.spyOn(AppContextModule, 'useApp').mockImplementation(() => ({
      state: { originalSubtitles: [{ id: 1, text: 'Hello' }], fileName: 'movie.srt' },
      dispatch: mockDispatch,
    }));
    
    render(<DropZone />);
    const removeBtn = screen.getByText(/Remove file/i);
    fireEvent.click(removeBtn);
    
    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'SET_ORIGINAL_SUBTITLES',
      payload: { subtitles: [], fileName: '' }
    });
  });
});
