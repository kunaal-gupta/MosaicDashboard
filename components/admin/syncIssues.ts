// Keep the UI and backend tests on the same browser-safe implementation.
export {
  previewIssues,
  syncResolution,
  syncPlanId,
  syncInteriorId
} from '../../backend/shared/syncIssues.js';
export type { SyncIssue } from '../../backend/shared/syncIssues.js';
