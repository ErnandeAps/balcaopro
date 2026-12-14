import { z } from "zod";

export const optionalText = z.string().trim().max(500).transform((v) => v || null);
export const money = z.string().trim().regex(/^\d{1,8}([.,]\d{1,2})?$/).transform((v) => v.replace(",", "."));
export const quantity = z.string().trim().regex(/^\d{1,9}([.,]\d{1,3})?$/).transform((v) => v.replace(",", "."));
export const dateValue = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}).transform((value) => new Date(`${value}T00:00:00.000Z`));

export const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
