import type { SyncChoice, SyncPreview } from '../services/base44SyncModel.js';

export function syncResolution(message: string): string {
  if (/no interior galleries or valid model details/i.test(message))
    return 'Deselect this floor plan to continue with the others, or add gallery photos, a valid price, PDF or tour in NHE, then fetch a new comparison.';
  if (/interior name is missing/i.test(message))
    return 'Enter an interior name, or deselect this interior if it should not be imported. Update the comparison afterward.';
  if (/duplicate interior names/i.test(message))
    return 'Give the selected interiors unique names or deselect duplicate groups, then update the comparison.';
  if (/multiple Radar interiors/i.test(message))
    return 'Resolve duplicate interior names in Admin → Floor Plans, then fetch a new comparison.';
  if (/multiple Radar floor plans|no longer exists/i.test(message))
    return 'Choose the correct Radar floor plan in the matching dropdown, then update the comparison.';
  if (/not recognized|not a recognized|normalization/i.test(message))
    return 'Correct the name or gallery structure in NHE and fetch again, or deselect the affected plan or interior.';
  if (/budget|500 photos/i.test(message))
    return 'Select fewer plans or photos and recheck the comparison. Existing photos are preserved.';
  if (/expired|changed after preview|refresh|after preview/i.test(message))
    return 'Fetch a new comparison, review the updated matches, and try syncing again.';
  if (/download|image|timeout|fetch|HTTP|network/i.test(message))
    return 'Check that the source photo is accessible in NHE, then recheck images. After a sync, use Prepare retry for failed items.';
  return 'Review the affected plan and interior, correct the reported issue, then update the comparison. Download the issue log if you need help.';
}
export interface SyncIssue {
  sourceId: string;
  plan: string;
  interiorKey?: string;
  interior?: string;
  message: string;
  blocking: boolean;
  resolution: string;
}

export function previewIssues(preview: SyncPreview | null, choices: SyncChoice[]): SyncIssue[] {
  return (preview?.plans || []).flatMap(plan => {
    const choice = choices.find(item => item.sourceId === plan.sourceId);
    const selected = choice?.selected ?? plan.selected;
    const issue = (message: string, interiorKey?: string, interior?: string, blocking = selected): SyncIssue => ({
      sourceId: plan.sourceId, plan: plan.sourceName, interiorKey, interior, message, blocking,
      resolution: syncResolution(message)
    });
    return [
      ...plan.warnings.map(message => issue(message)),
      ...plan.interiors.flatMap(interior => {
        const edit = choice?.interiors.find(item => item.key === interior.key);
        const included = selected && (edit?.selected ?? interior.selected);
        return [
          ...interior.warnings.map(message => issue(message, interior.key, edit?.name || interior.name || 'Unnamed interior', included)),
          ...interior.images.filter(image => image.action === 'failed').map(image => issue(
            `Photo ${image.index + 1}: ${image.error || image.reason || 'Image download failed.'}`,
            interior.key, edit?.name || interior.name || 'Unnamed interior', false
          ))
        ];
      })
    ];
  });
}
export const syncPlanId = (sourceId: string) => `sync-plan-${encodeURIComponent(sourceId)}`;
export const syncInteriorId = (sourceId: string, key: string) => `sync-interior-${encodeURIComponent(sourceId)}-${encodeURIComponent(key)}`;
