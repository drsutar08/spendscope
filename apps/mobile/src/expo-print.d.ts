// Minimal typing for the one expo-print call we use, so the project typechecks before the package is installed.
declare module 'expo-print' {
  export function printToFileAsync(options: { html?: string; width?: number; height?: number; base64?: boolean }): Promise<{ uri: string; numberOfPages: number }>;
}
