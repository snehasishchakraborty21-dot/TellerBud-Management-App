import type { AuthenticatedUser } from '../types/auth';

export type ConfigurationSession =
  | Pick<AuthenticatedUser, 'role' | 'authSource'>
  | null
  | undefined;

/** Thrown when live Firebase Super Admin hits mock Configuration accessors. */
export class ConfigurationUnavailableError extends Error {
  readonly blocked = true as const;
  readonly code = 'configuration_unavailable' as const;

  constructor(message: string) {
    super(message);
    this.name = 'ConfigurationUnavailableError';
  }
}

export function isConfigurationUnavailableError(
  err: unknown
): err is ConfigurationUnavailableError {
  return (
    err instanceof ConfigurationUnavailableError ||
    (!!err &&
      typeof err === 'object' &&
      'code' in err &&
      (err as { code?: string }).code === 'configuration_unavailable')
  );
}

export function assertConfigurationReadable(
  blocked: { blocked: true; error: string } | null
): void {
  if (blocked) {
    throw new ConfigurationUnavailableError(blocked.error);
  }
}
