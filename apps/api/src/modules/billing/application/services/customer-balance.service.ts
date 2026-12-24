import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import { CustomersService } from '../../../customers/application/services/customers.service';
import {
  computeCustomerBalance,
  CustomerBalance,
  NON_RECEIVABLE_PAYMENT_STATUSES,
} from '../../domain/customer-balance';
import { InvoiceEntity } from '../../infrastructure/persistence/invoice.entity';

// One customer's balance (Customer History & Loyalty spec §4.3). Read-only:
// no lock, no audit event. One statement supplies every figure, so they come
// from one snapshot (§4.2 rule 3); the sum is done here, not in SQL, so the
// amount-due formula exists once. The order's status is never read (§4.2
// rule 5).
@Injectable()
export class CustomerBalanceService {
  constructor(
    private readonly customersService: CustomersService,
    @InjectRepository(InvoiceEntity)
    private readonly invoiceRepository: Repository<InvoiceEntity>,
  ) {}

  // `null` for a missing customer; another tenant's customer is missing.
  async getBalance(
    customerId: string,
    tenantId: string | null,
  ): Promise<CustomerBalance | null> {
    if (tenantId === null) {
      return null;
    }
    const customer = await this.customersService.getCustomer(
      customerId,
      tenantId,
    );
    if (!customer) {
      return null;
    }
    const receivable = await this.invoiceRepository.find({
      select: { id: true, amountPaidMinorUnits: true, totalMinorUnits: true },
      where: {
        customerId,
        tenantId,
        paymentStatus: Not(In([...NON_RECEIVABLE_PAYMENT_STATUSES])),
      },
    });
    return computeCustomerBalance(receivable);
  }
}
