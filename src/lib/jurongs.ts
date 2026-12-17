/** Jurong yang dilayani / dipantau di Wilayah Intervensi. */
export const JURONG_OPTIONS = [
  "Ulee Jurong Kemuning",
  "Ulee Jurong Seroja",
  "Ulee Jurong Sedap Malam",
  "Ulee Jurong Mawar",
  "Ulee Jurong Melatika",
] as const;

export type JurongName = (typeof JURONG_OPTIONS)[number];
