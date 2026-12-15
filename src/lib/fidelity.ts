export const getFidelityState = (count: number) => {
  const total = Math.max(0, Math.floor(count));
  return {
    ready: total >= 10,
    filled: Math.min(total, 10),
    surplus: Math.max(0, total - 10),
  };
};