export interface ReminderPreferences {
  enabled: boolean;
  hour: number;
  minute: number;
  notificationId: string | null;
}

export interface ReminderTimePreset {
  id: string;
  label: string;
  hour: number;
  minute: number;
}

export interface ReminderActionResult {
  preferences: ReminderPreferences;
  permissionDenied: boolean;
  message: string;
}

export const REMINDER_TIME_PRESETS: readonly ReminderTimePreset[] = [
  { id: '08:00', label: '08:00', hour: 8, minute: 0 },
  { id: '12:00', label: '12:00', hour: 12, minute: 0 },
  { id: '19:00', label: '19:00', hour: 19, minute: 0 },
  { id: '21:00', label: '21:00', hour: 21, minute: 0 },
] as const;

export const DEFAULT_REMINDER_PREFERENCES: ReminderPreferences = {
  enabled: false,
  hour: 19,
  minute: 0,
  notificationId: null,
};
