import { DataSource, EntityManager, In } from 'typeorm';
import { AdminScope } from '../../../../platform/auth/domain/admin-scope';
import { AdminsService } from '../../application/services/admins.service';
import { AdminUserEntity } from '../../infrastructure/persistence/admin-user.entity';

// #42 plan decision k: the staff reads the logistics core and the
// assignable-staff query use. Mocked level-1 tests prove the query shape
// (tenant scope, TENANT scope, active filter, ordering, the caller's
// manager). The real-Postgres proof is `logistics.service.e2e-spec.ts`
// case 10 and the staff cases of case 7.
describe('AdminsService staff reads (#42 decision k)', () => {
  let repository: { find: jest.Mock; findBy: jest.Mock };
  let dataSource: { getRepository: jest.Mock };
  let manager: { findOne: jest.Mock };
  let service: AdminsService;

  beforeEach(() => {
    repository = { find: jest.fn(), findBy: jest.fn() };
    dataSource = { getRepository: jest.fn(() => repository) };
    manager = { findOne: jest.fn() };
    service = new AdminsService(dataSource as unknown as DataSource, {
      log: jest.fn(),
    });
  });

  describe('findAssignableStaff', () => {
    it("reads an active TENANT-scoped account of the tenant on the caller's manager", async () => {
      manager.findOne.mockResolvedValue({
        email: 'a@example.com',
        id: 's-1',
        isActive: true,
      });

      await expect(
        service.findAssignableStaff(
          manager as unknown as EntityManager,
          's-1',
          't-a',
        ),
      ).resolves.toEqual({ email: 'a@example.com', id: 's-1', isActive: true });
      expect(manager.findOne).toHaveBeenCalledWith(AdminUserEntity, {
        select: { email: true, id: true, isActive: true },
        where: {
          id: 's-1',
          tenantId: 't-a',
          isActive: true,
          scope: AdminScope.TENANT,
        },
      });
      expect(dataSource.getRepository).not.toHaveBeenCalled();
    });

    it('returns null when no such account exists', async () => {
      manager.findOne.mockResolvedValue(null);
      await expect(
        service.findAssignableStaff(
          manager as unknown as EntityManager,
          's-1',
          't-a',
        ),
      ).resolves.toBeNull();
    });
  });

  describe('listAssignableStaff', () => {
    it('lists active TENANT-scoped accounts of the tenant by email, as { id, email }', async () => {
      repository.find.mockResolvedValue([
        { email: 'a@example.com', id: 's-1' },
        { email: 'b@example.com', id: 's-2' },
      ]);

      await expect(service.listAssignableStaff('t-a')).resolves.toEqual([
        { email: 'a@example.com', id: 's-1' },
        { email: 'b@example.com', id: 's-2' },
      ]);
      expect(dataSource.getRepository).toHaveBeenCalledWith(AdminUserEntity);
      expect(repository.find).toHaveBeenCalledWith({
        order: { email: 'ASC', id: 'ASC' },
        select: { email: true, id: true },
        where: { isActive: true, scope: AdminScope.TENANT, tenantId: 't-a' },
      });
    });
  });

  describe('findStaffByIds', () => {
    it('returns accounts of the tenant by id, active or not', async () => {
      repository.find.mockResolvedValue([
        { email: 'a@example.com', id: 's-1', isActive: false },
      ]);

      await expect(
        service.findStaffByIds('t-a', ['s-1', 's-2']),
      ).resolves.toEqual([
        { email: 'a@example.com', id: 's-1', isActive: false },
      ]);
      expect(repository.find).toHaveBeenCalledWith({
        order: { email: 'ASC', id: 'ASC' },
        select: { email: true, id: true, isActive: true },
        where: { id: In(['s-1', 's-2']), tenantId: 't-a' },
      });
    });

    it('returns [] without querying for no ids', async () => {
      await expect(service.findStaffByIds('t-a', [])).resolves.toEqual([]);
      expect(repository.find).not.toHaveBeenCalled();
    });
  });
});
