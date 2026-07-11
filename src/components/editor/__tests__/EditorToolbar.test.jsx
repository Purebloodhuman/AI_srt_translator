import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import EditorToolbar from '../EditorToolbar';
import * as AppContextModule from '../../../context/AppContext';
import * as srtSerializer from '../../../utils/srtSerializer';
import * as toast from 'react-hot-toast';

vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  }
}));

vi.mock('../../../utils/srtSerializer', () => ({
  serializeSRT: vi.fn(),
  downloadSRT: vi.fn(),
}));

const wrapper = ({ children }) => <BrowserRouter>{children}</BrowserRouter>;

describe('EditorToolbar', () => {
  let mockDispatch;
  
  beforeEach(() => {
    mockDispatch = vi.fn();
    vi.spyOn(AppContextModule, 'useApp').mockImplementation(() => ({
      state: {
        fileName: 'test.srt',
        translatedSubtitles: [
          { id: 1, startTime: '00:00:01,000', endTime: '00:00:02,000', text: 'T1' },
          { id: 2, startTime: '00:00:03,000', endTime: '00:00:04,000', text: 'T2' }
        ],
        originalSubtitles: [
          { id: 1, startTime: '00:00:01,000', endTime: '00:00:02,000', text: 'E1' },
          { id: 2, startTime: '00:00:03,000', endTime: '00:00:04,000', text: 'E2' }
        ]
      },
      dispatch: mockDispatch,
    }));
  });

  it('renders correctly', () => {
    render(<EditorToolbar searchQuery="" onSearch={() => {}} replaceQuery="" onReplaceChange={() => {}} onReplaceAll={() => {}} showPreview={false} setShowPreview={() => {}} />, { wrapper });
    expect(screen.getByPlaceholderText('Search subtitles...')).toBeInTheDocument();
  });

  it('opens and closes the shift timestamps panel and applies shift', () => {
    render(<EditorToolbar searchQuery="" onSearch={() => {}} replaceQuery="" onReplaceChange={() => {}} onReplaceAll={() => {}} showPreview={false} setShowPreview={() => {}} />, { wrapper });
    
    // Panel should not be open
    expect(screen.queryByText(/Shift all .* subtitles/)).not.toBeInTheDocument();
    
    // Click toggle
    const toggleBtn = screen.getByText('Shift Timestamps').closest('button');
    fireEvent.click(toggleBtn);
    
    // Panel should be open
    expect(screen.getByText(/Shift all .* subtitles/)).toBeInTheDocument();

    // Type in offset
    const offsetInput = screen.getByPlaceholderText('e.g. -1.5 or +2');
    fireEvent.change(offsetInput, { target: { value: '1' } });
    
    // Apply shift
    const applyBtn = screen.getByText('Apply').closest('button');
    fireEvent.click(applyBtn);
    
    expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({
      type: 'BATCH_UPDATE_TRANSLATED_SUBTITLES'
    }));
  });

  it('downloads MM and EN subtitles', () => {
    render(<EditorToolbar searchQuery="" onSearch={() => {}} replaceQuery="" onReplaceChange={() => {}} onReplaceAll={() => {}} showPreview={false} setShowPreview={() => {}} />, { wrapper });
    
    // Download MM
    const downloadMMBtn = screen.getByText('Download').closest('button');
    fireEvent.click(downloadMMBtn);
    expect(srtSerializer.downloadSRT).toHaveBeenCalled();
    
    // Open dropdown for EN
    const downloadSpan = screen.getByText('Download');
    const downloadMMBtn2 = downloadSpan.closest('button');
    const dropdownBtn = downloadMMBtn2.nextElementSibling;
    fireEvent.click(dropdownBtn);
    
    const downloadENBtn = screen.getByText('Original (EN)');
    fireEvent.click(downloadENBtn);
    expect(srtSerializer.downloadSRT).toHaveBeenCalledTimes(2);
  });
});
