import {
  downloadJson,
  findChildFolder,
  findFileByName,
  findRootFolder,
  listChildren,
  walkPath,
} from './driveApi';
import type { ClinicSnapshot } from './aggregator';

const ROOT = 'NajjarTech';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

const TABLE_FILES: Record<string, string> = {
  cases: 'cases.json',
  clientsRegistry: 'clients.json',
  bookings: 'bookings.json',
  expenses: 'expenses.json',
  attendance: 'attendance.json',
  doctors: 'doctors.json',
  inventoryItems: 'inventory-items.json',
};

export interface BranchInfo {
  id: string;
  name: string;
}

export interface ClinicContext {
  centerId: string;
  centerName: string;
  branches: BranchInfo[];
  license?: Record<string, unknown>;
  najjarTechFolderId: string;
}

interface OperationalPayload {
  records?: Record<string, unknown>[];
  centerId?: string;
  branchId?: string;
}

function parseRecords(payload: unknown): Record<string, unknown>[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload as Record<string, unknown>[];
  const p = payload as OperationalPayload;
  if (Array.isArray(p.records)) return p.records;
  return [];
}

async function readLicenseAt(
  accessToken: string,
  folderId: string,
): Promise<Record<string, unknown> | null> {
  const licenseFolderId = await findChildFolder(accessToken, folderId, 'License');
  if (!licenseFolderId) return null;
  const fileId = await findFileByName(accessToken, licenseFolderId, 'license.json');
  if (!fileId) return null;
  return downloadJson<Record<string, unknown>>(accessToken, fileId);
}

function branchesFromLicense(license: Record<string, unknown> | null | undefined): BranchInfo[] {
  const raw = license?.branches;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((b) => b && typeof b === 'object')
    .map((b) => ({
      id: String((b as { id?: string }).id || 'BR-MAIN'),
      name: String((b as { name?: string }).name || (b as { id?: string }).id || 'فرع'),
    }));
}

async function listBranchFolders(accessToken: string, branchesFolderId: string): Promise<BranchInfo[]> {
  const children = await listChildren(accessToken, branchesFolderId);
  return children
    .filter((c) => c.mimeType === FOLDER_MIME)
    .map((c) => ({ id: c.name, name: c.name }));
}

async function loadOperationalTable(
  accessToken: string,
  operationalFolderId: string,
  table: string,
): Promise<Record<string, unknown>[]> {
  const fileName = TABLE_FILES[table] || `${table}.json`;
  const fileId = await findFileByName(accessToken, operationalFolderId, fileName);
  if (!fileId) return [];
  const payload = await downloadJson<unknown>(accessToken, fileId);
  return parseRecords(payload);
}

async function findOperationalFolder(
  accessToken: string,
  najjarTechId: string,
  centerId: string,
  branchId: string,
  branchName?: string,
): Promise<string | null> {
  const paths: string[][] = [
    ['centers', centerId, 'branches', branchId, 'Operational'],
    [centerId, 'Branches', branchName || branchId, 'Operational'],
    [centerId, 'Operational', 'branches', branchId],
  ];

  for (const parts of paths) {
    const folderId = await walkPath(accessToken, [ROOT, ...parts]);
    if (folderId) return folderId;
  }

  const centersId = await findChildFolder(accessToken, najjarTechId, 'centers');
  if (centersId) {
    const centerFolderId = await findChildFolder(accessToken, centersId, centerId);
    if (centerFolderId) {
      const branchesId = await findChildFolder(accessToken, centerFolderId, 'branches');
      if (branchesId) {
        const branchFolderId = await findChildFolder(accessToken, branchesId, branchId);
        if (branchFolderId) {
          const opId = await findChildFolder(accessToken, branchFolderId, 'Operational');
          if (opId) return opId;
        }
      }
    }
  }

  const centerFolderId = await findChildFolder(accessToken, najjarTechId, centerId);
  if (centerFolderId) {
    const branchesId = await findChildFolder(accessToken, centerFolderId, 'Branches');
    if (branchesId) {
      const branchFolderId = await findChildFolder(accessToken, branchesId, branchName || branchId);
      if (branchFolderId) {
        const opId = await findChildFolder(accessToken, branchFolderId, 'Operational');
        if (opId) return opId;
      }
    }
  }

  return null;
}

export async function discoverClinic(
  accessToken: string,
  preferredCenterId?: string,
): Promise<ClinicContext> {
  const najjarTechId = await findRootFolder(accessToken, ROOT);
  if (!najjarTechId) {
    throw new Error('لم يتم العثور على مجلد NajjarTech — تأكد أنك تستخدم نفس حساب Google المربوط بتداوي على الكمبيوتر');
  }

  let centerId = preferredCenterId || '';
  let centerName = '';
  let license: Record<string, unknown> | null = null;
  let branches: BranchInfo[] = [];

  const centersFolderId = await findChildFolder(accessToken, najjarTechId, 'centers');
  if (centersFolderId) {
    const centerFolders = await listChildren(accessToken, centersFolderId);
    const centerFolder = preferredCenterId
      ? centerFolders.find((c) => c.name === preferredCenterId)
      : centerFolders[0];
    if (centerFolder) {
      centerId = centerFolder.name;
      centerName = centerFolder.name;
      license = await readLicenseAt(accessToken, centerFolder.id);
      if (license?.centerName) centerName = String(license.centerName);
      if (license?.centerId) centerId = String(license.centerId);

      const branchesFolderId = await findChildFolder(accessToken, centerFolder.id, 'branches');
      if (branchesFolderId) {
        branches = await listBranchFolders(accessToken, branchesFolderId);
      }
    }
  }

  if (!centerId) {
    const children = await listChildren(accessToken, najjarTechId);
    const centerCandidates = children.filter(
      (c) => c.mimeType === FOLDER_MIME && c.name !== 'centers' && !c.name.startsWith('.'),
    );
    const pick = preferredCenterId
      ? centerCandidates.find((c) => c.name === preferredCenterId)
      : centerCandidates[0];
    if (!pick) {
      throw new Error('لم يتم العثور على بيانات العيادة في Drive');
    }
    license = await readLicenseAt(accessToken, pick.id);
    centerId = String(license?.centerId || pick.name);
    centerName = String(license?.centerName || pick.name);
    branches = await branchesFromLicense(license);

    if (!branches.length) {
      const branchesFolderId = await findChildFolder(accessToken, pick.id, 'Branches');
      if (branchesFolderId) {
        branches = await listBranchFolders(accessToken, branchesFolderId);
      }
    }
  } else {
    branches = branches.length ? branches : await branchesFromLicense(license);
  }

  if (!branches.length) {
    branches = [{ id: 'BR-MAIN', name: 'الفرع الرئيسي' }];
  }

  return {
    centerId,
    centerName,
    branches,
    license: license || undefined,
    najjarTechFolderId: najjarTechId,
  };
}

export async function loadBranchSnapshot(
  accessToken: string,
  context: ClinicContext,
  branch: BranchInfo,
): Promise<ClinicSnapshot> {
  const operationalId = await findOperationalFolder(
    accessToken,
    context.najjarTechFolderId,
    context.centerId,
    branch.id,
    branch.name,
  );

  const empty: ClinicSnapshot = {
    centerId: context.centerId,
    organizationId: context.centerId,
    cases: [],
    expenses: [],
    bookings: [],
    clientsRegistry: [],
    doctors: [],
    inventoryItems: [],
    attendance: [],
  };

  if (!operationalId) return empty;

  const tables = Object.keys(TABLE_FILES);
  const snapshot = { ...empty };

  for (const table of tables) {
    const records = await loadOperationalTable(accessToken, operationalId, table);
    if (table === 'cases') snapshot.cases = records;
    else if (table === 'expenses') snapshot.expenses = records;
    else if (table === 'bookings') snapshot.bookings = records;
    else if (table === 'clientsRegistry') snapshot.clientsRegistry = records;
    else if (table === 'doctors') snapshot.doctors = records;
    else if (table === 'inventoryItems') snapshot.inventoryItems = records;
    else if (table === 'attendance') snapshot.attendance = records;
  }

  return snapshot;
}

export async function loadFullSnapshot(
  accessToken: string,
  context: ClinicContext,
): Promise<ClinicSnapshot> {
  const parts = await Promise.all(
    context.branches.map((b) => loadBranchSnapshot(accessToken, context, b)),
  );

  const merged: ClinicSnapshot = {
    centerId: context.centerId,
    organizationId: context.centerId,
    cases: [],
    expenses: [],
    bookings: [],
    clientsRegistry: [],
    doctors: [],
    inventoryItems: [],
    attendance: [],
  };

  for (const p of parts) {
    merged.cases.push(...p.cases);
    merged.expenses.push(...p.expenses);
    merged.bookings.push(...p.bookings);
    merged.clientsRegistry.push(...p.clientsRegistry);
    merged.doctors.push(...p.doctors);
    merged.inventoryItems.push(...p.inventoryItems);
    merged.attendance.push(...p.attendance);
  }

  return merged;
}
