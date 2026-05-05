import { stringify } from 'yaml';

/**
 * Export collection as Falcon-native YAML — the git-friendly format.
 * Pretty + diffable: keys sorted, no anchors, no aliases.
 */
export function toFalconYaml(collection: unknown): string {
  return stringify(collection, {
    aliasDuplicateObjects: false,
    sortMapEntries: true,
    lineWidth: 120,
    blockQuote: 'literal',
  });
}
