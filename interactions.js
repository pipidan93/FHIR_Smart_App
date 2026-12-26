// Currently, drug name matching is used, and it can be gradually upgraded to RxNorm code matching in the future.
"use strict";

const interactionRules = [

  {
    ingredient: "Vitamin D",

    medications: [
      "hydrochlorothiazide",
      "chlorthalidone",
      "indapamide",
      "microzide",
      "hygroton",
      "lozol"
    ],

    drugClass: "Thiazide or thiazide-like diuretics",

    risk: "The combination may increase blood calcium levels.",

    action: "Confirm current use with your pharmacist or clinician."
  },

  {
    ingredient: "Calcium",

    medications: [
      "levothyroxine",
      "synthroid",
      "levoxyl"
    ],

    drugClass: "Thyroid hormone replacement",

    risk: "Calcium carbonate may reduce levothyroxine absorption.",

    action: "Confirm the calcium formulation and medication timing with a pharmacist."
  },

  {
    ingredient: "Calcium",

    medications: [
      "ciprofloxacin",
      "cipro",
      "moxifloxacin",
      "gemifloxacin"
    ],

    drugClass: "Quinolone antibiotics",

    risk: "Calcium may reduce antibiotic absorption.",

    action: "Ask a pharmacist about medication timing."
  },

  {
    ingredient: "Magnesium",

    medications: [
      "doxycycline",
      "tetracycline",
      "ciprofloxacin",
      "levofloxacin"
    ],

    drugClass: "Certain antibiotics",

    risk: "Magnesium may reduce antibiotic absorption.",

    action: "Review supplement and medication timing with a pharmacist."
  },

  {
    ingredient: "Zinc",

    medications: [
      "ciprofloxacin",
      "levofloxacin",
      "doxycycline",
      "tetracycline"
    ],

    drugClass: "Certain antibiotics",

    risk: "Zinc may interfere with antibiotic absorption.",

    action: "Ask a pharmacist about medication timing."
  }

];


function checkInteractions(totals, medications) {

  const results = [];

  const seen = new Set();

  for (const item of totals) {

    if (!(item.amount > 0)) continue;

    for (const rule of interactionRules) {

      if (item.ingredient !== rule.ingredient) {
        continue;
      }

      for (const medication of medications) {

        const name = String(medication).toLowerCase();

        const matched = rule.medications.find(drug =>

          new RegExp(
            "\\b" + drug + "\\b",
            "i"
          ).test(name)

        );

        if (matched) {

          const key =
            rule.ingredient + "|" + matched;

          if (seen.has(key)) continue;

          seen.add(key);

          results.push({

            ingredient: rule.ingredient,

            medication: medication,

            drugClass: rule.drugClass,

            risk: rule.risk,

            action: rule.action,

            url: referenceStandards[
              rule.ingredient
            ].url

          });

        }

      }

    }

  }

  return results;

}