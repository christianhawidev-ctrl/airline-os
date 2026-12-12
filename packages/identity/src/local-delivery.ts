import 'server-only';
import { loadConfig } from '../../config/src/index';
import type { ChallengeDelivery } from './service';

/** Explicit development-only delivery sink. It sends nothing over a network. */
export class LocalDeliverySimulator implements ChallengeDelivery {
  readonly simulated = true;
  readonly label = 'SIMULATED — local identity challenge delivery';
  readonly #messages: Array<Parameters<ChallengeDelivery['deliver']>[0]> = [];

  constructor() {
    if (loadConfig().NODE_ENV === 'production') throw new Error('LocalDeliverySimulator is prohibited in production.');
  }

  async deliver(message: Parameters<ChallengeDelivery['deliver']>[0]): Promise<void> {
    // In-memory local-only preview; durable encrypted outbox is the source for future retries.
    this.#messages.push(structuredClone(message));
  }

  /** Test/local tooling may inspect simulated messages; never expose this from a public route. */
  readForLocalInspection(): ReadonlyArray<Parameters<ChallengeDelivery['deliver']>[0]> {
    return this.#messages.map((message) => structuredClone(message));
  }
}
