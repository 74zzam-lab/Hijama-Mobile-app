import { driveApi } from './driveProvider';

/** Mobile V1 reads clinic data directly from Google Drive (no cloud API). */
export const api = driveApi;
