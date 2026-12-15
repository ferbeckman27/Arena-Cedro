import { describe, it, expect } from "vitest";
import { getFidelityState } from "@/lib/fidelity";

describe("fidelidade com excedentes", () => {
  it("libera o cartão do Denilson com 12 jogos e mantém 2 excedentes", () => {
    expect(getFidelityState(12)).toEqual({ ready: true, filled: 10, surplus: 2 });
  });
  it("não libera resgate com apenas 8 jogos", () => {
    expect(getFidelityState(8)).toEqual({ ready: false, filled: 8, surplus: 0 });
  });
  it("completa o cartão exatamente aos 10 jogos", () => {
    expect(getFidelityState(10)).toEqual({ ready: true, filled: 10, surplus: 0 });
  });
  it("mostra apenas as duas bolinhas no próximo cartão após consumir dez", () => {
    expect(getFidelityState(12 - 10)).toEqual({ ready: false, filled: 2, surplus: 0 });
  });
});