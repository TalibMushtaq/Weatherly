/**
 * Beta is on by default so a production deploy does not accidentally look
 * finished. Set NEXT_PUBLIC_BETA=false after launch to remove the badge,
 * first-run notice, and noindex policy.
 */
export const IS_BETA = process.env.NEXT_PUBLIC_BETA !== "false";
