/**
 * Base Builder Codes (ERC-8021).
 *
 * Every on-chain transaction from the Sovereign Sentry agent must append:
 *   [schemaId: 0x00] [appCode: "bc_1a931pel"] [marker: 16 bytes]
 *
 * Marker: 0x80218021802180218021802180218021
 * Registered at: base.dev
 */

const MARKER = "80218021802180218021802180218021" as const;
const SCHEMA_ID = "00";
const APP_CODE = "bc_1a931pel";
const APP_CODE_HEX = Array.from(APP_CODE)
  .map((c) => c.charCodeAt(0).toString(16).padStart(2, "0"))
  .join("");

export function wrapWithBuilderCode(
  data: `0x${string}` | string = "0x"
): `0x${string}` {
  const raw = data.startsWith("0x") ? data.slice(2) : data;
  return `0x${raw}${SCHEMA_ID}${APP_CODE_HEX}${MARKER}`;
}

export function hasBuilderCode(data: string): boolean {
  return data.toLowerCase().endsWith(MARKER.toLowerCase());
}

export { APP_CODE, APP_CODE_HEX, MARKER, SCHEMA_ID };
