import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ImportExportDialog from '../components/ImportExportDialog';
import { createEmptySchedule } from '../utils/scheduleMigration';

describe('ImportExportDialog - Schedule Snapshot & Read-Only Flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('exports a Schedule Snapshot containing schemaVersion, exportedAt, and studentName', async () => {
    const schedule = createEmptySchedule();
    schedule.years[0][0] = [{ code: 'CS120', name: 'Intro to Python', credits: 1 }];

    let capturedBlob = null;
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn((blob) => {
      capturedBlob = blob;
      return 'blob:mock-url';
    });
    URL.revokeObjectURL = vi.fn();

    render(
      <ImportExportDialog
        snapshot={{ schedule, studentName: 'Taylor Swift' }}
        onClose={vi.fn()}
        onImportSchedule={vi.fn()}
        onViewReadOnly={vi.fn()}
        onResetSchedule={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /download schedule/i }));

    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    const text = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsText(capturedBlob);
    });
    const parsed = JSON.parse(text);

    expect(parsed.schemaVersion).toBe(2);
    expect(typeof parsed.exportedAt).toBe('string');
    expect(parsed.studentName).toBe('Taylor Swift');
    expect(parsed.years[0][0][0].code).toBe('CS120');

    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  it('offers View Read-Only and Import as My Schedule when a valid snapshot is selected', async () => {
    const currentSchedule = createEmptySchedule();
    const sharedSchedule = createEmptySchedule();
    sharedSchedule.years[0][0] = [{ code: 'CS120', name: 'Intro to Python', credits: 1 }];
    const snapshotPayload = {
      schemaVersion: 1,
      exportedAt: '2026-11-30T20:00:00.000Z',
      studentName: 'Jordan Lee',
      ...sharedSchedule
    };

    const onViewReadOnly = vi.fn();
    const onImportSchedule = vi.fn();
    const onClose = vi.fn();

    render(
      <ImportExportDialog
        snapshot={{ schedule: currentSchedule, studentName: 'Taylor Swift' }}
        onClose={onClose}
        onImportSchedule={onImportSchedule}
        onViewReadOnly={onViewReadOnly}
        onResetSchedule={vi.fn()}
      />
    );

    const fileInput = document.getElementById('scheduleFileInput');
    const file = new File([JSON.stringify(snapshotPayload)], 'Jordan_Lee_Schedule.json', {
      type: 'application/json'
    });

    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(await screen.findByText(/Jordan Lee/i)).toBeInTheDocument();
    const viewReadOnlyBtn = screen.getByRole('button', { name: /view read-only/i });
    expect(screen.getByRole('button', { name: /import as my schedule/i })).toBeInTheDocument();

    fireEvent.click(viewReadOnlyBtn);
    expect(onViewReadOnly).toHaveBeenCalledTimes(1);
    expect(onViewReadOnly.mock.calls[0][0].studentName).toBe('Jordan Lee');
    expect(onViewReadOnly.mock.calls[0][0].schedule.years[0][0][0].code).toBe('CS120');
    expect(onImportSchedule).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);

    // Re-open or test Import as My Schedule on another selection
    fireEvent.change(fileInput, { target: { files: [file] } });
    fireEvent.click(await screen.findByRole('button', { name: /import as my schedule/i }));
    expect(onImportSchedule).toHaveBeenCalledTimes(1);
    expect(onImportSchedule.mock.calls[0][0].studentName).toBe('Jordan Lee');
    expect(onImportSchedule.mock.calls[0][0].schedule.years[0][0][0].code).toBe('CS120');
  });
});
