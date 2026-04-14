export interface AppBindings {
  DB?: unknown;
}

export function buildWelcomeMessage(appName: string) {
  return `${appName} workspace bootstrapped successfully.`;
}

export function normalizeEmailAddress(value: string) {
  return value.trim().toLowerCase();
}
