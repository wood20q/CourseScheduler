import { useEffect, useState } from 'react';
import {
  migrateSchedule,
  formatSnapshotOwner,
  normalizeStudentName
} from '../utils/scheduleMigration';

const DEFAULT_STUDENT_NAME = 'Chad Quick';
const STUDENT_NAME_STORAGE_KEY = 'course_scheduler_student_name';

export function useScheduleSharing(schedule, setSchedule) {
  const [studentName, setStudentName] = useState(() => {
    try {
      const savedName = localStorage.getItem(STUDENT_NAME_STORAGE_KEY);
      return savedName !== null ? savedName : DEFAULT_STUDENT_NAME;
    } catch {
      return DEFAULT_STUDENT_NAME;
    }
  });

  const [readOnlySnapshot, setReadOnlySnapshot] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(STUDENT_NAME_STORAGE_KEY, studentName);
    } catch (e) {
      console.error('Failed to save studentName to localStorage:', e);
    }
  }, [studentName]);

  const isReadOnly = Boolean(readOnlySnapshot);
  const displayedSchedule = readOnlySnapshot ? readOnlySnapshot.schedule : schedule;
  const displayedStudentName = readOnlySnapshot
    ? formatSnapshotOwner(readOnlySnapshot.studentName)
    : studentName;
  const exportStudentName = readOnlySnapshot ? readOnlySnapshot.studentName : studentName;

  const whenEditable = (fn) => (...args) => {
    if (isReadOnly) return;
    return fn(...args);
  };

  const handleImportSnapshot = (snapshot) => {
    if (!snapshot) return;
    setSchedule(migrateSchedule(snapshot.schedule));
    const cleanName = normalizeStudentName(snapshot.studentName);
    if (cleanName) {
      setStudentName(cleanName);
    }
    setReadOnlySnapshot(null);
  };

  const handleAdoptReadOnlySnapshot = () => {
    handleImportSnapshot(readOnlySnapshot);
  };

  return {
    studentName,
    setStudentName,
    readOnlySnapshot,
    setReadOnlySnapshot,
    isReadOnly,
    displayedSchedule,
    displayedStudentName,
    exportStudentName,
    whenEditable,
    handleImportSnapshot,
    handleAdoptReadOnlySnapshot
  };
}
