// #92 typed outcome contract (decision 8). Every gate call is classified
// into exactly one outcome; whatever this file cannot classify is
// UNEXPECTED and fails every phase. Phases interpret outcomes (decision 10):
// e.g. ERROR is "declared domain rejection" only in the role phase and a
// declared MISSING form only in the cross-tenant phase.
export type Outcome =
  | {
      figures?: Readonly<Record<string, number>>;
      ids: string[];
      kind: 'OK';
      totalCount: number | null;
    }
  | { detail: string; kind: 'UNEXPECTED' }
  | { kind: 'ERROR'; message: string; status: number }
  | { kind: 'FORBIDDEN' }
  | { kind: 'NULL' }
  | { kind: 'UNAUTHENTICATED' };

interface GraphqlError {
  extensions?: {
    code?: string;
    originalError?: { statusCode?: number };
    status?: number;
  };
  message?: string;
}

const UUID_PATTERN =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

const STATUS_BY_CODE: Readonly<Record<string, number>> = {
  FORBIDDEN: 403,
  UNAUTHENTICATED: 401,
};

function unexpected(detail: string, body: unknown): Outcome {
  return {
    detail: `${detail}: ${JSON.stringify(body).slice(0, 500)}`,
    kind: 'UNEXPECTED',
  };
}

function okFrom(value: unknown, body: unknown): Outcome {
  const idOf = (node: unknown): string | null =>
    typeof node === 'object' &&
    node !== null &&
    typeof (node as { id?: unknown }).id === 'string'
      ? (node as { id: string }).id
      : null;
  const idsOf = (nodes: unknown[]): string[] | null => {
    const ids = nodes.map(idOf);
    return ids.every((id): id is string => id !== null) ? ids : null;
  };
  if (Array.isArray(value)) {
    const ids = idsOf(value);
    return ids
      ? { ids, kind: 'OK', totalCount: null }
      : unexpected('array without ids', body);
  }
  if (typeof value === 'object' && value !== null) {
    const { nodes, totalCount } = value as {
      nodes?: unknown;
      totalCount?: unknown;
    };
    if (Array.isArray(nodes)) {
      const ids = idsOf(nodes);
      return ids && typeof totalCount === 'number'
        ? { ids, kind: 'OK', totalCount }
        : unexpected('connection without ids or totalCount', body);
    }
    const id = idOf(value);
    return id
      ? { ids: [id], kind: 'OK', totalCount: null }
      : unexpected('object without id', body);
  }
  return unexpected('scalar result', body);
}

// Fields whose payload is the laundry price preview (#159). It has no id of
// its own and its only number is money, so it is read by its lines' target
// ids (exactly one of serviceId / addOnId per line) and never as a
// connection or a count. Scoped by field: no other result reaches this rule,
// and this field never reaches the generic ones.
const PRICE_PREVIEW_FIELDS = new Set(['previewLaundryOrderPrice']);

function okFromPricePreview(value: unknown, body: unknown): Outcome {
  if (typeof value !== 'object' || value === null) {
    return unexpected('price preview is not an object', body);
  }
  const { id, lines, nodes, totalCount } = value as {
    id?: unknown;
    lines?: unknown;
    nodes?: unknown;
    totalCount?: unknown;
  };
  if (
    !Array.isArray(lines) ||
    id !== undefined ||
    nodes !== undefined ||
    totalCount !== undefined
  ) {
    return unexpected(
      'price preview without lines, or with an id or count',
      body,
    );
  }
  const targetOf = (line: unknown): string | null => {
    if (typeof line !== 'object' || line === null) return null;
    const { addOnId, serviceId } = line as {
      addOnId?: unknown;
      serviceId?: unknown;
    };
    if (typeof serviceId === 'string' && addOnId === null) return serviceId;
    if (typeof addOnId === 'string' && serviceId === null) return addOnId;
    return null;
  };
  const ids = lines.map(targetOf);
  return ids.every((target): target is string => target !== null)
    ? { ids, kind: 'OK', totalCount: null }
    : unexpected('price preview line without exactly one target id', body);
}

// Fields whose payload is a customer's figures (#41): no id, only numbers.
// Read as exactly the listed numeric keys, so a field added to either type
// fails here until someone decides what it may show. Scoped by field, as the
// price preview is: any other result without an id stays UNEXPECTED.
const FIGURES_FIELDS: ReadonlyMap<string, readonly string[]> = new Map([
  ['customerBalance', ['creditMinorUnits', 'outstandingMinorUnits']],
  ['customerLoyalty', ['lifetimeSpendMinorUnits', 'paidTransactionCount']],
]);

function okFromFigures(
  value: unknown,
  keys: readonly string[],
  body: unknown,
): Outcome {
  if (typeof value !== 'object' || value === null) {
    return unexpected('figures are not an object', body);
  }
  const figures = value as Record<string, unknown>;
  const exact =
    Object.keys(figures).length === keys.length &&
    keys.every((key) => typeof figures[key] === 'number');
  return exact
    ? {
        figures: figures as Record<string, number>,
        ids: [],
        kind: 'OK',
        totalCount: null,
      }
    : unexpected(`figures without exactly ${keys.join(', ')}`, body);
}

// Fields whose payload is a laundry report (#43): no id, only figures, at
// any depth. Every number is read by its path (`nodes.0.invoiceCount`), and
// any other leaf, a null included, is UNEXPECTED, so a probe can compare
// everything it selected. Scoped by field, as the rules above are.
const REPORT_FIELDS = new Set([
  'laundryCustomerActivity',
  'laundryCustomerRanking',
  'laundryDeliveryReport',
  'laundryPaymentReport',
  'laundryPeriodSummary',
  'laundryPromotionUsageReport',
  'laundryReceivablesReport',
  'laundryServiceUsageReport',
]);

// Null when a leaf is not a number.
function numericLeaves(
  value: object,
  prefix = '',
): Record<string, number> | null {
  const leaves: Record<string, number> = {};
  for (const [key, child] of Object.entries(value) as [string, unknown][]) {
    const path = `${prefix}${key}`;
    if (typeof child === 'number') {
      leaves[path] = child;
      continue;
    }
    if (typeof child !== 'object' || child === null) return null;
    const nested = numericLeaves(child, `${path}.`);
    if (!nested) return null;
    Object.assign(leaves, nested);
  }
  return leaves;
}

function okFromReport(value: unknown, body: unknown): Outcome {
  if (typeof value !== 'object' || value === null) {
    return unexpected('report is not an object', body);
  }
  const figures = numericLeaves(value);
  return figures
    ? { figures, ids: [], kind: 'OK', totalCount: null }
    : unexpected('report with a leaf that is not a number', body);
}

function fromStatus(status: number, message: string, body: unknown): Outcome {
  if (status === 401) return { kind: 'UNAUTHENTICATED' };
  if (status === 403) return { kind: 'FORBIDDEN' };
  if (status >= 400 && status < 500) return { kind: 'ERROR', message, status };
  return unexpected(`status ${status}`, body);
}

export function classifyGraphql(body: unknown, field: string): Outcome {
  const { data, errors } = (body ?? {}) as {
    data?: Record<string, unknown> | null;
    errors?: GraphqlError[];
  };
  if (errors && errors.length > 0) {
    if (errors.length !== 1) return unexpected(`${errors.length} errors`, body);
    if (data && data[field] != null)
      return unexpected('error with partial data', body);
    const [error] = errors;
    const code = error.extensions?.code;
    const reported =
      error.extensions?.status ?? error.extensions?.originalError?.statusCode;
    const fromCode = code === undefined ? undefined : STATUS_BY_CODE[code];
    if (
      reported !== undefined &&
      fromCode !== undefined &&
      reported !== fromCode
    ) {
      return unexpected(`code ${code} disagrees with status ${reported}`, body);
    }
    const status = reported ?? fromCode;
    if (status === undefined)
      return unexpected(`unclassified error (code ${code})`, body);
    return fromStatus(status, error.message ?? '', body);
  }
  if (!data || !(field in data)) return unexpected(`no data.${field}`, body);
  if (data[field] === null) return { kind: 'NULL' };
  const figureKeys = FIGURES_FIELDS.get(field);
  if (figureKeys) return okFromFigures(data[field], figureKeys, body);
  if (REPORT_FIELDS.has(field)) return okFromReport(data[field], body);
  return PRICE_PREVIEW_FIELDS.has(field)
    ? okFromPricePreview(data[field], body)
    : okFrom(data[field], body);
}

export function classifyRest(status: number, body: unknown): Outcome {
  if (status >= 200 && status < 300) return okFrom(body, body);
  const raw = (body as { message?: unknown } | null)?.message;
  const message = Array.isArray(raw)
    ? raw.join('; ')
    : typeof raw === 'string'
      ? raw
      : JSON.stringify(raw ?? '');
  return fromStatus(status, message, body);
}

export function normalizeOutcome(outcome: Outcome): string {
  switch (outcome.kind) {
    case 'ERROR':
      return `ERROR ${outcome.status} ${outcome.message.replace(UUID_PATTERN, '<uuid>')}`;
    case 'OK':
      return `OK ids=${outcome.ids.length} total=${outcome.totalCount}${figuresText(outcome.figures)}`;
    case 'UNEXPECTED':
      return `UNEXPECTED ${outcome.detail.replace(UUID_PATTERN, '<uuid>')}`;
    default:
      return outcome.kind;
  }
}

export function describeOutcome(outcome: Outcome): string {
  switch (outcome.kind) {
    case 'ERROR':
      return `ERROR ${outcome.status} "${outcome.message}"`;
    case 'OK':
      return `OK ids=[${outcome.ids.join(', ')}] totalCount=${outcome.totalCount}${figuresText(outcome.figures)}`;
    case 'UNEXPECTED':
      return `UNEXPECTED ${outcome.detail}`;
    default:
      return outcome.kind;
  }
}

function figuresText(figures?: Readonly<Record<string, number>>): string {
  return figures ? ` figures=${JSON.stringify(figures)}` : '';
}
