# Project rules

- Use `getFidelityState` to display loyalty readiness and surplus; a balance above ten must still show a complete redeemable card.
- Keep legacy-card carryover opt-in per customer via `fidelidade_preservar_excedente`; the atomic redemption RPC subtracts ten for opted-in customers and retains the existing reset behavior for others.