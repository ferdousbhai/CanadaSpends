type Text = { en: string; fr: string };

/** Names and everyday contents of each Statistics Canada function. */
export const FUNCTION_TEXT: Record<string, { name: Text; covers: Text }> = {
  "social-protection": {
    name: { en: "Social protection", fr: "Protection sociale" },
    covers: {
      en: "Old Age Security, child benefits, Employment Insurance, disability and social assistance",
      fr: "Sécurité de la vieillesse, allocations pour enfants, assurance-emploi, invalidité et aide sociale",
    },
  },
  health: {
    name: { en: "Health", fr: "Santé" },
    covers: {
      en: "Hospitals, doctors, public health, drug plans",
      fr: "Hôpitaux, médecins, santé publique, assurance médicaments",
    },
  },
  education: {
    name: { en: "Education", fr: "Enseignement" },
    covers: {
      en: "Schools, colleges, universities",
      fr: "Écoles, collèges, universités",
    },
  },
  "economic-affairs": {
    name: { en: "Economic affairs", fr: "Affaires économiques" },
    covers: {
      en: "Roads and transit, energy, farming, business support",
      fr: "Routes et transport en commun, énergie, agriculture, aide aux entreprises",
    },
  },
  "debt-interest": {
    name: { en: "Debt interest", fr: "Intérêts sur la dette" },
    covers: {
      en: "Interest paid by all governments",
      fr: "Intérêts payés par toutes les administrations",
    },
  },
  "general-public-services": {
    name: { en: "General government", fr: "Administration générale" },
    covers: {
      en: "Legislatures, tax collection, administration, foreign aid",
      fr: "Assemblées législatives, perception des impôts, administration, aide internationale",
    },
  },
  "public-order-and-safety": {
    name: { en: "Public order and safety", fr: "Ordre et sécurité publics" },
    covers: {
      en: "Police, fire protection, courts, prisons",
      fr: "Police, protection contre l'incendie, tribunaux, prisons",
    },
  },
  defence: {
    name: { en: "Defence", fr: "Défense" },
    covers: {
      en: "Armed Forces, civil defence, military aid abroad",
      fr: "Forces armées, défense civile, aide militaire à l'étranger",
    },
  },
  "environmental-protection": {
    name: { en: "Environment", fr: "Environnement" },
    covers: {
      en: "Waste, wastewater, pollution control, nature protection",
      fr: "Déchets, eaux usées, lutte contre la pollution, protection de la nature",
    },
  },
  "recreation-culture-religion": {
    name: { en: "Recreation and culture", fr: "Loisirs et culture" },
    covers: {
      en: "Sports facilities, arts and heritage, broadcasting",
      fr: "Installations sportives, arts et patrimoine, radiodiffusion",
    },
  },
  "housing-and-community": {
    name: { en: "Housing and community", fr: "Logement et collectivités" },
    covers: {
      en: "Housing development, water supply, some Indigenous programs",
      fr: "Aménagement du logement, alimentation en eau, certains programmes autochtones",
    },
  },
};
