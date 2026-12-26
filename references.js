"use strict";

const referenceStandards = {

  "Vitamin D": {
    unit: "IU",

    ageGroups: [
      { minAge: 19, maxAge: 120, upperLimit: 4000 }
    ],

    intakeSource: "Food, beverages and supplements",

    note: "Food and beverage intake is not included.",

    adverseEffects: [
      "Nausea and vomiting",
      "Muscle weakness",
      "High blood calcium",
      "Kidney problems"
    ],

    source: "NIH Office of Dietary Supplements",

    url: "https://ods.od.nih.gov/factsheets/VitaminD-Consumer/"
  },

  "Vitamin C": {
    unit: "mg",

    ageGroups: [
      { minAge: 19, maxAge: 120, upperLimit: 2000 }
    ],

    intakeSource: "Food, beverages and supplements",

    note: "Food and beverage intake is not included.",

    adverseEffects: [
      "Diarrhea",
      "Nausea",
      "Stomach cramps"
    ],

    source: "NIH Office of Dietary Supplements",

    url: "https://ods.od.nih.gov/factsheets/VitaminC-Consumer/"
  },

  "Calcium": {
    unit: "mg",

    ageGroups: [
      { minAge: 19, maxAge: 50, upperLimit: 2500 },
      { minAge: 51, maxAge: 120, upperLimit: 2000 }
    ],

    intakeSource: "Food, beverages and supplements",

    note: "Food and beverage intake is not included.",

    adverseEffects: [
      "Elevated calcium levels may be associated with nausea",
      "Constipation",
      "Impaired kidney function"
    ],

    source: "NIH Office of Dietary Supplements",

    url: "https://ods.od.nih.gov/factsheets/Calcium-Consumer/"
  },

  "Magnesium": {
    unit: "mg",

    ageGroups: [
      { minAge: 19, maxAge: 120, upperLimit: 350 }
    ],

    intakeSource: "Supplements and medications",

    note: "Medication intake is not included. This UL excludes magnesium naturally present in food.",

    adverseEffects: [
      "Diarrhea",
      "Nausea",
      "Abdominal cramping"
    ],

    source: "NIH Office of Dietary Supplements",

    url: "https://ods.od.nih.gov/factsheets/Magnesium-Consumer/"
  },

  "Zinc": {
    unit: "mg",

    ageGroups: [
      { minAge: 19, maxAge: 120, upperLimit: 40 }
    ],

    intakeSource: "Food, beverages and supplements",

    note: "Food and beverage intake is not included.",

    adverseEffects: [
      "Nausea",
      "Vomiting",
      "Headache",
      "Copper deficiency with prolonged excessive intake"
    ],

    source: "NIH Office of Dietary Supplements",

    url: "https://ods.od.nih.gov/factsheets/Zinc-Consumer/"
  }

};