import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  type CountingListener,
  startCountingListener,
} from './support/counting-listener';
import { apiRoot } from './support/migration-files';
import { type ChildRun, runChild } from './support/run-child';

// #262 spec §4.5 items 2–4a: the API refuses to start without a non-empty
// JWT_SECRET even under NODE_ENV=test, when started outside Jest.
//
// Every child:
// - runs from a fresh temporary directory with no .env, so ConfigModule
//   cannot pick up a developer's apps/api/.env;
// - gets an environment built here, never spread from this process (which
//   carries the run secret and JEST_WORKER_ID);
// - points DB_* at a counting listener, never at the developer-database
//   defaults (invariant 8).
//
// Child a is the real entrypoint (src/main.ts). It always reports
// TokenService's message, and makes no database connection, for two
// reasons, neither of them timing:
// - TokenService needs no database, while JwtStrategy waits on the
//   database-backed ADMIN_IDENTITY_LOOKUP, so TokenService fails first;
// - Nest's startup error handler (ExceptionsZone) exits the process
//   synchronously on that failure, before TypeORM's asynchronous
//   DataSource initialisation reaches connect.
// If a future change breaks either, the zero-connection assertion fails;
// it cannot pass by accident. Children b and c start one class each.

const CHILD_TIMEOUT_MS = 60_000;
const TEST_TIMEOUT_MS = 90_000;

const message = (className: string): string =>
  `JWT_SECRET must be set — platform/auth ${className} refuses to start without it.`;

interface Child {
  args: string[];
  className: string;
  name: string;
}

const CHILDREN: Child[] = [
  {
    args: [join(apiRoot, 'src/main.ts')],
    className: 'TokenService',
    name: 'a: the API entrypoint',
  },
  {
    args: [join(apiRoot, 'test/support/jwt-secret-probe.ts'), 'token-service'],
    className: 'TokenService',
    name: 'b: TokenService alone',
  },
  {
    args: [join(apiRoot, 'test/support/jwt-secret-probe.ts'), 'jwt-strategy'],
    className: 'JwtStrategy',
    name: 'c: JwtStrategy alone',
  },
];

let listener: CountingListener;

beforeAll(async () => {
  listener = await startCountingListener();
});

afterAll(async () => {
  await listener.close();
});

async function startChild(
  child: Child,
  secret: '' | undefined,
): Promise<ChildRun> {
  const cwd = mkdtempSync(join(tmpdir(), 'jwt-secret-startup-'));
  try {
    const env: Record<string, string | undefined> = {
      DB_HOST: listener.host,
      DB_NAME: 'jwt_startup_sentinel',
      DB_PASSWORD: 'jwt_startup_sentinel',
      DB_PORT: String(listener.port),
      DB_USERNAME: 'jwt_startup_sentinel',
      HOME: process.env.HOME,
      NODE_ENV: 'test',
      PATH: process.env.PATH,
      TS_NODE_PROJECT: join(apiRoot, 'tsconfig.json'),
      TS_NODE_TRANSPILE_ONLY: 'true',
    };
    if (secret !== undefined) {
      env.JWT_SECRET = secret;
    }
    return await runChild(
      process.execPath,
      [
        '-r',
        join(apiRoot, 'node_modules/ts-node/register'),
        '-r',
        join(apiRoot, 'node_modules/tsconfig-paths/register'),
        ...child.args,
      ],
      env,
      CHILD_TIMEOUT_MS,
      { cwd },
    );
  } finally {
    rmSync(cwd, { force: true, recursive: true });
  }
}

describe('API startup without JWT_SECRET, outside Jest, NODE_ENV=test', () => {
  // Positive control for the zero-connection assertions below: a TCP
  // connection to the listener is counted, so a count of 0 means that no
  // child connected, not that the listener cannot see connections.
  it('the counting listener counts a connection (control)', async () => {
    const before = listener.count();
    await new Promise<void>((resolveClosed, rejectConnect) => {
      const socket = connect(listener.port, listener.host);
      socket.once('error', rejectConnect);
      socket.once('close', () => resolveClosed());
    });
    expect(listener.count() - before).toBe(1);
  });

  describe.each([
    ['unset', undefined],
    ['empty', ''],
  ] as const)('JWT_SECRET %s', (_label, secret) => {
    it.each(CHILDREN.map((child) => [child.name, child] as const))(
      '%s refuses to start with its own message',
      async (_name, child) => {
        const before = listener.count();
        const run = await startChild(child, secret);
        const output = run.stdout + run.stderr;

        expect(run.timedOut).toBe(false);
        expect(run.status).not.toBe(0);
        expect(run.status).not.toBeNull();
        expect(output).toContain(message(child.className));
        expect(listener.count() - before).toBe(0);
        // Invariant 6: the child never sees or prints the run secret.
        const runSecret = process.env.JWT_SECRET ?? '';
        expect(runSecret.length > 0 && output.includes(runSecret)).toBe(false);
      },
      TEST_TIMEOUT_MS,
    );
  });
});

describe('the old placeholder secret is gone from the API source', () => {
  // Assembled from fragments, so this file does not match a search for it.
  const placeholder = ['test', 'only', 'placeholder', 'secret'].join('-');

  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory()
        ? walk(join(dir, entry.name))
        : [join(dir, entry.name)],
    );

  it('no file under apps/api/src contains it', () => {
    const srcRoot = join(apiRoot, 'src');
    const offenders = walk(srcRoot)
      .filter((file) => readFileSync(file, 'utf8').includes(placeholder))
      .map((file) => file.slice(srcRoot.length + 1))
      .sort();
    expect(offenders).toEqual([]);
  });
});
