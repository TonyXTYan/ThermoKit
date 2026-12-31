# Synthetic token support and truncation (draft claim)

Refs #40. Explicit dependency on reviewed #45 exact `3ada0bc6a1c56b94cef0ebc5633840ffeec12f47`; actual reuse of syntheticSoftmax/sampleCanonical. Staged deterministic rank/top-k, conditional nucleus smallest prefix, retained/excluded support/log mass, entropy/effective vocabulary and conditional KL identity, supplied uniform/seeded sampling, explicit threshold uncertainty. Synthetic scores only; not physical temperature or real model internals. Claim only; runtime and validation pending. No production lab or Pages.
