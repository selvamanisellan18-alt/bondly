import { auth } from '../firebase';
import { getCurrentMonthYear } from '../utils/interest';

const STORAGE_KEYS = {
  PROFILE: 'bondify_demo_profile',
  BORROWERS: 'bondify_demo_borrowers',
  REVENUE: 'bondify_demo_revenue',
};

const DEFAULT_PROFILE = {
  financeName: 'Bondly',
  ownerName: 'Sellan',
  phone: '',
  address: '',
  defaultInterestRate: 2,
  signatureBase64: '',
};

const PROJECT_ID = import.meta.env.VITE_FIREBASE_PROJECT_ID;
const FIRESTORE_BASE = PROJECT_ID
  ? `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`
  : '';

// --- Firestore REST Value Converters ---
function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(toFirestoreValue) } };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function fromFirestoreValue(v) {
  if (!v || 'nullValue' in v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFirestoreValue);
  if ('mapValue' in v) return fromFirestoreFields(v.mapValue.fields || {});
  return null;
}

function fromFirestoreFields(fields = {}) {
  const obj = {};
  for (const [k, v] of Object.entries(fields)) {
    obj[k] = fromFirestoreValue(v);
  }
  return obj;
}

function toFirestoreDoc(data) {
  const fields = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined && k !== 'id') {
      fields[k] = toFirestoreValue(v);
    }
  }
  return { fields };
}

function extractDocId(name = '') {
  const parts = name.split('/');
  return parts[parts.length - 1] || '';
}

async function firestoreFetch(path, options = {}) {
  const user = auth?.currentUser;
  if (!user) throw new Error('User not authenticated');
  const token = await user.getIdToken();

  const res = await fetch(`${FIRESTORE_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });

  if (res.status === 404 && options.allowNotFound) {
    return null;
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = json?.error?.message || `Firestore error (${res.status})`;
    throw new Error(msg);
  }
  return json;
}

// --- Local Demo Helpers ---
function daysAgoISO(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split('T')[0];
}

function monthAgoYM(monthsAgo) {
  const d = new Date();
  d.setMonth(d.getMonth() - monthsAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const SEED_BORROWERS = [
  {
    id: 'demo-b1',
    name: 'Karthikeyan R',
    guardianName: 'Ramasamy',
    phone: '98421 11223',
    address: '45, East Car Street, Tirunelveli',
    idProof: 'XXXX-XXXX-4821',
    principal: 100000,
    interestRate: 2,
    interestType: 'monthly',
    startDate: daysAgoISO(132),
    bondNo: 'BND-2026-1042',
    witnessName: 'Senthil Nathan',
    borrowerSignBase64: '',
    totalInterestPaid: 6000,
    paymentHistory: [
      { id: 'p1', date: daysAgoISO(100), amount: 2000, note: 'Month 1 Interest' },
      { id: 'p2', date: daysAgoISO(70), amount: 2000, note: 'Month 2 Interest' },
      { id: 'p3', date: daysAgoISO(40), amount: 2000, note: 'Month 3 Interest' },
    ],
  },
];

const SEED_REVENUE = [
  { id: 'rev-1', monthYear: monthAgoYM(1), amount: 4000, type: 'INTEREST', borrowerName: 'Karthikeyan R', date: daysAgoISO(30) },
  { id: 'rev-2', monthYear: getCurrentMonthYear(), amount: 2000, type: 'INTEREST', borrowerName: 'Karthikeyan R', date: daysAgoISO(5) },
];

function readLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeLocal(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
  window.dispatchEvent(new CustomEvent('bondify-local-update', { detail: { key } }));
}

function notifyCloudUpdate(target) {
  window.dispatchEvent(new CustomEvent('bondly-cloud-update', { detail: { target } }));
}

// --- LENDER PROFILE (READ & UPDATE) ---
export async function getLenderProfile(isDemo, uid = 'default') {
  if (isDemo || !FIRESTORE_BASE) {
    return readLocal(STORAGE_KEYS.PROFILE, DEFAULT_PROFILE);
  }
  const data = await firestoreFetch('/lender_profile?pageSize=50');
  const match = (data?.documents || []).find((d) => extractDocId(d.name) === uid);
  if (match?.fields) {
    return { ...DEFAULT_PROFILE, ...fromFirestoreFields(match.fields) };
  }
  return DEFAULT_PROFILE;
}

export async function saveLenderProfile(isDemo, uid = 'default', profileData) {
  if (isDemo || !FIRESTORE_BASE) {
    writeLocal(STORAGE_KEYS.PROFILE, profileData);
    return;
  }
  await firestoreFetch(`/lender_profile/${encodeURIComponent(uid)}`, {
    method: 'PATCH',
    body: JSON.stringify(toFirestoreDoc(profileData)),
  });
}

// --- BORROWERS (FULL CRUD via Firestore REST — zero WebChannel CORS errors) ---
export function subscribeBorrowers(isDemo, callback, onError) {
  if (isDemo || !FIRESTORE_BASE) {
    const emit = () => callback(readLocal(STORAGE_KEYS.BORROWERS, SEED_BORROWERS));
    emit();
    const handler = (e) => {
      if (e.detail?.key === STORAGE_KEYS.BORROWERS) emit();
    };
    window.addEventListener('bondify-local-update', handler);
    return () => window.removeEventListener('bondify-local-update', handler);
  }

  let active = true;
  const load = async () => {
    try {
      const data = await firestoreFetch('/borrowers?pageSize=200');
      if (!active) return;
      const items = (data?.documents || [])
        .map((d) => ({ id: extractDocId(d.name), ...fromFirestoreFields(d.fields) }))
        .sort((a, b) => String(b.startDate || '').localeCompare(String(a.startDate || '')));
      callback(items);
    } catch (err) {
      if (active) onError?.(err);
    }
  };

  load();
  const handler = (e) => {
    if (!e.detail?.target || e.detail.target === 'borrowers') {
      load();
    }
  };
  window.addEventListener('bondly-cloud-update', handler);
  return () => {
    active = false;
    window.removeEventListener('bondly-cloud-update', handler);
  };
}

export async function addBorrower(isDemo, borrowerData) {
  const payload = {
    ...borrowerData,
    principal: Number(borrowerData.principal),
    interestRate: Number(borrowerData.interestRate),
    totalInterestPaid: 0,
    paymentHistory: [],
    createdAt: new Date().toISOString(),
  };

  if (isDemo || !FIRESTORE_BASE) {
    const list = readLocal(STORAGE_KEYS.BORROWERS, SEED_BORROWERS);
    const created = { id: `demo-${Date.now()}`, ...payload };
    writeLocal(STORAGE_KEYS.BORROWERS, [created, ...list]);
    return created;
  }

  const created = await firestoreFetch('/borrowers', {
    method: 'POST',
    body: JSON.stringify(toFirestoreDoc(payload)),
  });
  notifyCloudUpdate('borrowers');
  return { id: extractDocId(created.name), ...payload };
}

export async function updateBorrower(isDemo, borrowerId, updatedFields) {
  const payload = {
    ...updatedFields,
    principal: Number(updatedFields.principal),
    interestRate: Number(updatedFields.interestRate),
    updatedAt: new Date().toISOString(),
  };

  if (isDemo || !FIRESTORE_BASE) {
    const list = readLocal(STORAGE_KEYS.BORROWERS, SEED_BORROWERS);
    const nextList = list.map((b) => (b.id === borrowerId ? { ...b, ...payload } : b));
    writeLocal(STORAGE_KEYS.BORROWERS, nextList);
    return;
  }

  const maskParams = Object.keys(payload)
    .map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`)
    .join('&');
  await firestoreFetch(`/borrowers/${encodeURIComponent(borrowerId)}?${maskParams}`, {
    method: 'PATCH',
    body: JSON.stringify(toFirestoreDoc(payload)),
  });
  notifyCloudUpdate('borrowers');
}

export async function deleteBorrower(isDemo, borrowerId) {
  if (isDemo || !FIRESTORE_BASE) {
    const list = readLocal(STORAGE_KEYS.BORROWERS, SEED_BORROWERS);
    writeLocal(STORAGE_KEYS.BORROWERS, list.filter((b) => b.id !== borrowerId));
    return;
  }

  await firestoreFetch(`/borrowers/${encodeURIComponent(borrowerId)}`, {
    method: 'DELETE',
  });
  notifyCloudUpdate('borrowers');
}

export async function recordInterestPayment(isDemo, borrower, amount, paymentDate, note = 'Monthly Interest') {
  const numericAmount = Number(amount);
  const newPayment = {
    id: `pay-${Date.now()}`,
    date: paymentDate,
    amount: numericAmount,
    note,
  };
  const updatedPaid = (Number(borrower.totalInterestPaid) || 0) + numericAmount;
  const updatedHistory = [...(borrower.paymentHistory || []), newPayment];

  const monthYear = paymentDate ? paymentDate.slice(0, 7) : getCurrentMonthYear();
  const revLog = {
    monthYear,
    amount: numericAmount,
    type: 'INTEREST',
    borrowerName: borrower.name,
    date: paymentDate,
  };

  if (isDemo || !FIRESTORE_BASE) {
    const list = readLocal(STORAGE_KEYS.BORROWERS, SEED_BORROWERS);
    const nextList = list.map((b) =>
      b.id === borrower.id
        ? { ...b, totalInterestPaid: updatedPaid, paymentHistory: updatedHistory }
        : b
    );
    writeLocal(STORAGE_KEYS.BORROWERS, nextList);

    const revList = readLocal(STORAGE_KEYS.REVENUE, SEED_REVENUE);
    writeLocal(STORAGE_KEYS.REVENUE, [{ id: `rev-${Date.now()}`, ...revLog }, ...revList]);
    return;
  }

  await firestoreFetch(
    `/borrowers/${encodeURIComponent(borrower.id)}?updateMask.fieldPaths=totalInterestPaid&updateMask.fieldPaths=paymentHistory`,
    {
      method: 'PATCH',
      body: JSON.stringify(
        toFirestoreDoc({ totalInterestPaid: updatedPaid, paymentHistory: updatedHistory })
      ),
    }
  );
  await firestoreFetch('/revenue_logs', {
    method: 'POST',
    body: JSON.stringify(toFirestoreDoc(revLog)),
  });
  notifyCloudUpdate('borrowers');
  notifyCloudUpdate('revenue');
}

export async function deleteInterestPayment(isDemo, borrower, paymentId) {
  const updatedHistory = (borrower.paymentHistory || []).filter((p) => p.id !== paymentId);
  const updatedPaid = updatedHistory.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  if (isDemo || !FIRESTORE_BASE) {
    const list = readLocal(STORAGE_KEYS.BORROWERS, SEED_BORROWERS);
    const nextList = list.map((b) =>
      b.id === borrower.id
        ? { ...b, totalInterestPaid: updatedPaid, paymentHistory: updatedHistory }
        : b
    );
    writeLocal(STORAGE_KEYS.BORROWERS, nextList);
    return;
  }

  await firestoreFetch(
    `/borrowers/${encodeURIComponent(borrower.id)}?updateMask.fieldPaths=totalInterestPaid&updateMask.fieldPaths=paymentHistory`,
    {
      method: 'PATCH',
      body: JSON.stringify(
        toFirestoreDoc({ totalInterestPaid: updatedPaid, paymentHistory: updatedHistory })
      ),
    }
  );
  notifyCloudUpdate('borrowers');
}

export async function settleAndDeleteBorrower(isDemo, borrower, finalInterestCollected, settlementDate) {
  const monthYear = settlementDate ? settlementDate.slice(0, 7) : getCurrentMonthYear();
  const revLog = {
    monthYear,
    amount: Math.max(0, Number(finalInterestCollected) || 0),
    type: 'SETTLEMENT',
    borrowerName: `${borrower.name} (Closed)`,
    date: settlementDate,
  };

  if (isDemo || !FIRESTORE_BASE) {
    if (revLog.amount > 0) {
      const revList = readLocal(STORAGE_KEYS.REVENUE, SEED_REVENUE);
      writeLocal(STORAGE_KEYS.REVENUE, [{ id: `rev-${Date.now()}`, ...revLog }, ...revList]);
    }
    const list = readLocal(STORAGE_KEYS.BORROWERS, SEED_BORROWERS);
    writeLocal(STORAGE_KEYS.BORROWERS, list.filter((b) => b.id !== borrower.id));
    return;
  }

  if (revLog.amount > 0) {
    await firestoreFetch('/revenue_logs', {
      method: 'POST',
      body: JSON.stringify(toFirestoreDoc(revLog)),
    });
  }
  await firestoreFetch(`/borrowers/${encodeURIComponent(borrower.id)}`, {
    method: 'DELETE',
  });
  notifyCloudUpdate('borrowers');
  notifyCloudUpdate('revenue');
}

// --- REVENUE LOGS (CREATE, READ, DELETE) ---
export function subscribeRevenueLogs(isDemo, callback, onError) {
  if (isDemo || !FIRESTORE_BASE) {
    const emit = () => callback(readLocal(STORAGE_KEYS.REVENUE, SEED_REVENUE));
    emit();
    const handler = (e) => {
      if (e.detail?.key === STORAGE_KEYS.REVENUE) emit();
    };
    window.addEventListener('bondify-local-update', handler);
    return () => window.removeEventListener('bondify-local-update', handler);
  }

  let active = true;
  const load = async () => {
    try {
      const data = await firestoreFetch('/revenue_logs?pageSize=200');
      if (!active) return;
      const items = (data?.documents || [])
        .map((d) => ({ id: extractDocId(d.name), ...fromFirestoreFields(d.fields) }))
        .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      callback(items);
    } catch (err) {
      if (active) onError?.(err);
    }
  };

  load();
  const handler = (e) => {
    if (!e.detail?.target || e.detail.target === 'revenue') {
      load();
    }
  };
  window.addEventListener('bondly-cloud-update', handler);
  return () => {
    active = false;
    window.removeEventListener('bondly-cloud-update', handler);
  };
}

export async function addRevenueLog(isDemo, logData) {
  const payload = {
    monthYear: (logData.date || '').slice(0, 7) || getCurrentMonthYear(),
    amount: Number(logData.amount) || 0,
    type: logData.type || 'INTEREST',
    borrowerName: logData.borrowerName || 'Manual Entry',
    date: logData.date || new Date().toISOString().split('T')[0],
  };

  if (isDemo || !FIRESTORE_BASE) {
    const list = readLocal(STORAGE_KEYS.REVENUE, SEED_REVENUE);
    writeLocal(STORAGE_KEYS.REVENUE, [{ id: `rev-${Date.now()}`, ...payload }, ...list]);
    return;
  }

  await firestoreFetch('/revenue_logs', {
    method: 'POST',
    body: JSON.stringify(toFirestoreDoc(payload)),
  });
  notifyCloudUpdate('revenue');
}

export async function deleteRevenueLog(isDemo, logId) {
  if (isDemo || !FIRESTORE_BASE) {
    const list = readLocal(STORAGE_KEYS.REVENUE, SEED_REVENUE);
    writeLocal(STORAGE_KEYS.REVENUE, list.filter((r) => r.id !== logId));
    return;
  }

  await firestoreFetch(`/revenue_logs/${encodeURIComponent(logId)}`, {
    method: 'DELETE',
  });
  notifyCloudUpdate('revenue');
}

// --- REGISTRATION REQUESTS (ADMIN APPROVAL FLOW) ---
const LOCAL_REG_KEY = 'bondify_demo_registrations';

export async function createRegistrationRequest(uid, { name, email }) {
  const payload = {
    uid,
    name: name || email.split('@')[0],
    email,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  if (!FIRESTORE_BASE) {
    const list = readLocal(LOCAL_REG_KEY, []);
    writeLocal(LOCAL_REG_KEY, [payload, ...list.filter((r) => r.uid !== uid)]);
    return payload;
  }

  await firestoreFetch(`/registration_requests/${encodeURIComponent(uid)}`, {
    method: 'PATCH',
    body: JSON.stringify(toFirestoreDoc(payload)),
  });
  notifyCloudUpdate('registrations');
  return payload;
}

export async function getRegistrationStatus(uid) {
  if (!FIRESTORE_BASE) {
    const list = readLocal(LOCAL_REG_KEY, []);
    return list.find((r) => r.uid === uid) || null;
  }

  const data = await firestoreFetch('/registration_requests?pageSize=200');
  const match = (data?.documents || []).find((d) => extractDocId(d.name) === uid);
  if (match?.fields) {
    return { id: extractDocId(match.name), ...fromFirestoreFields(match.fields) };
  }
  return null;
}

export function subscribeRegistrationRequests(isDemo, callback, onError) {
  if (isDemo || !FIRESTORE_BASE) {
    const emit = () => callback(readLocal(LOCAL_REG_KEY, []));
    emit();
    const handler = (e) => {
      if (e.detail?.key === LOCAL_REG_KEY) emit();
    };
    window.addEventListener('bondify-local-update', handler);
    return () => window.removeEventListener('bondify-local-update', handler);
  }

  let active = true;
  const load = async () => {
    try {
      const data = await firestoreFetch('/registration_requests?pageSize=200');
      if (!active) return;
      const items = (data?.documents || [])
        .map((d) => ({ id: extractDocId(d.name), ...fromFirestoreFields(d.fields) }))
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      callback(items);
    } catch (err) {
      if (active) onError?.(err);
    }
  };

  load();
  const handler = (e) => {
    if (!e.detail?.target || e.detail.target === 'registrations') {
      load();
    }
  };
  window.addEventListener('bondly-cloud-update', handler);
  return () => {
    active = false;
    window.removeEventListener('bondly-cloud-update', handler);
  };
}

export async function updateRegistrationStatus(isDemo, reqId, status) {
  const payload = {
    status,
    reviewedAt: new Date().toISOString(),
  };

  if (isDemo || !FIRESTORE_BASE) {
    const list = readLocal(LOCAL_REG_KEY, []);
    writeLocal(
      LOCAL_REG_KEY,
      list.map((r) => (r.id === reqId || r.uid === reqId ? { ...r, ...payload } : r))
    );
    return;
  }

  await firestoreFetch(
    `/registration_requests/${encodeURIComponent(reqId)}?updateMask.fieldPaths=status&updateMask.fieldPaths=reviewedAt`,
    {
      method: 'PATCH',
      body: JSON.stringify(toFirestoreDoc(payload)),
    }
  );
  notifyCloudUpdate('registrations');
}

export async function deleteRegistrationRequest(isDemo, reqId) {
  if (isDemo || !FIRESTORE_BASE) {
    const list = readLocal(LOCAL_REG_KEY, []);
    writeLocal(
      LOCAL_REG_KEY,
      list.filter((r) => r.id !== reqId && r.uid !== reqId)
    );
    return;
  }

  await firestoreFetch(`/registration_requests/${encodeURIComponent(reqId)}`, {
    method: 'DELETE',
  });
  notifyCloudUpdate('registrations');
}
