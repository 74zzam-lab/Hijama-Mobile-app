const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

export interface DriveFile {
  id: string;
  name: string;
  mimeType?: string;
}

async function driveRequest<T>(
  accessToken: string,
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${DRIVE_API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(options.headers as Record<string, string>),
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Drive API ${res.status}: ${text.slice(0, 200)}`);
  }
  return res.json() as Promise<T>;
}

export async function listChildren(accessToken: string, parentId: string): Promise<DriveFile[]> {
  const q = `'${parentId}' in parents and trashed=false`;
  const fields = 'files(id,name,mimeType)';
  let pageToken: string | undefined;
  const all: DriveFile[] = [];

  do {
    const params = new URLSearchParams({
      q,
      fields: `nextPageToken,${fields}`,
      pageSize: '200',
    });
    if (pageToken) params.set('pageToken', pageToken);
    const data = await driveRequest<{ files?: DriveFile[]; nextPageToken?: string }>(
      accessToken,
      `/files?${params}`,
    );
    all.push(...(data.files || []));
    pageToken = data.nextPageToken;
  } while (pageToken);

  return all;
}

export async function findChildFolder(
  accessToken: string,
  parentId: string,
  name: string,
): Promise<string | null> {
  const children = await listChildren(accessToken, parentId);
  const folder = children.find((c) => c.name === name && c.mimeType === FOLDER_MIME);
  return folder?.id || null;
}

export async function findFileByName(
  accessToken: string,
  parentId: string,
  name: string,
): Promise<string | null> {
  const children = await listChildren(accessToken, parentId);
  const file = children.find((c) => c.name === name && c.mimeType !== FOLDER_MIME);
  return file?.id || null;
}

export async function downloadJson<T>(
  accessToken: string,
  fileId: string,
): Promise<T | null> {
  const res = await fetch(`${DRIVE_API}/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return null;
  const text = await res.text();
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export async function findRootFolder(accessToken: string, name: string): Promise<string | null> {
  const q = `name='${name.replace(/'/g, "\\'")}' and mimeType='${FOLDER_MIME}' and trashed=false`;
  const params = new URLSearchParams({ q, fields: 'files(id,name)', pageSize: '20' });
  const data = await driveRequest<{ files?: DriveFile[] }>(accessToken, `/files?${params}`);
  return data.files?.[0]?.id || null;
}

export async function walkPath(accessToken: string, parts: string[]): Promise<string | null> {
  let parentId = 'root';
  for (const part of parts) {
    const next = await findChildFolder(accessToken, parentId, part);
    if (!next) return null;
    parentId = next;
  }
  return parentId;
}
