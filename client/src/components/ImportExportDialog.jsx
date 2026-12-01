import { useState } from "react";
import { validateSchedule, createScheduleSnapshot, parseScheduleSnapshot } from "../utils/scheduleMigration";

function getCoursesCount(sched) {
    if (!sched) return 0;
    if (Array.isArray(sched)) return sched.flat(2).length;
    return (sched.transferCourses || []).length + (sched.years || []).flat(2).length;
}

function ImportExportDialog({
    schedule,
    studentName = "Student",
    isReadOnly = false,
    onClose,
    onImportSchedule,
    onViewReadOnly,
    onResetSchedule
}) {
    const [pendingSnapshot, setPendingSnapshot] = useState(null);
    const [selectedFileName, setSelectedFileName] = useState('');
    const [error, setError] = useState(null);
    const [isConfirmingReset, setIsConfirmingReset] = useState(false);

    const currentCourseCount = getCoursesCount(schedule);
    const newCourseCount = pendingSnapshot ? getCoursesCount(pendingSnapshot.schedule) : 0;

    const handleExport = () => {
        const snapshot = createScheduleSnapshot(schedule, studentName);
        const jsonString = JSON.stringify(snapshot, null, 2);
        const blob = new Blob([jsonString], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        const formattedName = (studentName || "Student").trim().replace(/[^a-zA-Z0-9_-]/g, "_");
        const dateStr = new Date().toISOString().slice(0, 10);
        link.download = `${formattedName}_Schedule_${dateStr}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handleFileSelect = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setSelectedFileName(file.name);
        setError(null);
        setIsConfirmingReset(false);

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const parsed = JSON.parse(event.target.result);
                const validationError = validateSchedule(parsed);
                if (validationError) {
                    setError(validationError);
                    setPendingSnapshot(null);
                } else {
                    setPendingSnapshot(parseScheduleSnapshot(parsed));
                    setError(null);
                }
            } catch {
                setError("Failed to parse JSON file. Please ensure it is a valid .json file.");
                setPendingSnapshot(null);
            }
        };

        reader.onerror = () => {
            setError("Could not read the selected file.");
            setPendingSnapshot(null);
        };

        reader.readAsText(file);
        // Reset file input value so re-uploading the same file triggers onChange
        e.target.value = '';
    };

    const handleViewReadOnly = () => {
        if (!pendingSnapshot) return;
        if (onViewReadOnly) {
            onViewReadOnly(pendingSnapshot);
        }
        onClose();
    };

    const handleConfirmImport = () => {
        if (!pendingSnapshot) return;
        onImportSchedule(pendingSnapshot.schedule, pendingSnapshot.studentName);
        onClose();
    };

    const handleCancelImport = () => {
        setPendingSnapshot(null);
        setSelectedFileName('');
        setError(null);
    };

    const handleConfirmReset = () => {
        if (onResetSchedule) {
            onResetSchedule();
        }
        setIsConfirmingReset(false);
        onClose();
    };

    return (
        <div className="dialogOverlay" onClick={onClose}>
            <div className="dialogWrapper" onClick={(e) => e.stopPropagation()}>
                <h2>Schedule Management</h2>

                {/* Export Section */}
                <div className="ioSection">
                    <h3 className="dialogSubheading">Export Schedule</h3>
                    <p className="ioDescription">
                        Save a backup of your complete degree plan (including pre-college transfer credits and 4-year schedule) as a JSON file to your computer.
                    </p>
                    <button type="button" className="btn-submit" onClick={handleExport}>
                        Download Schedule (.json)
                    </button>
                </div>

                <hr className="dialogDivider" />

                {/* Import Section */}
                <div className="ioSection">
                    <h3 className="dialogSubheading">Import Schedule</h3>
                    <p className="ioDescription">
                        Load a previously exported degree plan (supporting transfer credits and 4-year schedules) from a JSON file.
                    </p>

                    <div className="fileInputWrapper">
                        <input
                            type="file"
                            id="scheduleFileInput"
                            accept=".json,application/json"
                            style={{ display: "none" }}
                            onChange={handleFileSelect}
                        />
                        <label htmlFor="scheduleFileInput" className="btn-file-select">
                            Choose Schedule File (.json)
                        </label>
                        {selectedFileName && (
                            <span className="selectedFileName">{selectedFileName}</span>
                        )}
                    </div>

                    {error && (
                        <div className="importErrorBox">
                            <p>{error}</p>
                        </div>
                    )}

                    {pendingSnapshot && (
                        <div className="importWarningBox">
                            <p className="importWarningText">
                                <strong>Schedule Snapshot:</strong> {pendingSnapshot.studentName || "Shared Schedule"} ({newCourseCount} {newCourseCount === 1 ? 'course' : 'courses'}). View it read-only without affecting your saved schedule ({currentCourseCount} {currentCourseCount === 1 ? 'course' : 'courses'}), or import it to replace your active schedule.
                            </p>
                            <div className="importWarningButtons">
                                {onViewReadOnly && (
                                    <button
                                        type="button"
                                        className="btn-submit"
                                        onClick={handleViewReadOnly}
                                    >
                                        View Read-Only
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="btn-confirm-import"
                                    onClick={handleConfirmImport}
                                >
                                    Import as My Schedule
                                </button>
                                <button
                                    type="button"
                                    className="btn-cancel-import"
                                    onClick={handleCancelImport}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                <hr className="dialogDivider" />

                {/* Reset Section */}
                <div className="ioSection">
                    <h3 className="dialogSubheading">Reset Schedule</h3>
                    <p className="ioDescription">
                        Clear all courses from transfer credits and all academic terms in your schedule. This action cannot be undone unless you have exported a backup.
                    </p>

                    {!isConfirmingReset ? (
                        <button
                            type="button"
                            className="btn-danger"
                            disabled={isReadOnly || currentCourseCount === 0}
                            onClick={() => {
                                setPendingSnapshot(null);
                                setError(null);
                                setIsConfirmingReset(true);
                            }}
                        >
                            {isReadOnly
                                ? "Disabled in Read-Only Mode"
                                : currentCourseCount === 0
                                    ? "Schedule Is Already Empty"
                                    : "Clear Entire Schedule"}
                        </button>
                    ) : (
                        <div className="deleteConfirmBox">
                            <p>
                                Are you sure you want to remove all {currentCourseCount} {currentCourseCount === 1 ? 'course' : 'courses'} from your schedule?
                            </p>
                            <div className="deleteConfirmButtons">
                                <button
                                    type="button"
                                    className="btn-confirm-delete"
                                    onClick={handleConfirmReset}
                                >
                                    Yes, Clear Schedule
                                </button>
                                <button
                                    type="button"
                                    className="btn-cancel-delete"
                                    onClick={() => setIsConfirmingReset(false)}
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                <div className="formGroup buttons">
                    <button type="button" className="btn-close" onClick={onClose}>
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}

export default ImportExportDialog;
