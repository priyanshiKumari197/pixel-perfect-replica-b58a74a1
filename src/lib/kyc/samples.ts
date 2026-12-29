import anouk from "@/assets/samples/anouk-delacroy.jpg.asset.json";
import dorian from "@/assets/samples/dorian-hale.jpg.asset.json";
import ilsePdf from "@/assets/samples/ilse-varnholt.pdf.asset.json";
import ilse from "@/assets/samples/ilse-varnholt.jpg.asset.json";
import mira from "@/assets/samples/mira-solenne.jpg.asset.json";
import tomas from "@/assets/samples/tomas-arkwell.jpg.asset.json";
import type { DocumentType } from "./types";

export interface SampleDocument {
  id: string;
  fileUrl: string;
  imageUrl: string;
  fileName: string;
  documentType: DocumentType;
  condition: string;
  person: { fullName: string; dateOfBirth: string; email: string; phone: string; address: string; city: string };
}

const person = (fullName: string, dateOfBirth: string, address: string, city: string) => ({
  fullName,
  dateOfBirth,
  email: `${fullName.toLowerCase().replace(/\s+/g, ".")}@example.com`,
  phone: "+00 555 010 0142",
  address,
  city,
});

/** Invented people and countries. None of these documents exists. */
export const SAMPLES: SampleDocument[] = [
  { id: "mira", fileUrl: mira.url, imageUrl: mira.url, fileName: "mira-solenne.jpg", documentType: "identity_card", condition: "Clear photo", person: person("Mira Solenne", "1991-04-14", "14 Lantern Quay", "Eldor") },
  { id: "tomas", fileUrl: tomas.url, imageUrl: tomas.url, fileName: "tomas-arkwell.jpg", documentType: "passport", condition: "Clear photo", person: person("Tomas Arkwell", "1984-11-27", "8 Harrow Steps", "Veyra City") },
  { id: "ilse", fileUrl: ilsePdf.url, imageUrl: ilse.url, fileName: "ilse-varnholt.pdf", documentType: "residence_permit", condition: "PDF scan", person: person("Ilse Varnholt", "1996-07-08", "21 Tern Street", "Norrland Bay") },
  { id: "anouk", fileUrl: anouk.url, imageUrl: anouk.url, fileName: "anouk-delacroy.jpg", documentType: "identity_card", condition: "Tilted scan", person: person("Anouk Delacroy", "1988-02-19", "3 Copper Row", "Eldor") },
  { id: "dorian", fileUrl: dorian.url, imageUrl: dorian.url, fileName: "dorian-hale.jpg", documentType: "identity_card", condition: "Stained number", person: person("Dorian Hale", "1979-09-03", "57 Mill Terrace", "Eldor") },
];

export async function loadSample(sample: SampleDocument): Promise<File> {
  const response = await fetch(sample.fileUrl);
  if (!response.ok) throw new Error("The sample couldn't be loaded. Try again.");
  const blob = await response.blob();
  return new File([blob], sample.fileName, { type: blob.type });
}
