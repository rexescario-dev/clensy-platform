import { BadRequestException } from '@nestjs/common';
import { LaundryLogisticsStatus } from './laundry-logistics-status';

const S = LaundryLogisticsStatus;

export type LegVerb =
  'assign staff' | 'cancel' | 'complete' | 'fail' | 'schedule' | 'start';

// The single authoritative encoding of the spec §4.4 table (plan decision f).
// Any (verb, from) pair not listed is illegal. Fee change does not consult it.
const MATRIX: Readonly<
  Record<
    LegVerb,
    Readonly<Partial<Record<LaundryLogisticsStatus, LaundryLogisticsStatus>>>
  >
> = {
  'assign staff': {
    [S.UNSCHEDULED]: S.UNSCHEDULED,
    [S.SCHEDULED]: S.SCHEDULED,
    [S.EN_ROUTE]: S.EN_ROUTE,
    [S.FAILED]: S.FAILED,
  },
  cancel: {
    [S.UNSCHEDULED]: S.CANCELLED,
    [S.SCHEDULED]: S.CANCELLED,
    [S.EN_ROUTE]: S.CANCELLED,
    [S.FAILED]: S.CANCELLED,
  },
  complete: { [S.EN_ROUTE]: S.COMPLETED },
  fail: { [S.SCHEDULED]: S.FAILED, [S.EN_ROUTE]: S.FAILED },
  schedule: {
    [S.UNSCHEDULED]: S.SCHEDULED,
    [S.SCHEDULED]: S.SCHEDULED,
    [S.FAILED]: S.SCHEDULED,
  },
  start: { [S.SCHEDULED]: S.EN_ROUTE },
};

export class LaundryLogisticsLegPolicy {
  // Returns the target status, or throws if the verb is illegal from `from`.
  assert(verb: LegVerb, from: LaundryLogisticsStatus): LaundryLogisticsStatus {
    const to = MATRIX[verb][from];
    if (to === undefined) {
      throw new BadRequestException(
        `Laundry logistics leg cannot ${verb} from ${from}`,
      );
    }
    return to;
  }
}
