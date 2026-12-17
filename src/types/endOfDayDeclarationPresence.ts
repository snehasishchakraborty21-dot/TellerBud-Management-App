/**
 * Presence overlay on an attendance shift or closure.
 * The server reports this. The client does not invent a declaration document.
 */

export const END_OF_DAY_DECLARATION_STATE_NOT_APPLICABLE =
  'not_applicable' as const;
export const END_OF_DAY_DECLARATION_STATE_REQUIRED =
  'declaration_required' as const;

export type EndOfDayDeclarationPresenceState =
  | typeof END_OF_DAY_DECLARATION_STATE_NOT_APPLICABLE
  | typeof END_OF_DAY_DECLARATION_STATE_REQUIRED
  | 'submitted'
  | 'acknowledged'
  | 'exception';

export interface EndOfDayDeclarationPresence {
  declarationState: EndOfDayDeclarationPresenceState;
  declarationStateLabel: string;
  activeDeclarationId: string | null;
}
