---
owner: platform-team
---

# Data Flow

## Queues

Today retries are unbounded, which can flood the dead-letter queue.

![Service flow](diagram.svg){inline}

## Settlement

See the [goals](../01-overview.md#goals) for why settlement is exactly-once.
