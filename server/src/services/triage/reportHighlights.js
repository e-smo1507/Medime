const RANGE_NOTE = 'Commonly used adult range only; your lab’s reference range, age and sex matter.';

function fmt(value) {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(1)));
}

function result(flag, note, urgency = null) {
  return { flag, note, urgency };
}

const ANALYTES = [
  {
    key: 'hba1c',
    label: 'HbA1c',
    regex: /\b(?:hba1c|glycated\s*haemoglobin|glycated\s*hemoglobin|glycosylated\s*haemoglobin|glycosylated\s*hemoglobin)\b\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*%?/i,
    unit: '%',
    assess(value) {
      if (value >= 6.5) {
        return result('high', `A value of ${fmt(value)}% is in the diabetes range on a commonly used scale. It needs confirmation by a clinician; it is not a diagnosis by itself.`);
      }
      if (value >= 5.7) {
        return result('high', `A value of ${fmt(value)}% is above the commonly used normal range (prediabetes range). Discuss testing and lifestyle steps with a clinician.`);
      }
      return result('normal', `A value of ${fmt(value)}% is within the commonly used normal range.`);
    },
  },
  {
    key: 'fasting_glucose',
    label: 'Fasting glucose',
    regex: /\b(?:fasting\s*(?:blood\s*)?(?:glucose|sugar)|fbs|fasting\s*plasma\s*glucose)\b\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(?:mg\s*\/?\s*dl)?/i,
    unit: 'mg/dL',
    assess(value) {
      if (value < 70) return result('low', 'A fasting glucose below 70 mg/dL is low. If you feel shaky, sweaty or confused, seek medical advice quickly.', 'urgent');
      if (value >= 300) return result('high', 'A fasting glucose this high needs same-day medical review.', 'urgent');
      if (value >= 126) return result('high', 'A fasting glucose of 126 mg/dL or more is in the diabetes range on a commonly used scale. It needs confirmation by a clinician.', 'routine');
      if (value >= 100) return result('high', 'A fasting glucose of 100–125 mg/dL is above the commonly used normal range. Discuss prediabetes testing with a clinician.', 'routine');
      return result('normal', 'A fasting glucose below 100 mg/dL is within the commonly used normal range.');
    },
  },
  {
    key: 'hemoglobin',
    label: 'Hemoglobin',
    regex: /\b(?:ha?emoglobin|\bhb\b)\b\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(g\s*\/?\s*(?:dl|l))?/i,
    unit: 'g/dL',
    normalize(value, match) {
      const unit = (match[1] || '').toLowerCase().replace(/\s/g, '');
      return unit === 'g/l' || value > 25 ? value / 10 : value;
    },
    assess(value) {
      if (value < 7) return result('low', `A hemoglobin of ${fmt(value)} g/dL is very low and needs urgent medical review.`, 'urgent');
      if (value < 10) return result('low', `A hemoglobin of ${fmt(value)} g/dL is low. Discuss the cause and iron studies with a clinician.`, 'routine');
      if (value < 12) return result('low', `A hemoglobin of ${fmt(value)} g/dL is below the commonly used adult range. Your clinician will interpret it with your age and sex.`, 'routine');
      if (value > 17.5) return result('high', `A hemoglobin of ${fmt(value)} g/dL is above the commonly used adult range. Discuss it with a clinician.`, 'routine');
      return result('normal', `A hemoglobin of ${fmt(value)} g/dL is within the commonly used adult range.`);
    },
  },
  {
    key: 'platelets',
    label: 'Platelets',
    regex: /\b(?:platelet(?:s)?(?:\s*count)?|plt)\b\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(?:\/\s*[a-zµ]+\s*|\s*x\s*10\s*\^?\s*9\s*\/?\s*l)?/i,
    unit: '×10³/µL',
    normalize(value) {
      // Some labs report platelets as 1,50,000 /µL rather than 150 ×10³/µL.
      return value > 2000 ? value / 1000 : value;
    },
    assess(value) {
      if (value < 20) return result('low', `A platelet count of ${fmt(value)} ×10³/µL is dangerously low. Go to an emergency department now.`, 'emergency');
      if (value < 50) return result('low', `A platelet count of ${fmt(value)} ×10³/µL is very low and needs urgent medical review.`, 'urgent');
      if (value < 150) return result('low', `A platelet count of ${fmt(value)} ×10³/µL is below the commonly used range. Discuss it with a clinician.`, 'routine');
      if (value > 450) return result('high', `A platelet count of ${fmt(value)} ×10³/µL is above the commonly used range. Discuss it with a clinician.`, 'routine');
      return result('normal', `A platelet count of ${fmt(value)} ×10³/µL is within the commonly used range.`);
    },
  },
  {
    key: 'wbc',
    label: 'White blood cells (WBC)',
    regex: /\b(?:wbc|white\s*blood\s*(?:cell|count)|leucocyte(?:s)?|leukocyte(?:s)?)\b\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(?:\/\s*[a-zµ]+\s*|\s*x\s*10\s*\^?\s*9\s*\/?\s*l)?/i,
    unit: '×10³/µL',
    normalize(value) {
      return value > 2000 ? value / 1000 : value;
    },
    assess(value) {
      if (value > 20 || value < 2) return result(value > 20 ? 'high' : 'low', `A WBC count of ${fmt(value)} ×10³/µL is far outside the commonly used range and needs urgent medical review.`, 'urgent');
      if (value > 11) return result('high', `A WBC count of ${fmt(value)} ×10³/µL is above the commonly used range. It can rise with infection or inflammation; discuss it with a clinician.`, 'routine');
      if (value < 4) return result('low', `A WBC count of ${fmt(value)} ×10³/µL is below the commonly used range. Discuss it with a clinician.`, 'routine');
      return result('normal', `A WBC count of ${fmt(value)} ×10³/µL is within the commonly used range.`);
    },
  },
  {
    key: 'creatinine',
    label: 'Creatinine',
    regex: /\b(?:serum\s*)?creatinine\b\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(mg\s*\/?\s*dl|µmol\s*\/?\s*l|umol\s*\/?\s*l)?/i,
    unit: 'mg/dL',
    normalize(value, match) {
      const unit = (match[1] || '').toLowerCase().replace(/\s/g, '');
      return unit.includes('mol') ? value / 88.4 : value;
    },
    assess(value) {
      if (value > 2) return result('high', `A creatinine of ${fmt(value)} mg/dL is well above the commonly used range and needs urgent medical review.`, 'urgent');
      if (value > 1.3) return result('high', `A creatinine of ${fmt(value)} mg/dL is above the commonly used range. Discuss kidney function with a clinician.`, 'routine');
      if (value < 0.5) return result('low', `A creatinine of ${fmt(value)} mg/dL is below the commonly used range. Your clinician will interpret it with your muscle mass and diet.`, 'routine');
      return result('normal', `A creatinine of ${fmt(value)} mg/dL is within the commonly used adult range.`);
    },
  },
  {
    key: 'tsh',
    label: 'TSH',
    regex: /\b(?:tsh|thyroid\s*stimulating\s*hormone)\b\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(miu\s*\/?\s*l|µiu\s*\/?\s*ml|uiu\s*\/?\s*ml)?/i,
    unit: 'mIU/L',
    assess(value) {
      if (value > 10) return result('high', `A TSH of ${fmt(value)} mIU/L is well above the commonly used range. Discuss thyroid testing and treatment with a clinician.`, 'routine');
      if (value > 4) return result('high', `A TSH of ${fmt(value)} mIU/L is above the commonly used range. A clinician will interpret it with your symptoms and free T4.`, 'routine');
      if (value < 0.4) return result('low', `A TSH of ${fmt(value)} mIU/L is below the commonly used range. Discuss it with a clinician.`, 'routine');
      return result('normal', `A TSH of ${fmt(value)} mIU/L is within the commonly used range.`);
    },
  },
  {
    key: 'ldl',
    label: 'LDL cholesterol',
    regex: /\b(?:ldl(?:\s*-\s*c)?(?:\s*cholesterol)?|low[- ]density\s*lipoprotein)\b\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(mg\s*\/?\s*dl)?/i,
    unit: 'mg/dL',
    assess(value) {
      if (value >= 160) return result('high', `An LDL of ${fmt(value)} mg/dL is high on commonly used ranges. Discuss your overall heart risk with a clinician.`, 'routine');
      if (value >= 100) return result('high', `An LDL of ${fmt(value)} mg/dL is above the commonly used optimal level. Your target depends on your overall heart risk.`, 'routine');
      return result('normal', `An LDL of ${fmt(value)} mg/dL is within the commonly used optimal range.`);
    },
  },
  {
    key: 'total_cholesterol',
    label: 'Total cholesterol',
    regex: /\b(?:total\s*cholesterol|cholesterol\s*[-–—]\s*total|serum\s*cholesterol)\b\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(mg\s*\/?\s*dl)?/i,
    unit: 'mg/dL',
    assess(value) {
      if (value >= 240) return result('high', `A total cholesterol of ${fmt(value)} mg/dL is high on commonly used ranges. Discuss it with a clinician.`, 'routine');
      if (value >= 200) return result('high', `A total cholesterol of ${fmt(value)} mg/dL is borderline high on commonly used ranges. Discuss it with a clinician.`, 'routine');
      return result('normal', `A total cholesterol of ${fmt(value)} mg/dL is within the commonly used desirable range.`);
    },
  },
  {
    key: 'triglycerides',
    label: 'Triglycerides',
    regex: /\b(?:triglycerides?|tg)\b\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(mg\s*\/?\s*dl)?/i,
    unit: 'mg/dL',
    assess(value) {
      if (value >= 500) return result('high', `A triglyceride level of ${fmt(value)} mg/dL is very high and needs prompt medical review.`, 'urgent');
      if (value >= 200) return result('high', `A triglyceride level of ${fmt(value)} mg/dL is high on commonly used ranges. Discuss it with a clinician.`, 'routine');
      if (value >= 150) return result('high', `A triglyceride level of ${fmt(value)} mg/dL is borderline high on commonly used ranges.`, 'routine');
      return result('normal', `A triglyceride level of ${fmt(value)} mg/dL is within the commonly used normal range.`);
    },
  },
  {
    key: 'vitamin_d',
    label: 'Vitamin D (25-OH)',
    regex: /\b(?:25\s*[-–]?\s*oh\s*vitamin\s*d|vitamin\s*d(?:\s*\(25\s*[-–]?\s*oh\))?|25\s*[-–]?\s*hydroxy\s*vitamin\s*d)\b\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(ng\s*\/?\s*ml|nmol\s*\/?\s*l)?/i,
    unit: 'ng/mL',
    normalize(value, match) {
      const unit = (match[1] || '').toLowerCase().replace(/\s/g, '');
      return unit.includes('nmol') ? value / 2.5 : value;
    },
    assess(value) {
      if (value < 12) return result('low', `A vitamin D level of ${fmt(value)} ng/mL is low. Discuss supplementation with a clinician.`, 'routine');
      if (value < 20) return result('low', `A vitamin D level of ${fmt(value)} ng/mL is low on commonly used ranges.`, 'routine');
      if (value < 30) return result('low', `A vitamin D level of ${fmt(value)} ng/mL is borderline low on commonly used ranges.`, 'routine');
      if (value > 100) return result('high', `A vitamin D level of ${fmt(value)} ng/mL is high. Check whether you are taking supplements and discuss with a clinician.`, 'routine');
      return result('normal', `A vitamin D level of ${fmt(value)} ng/mL is within the commonly used sufficient range.`);
    },
  },
  {
    key: 'vitamin_b12',
    label: 'Vitamin B12',
    regex: /\b(?:vitamin\s*b\s*12|vit\s*b\s*12|b12)\b\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(pg\s*\/?\s*ml|pmol\s*\/?\s*l)?/i,
    unit: 'pg/mL',
    normalize(value, match) {
      const unit = (match[1] || '').toLowerCase().replace(/\s/g, '');
      return unit.includes('pmol') ? value / 0.738 : value;
    },
    assess(value) {
      if (value < 150) return result('low', `A vitamin B12 level of ${fmt(value)} pg/mL is low. Discuss testing the cause and replacement with a clinician.`, 'routine');
      if (value < 200) return result('low', `A vitamin B12 level of ${fmt(value)} pg/mL is borderline low.`, 'routine');
      return result('normal', `A vitamin B12 level of ${fmt(value)} pg/mL is within the commonly used normal range.`);
    },
  },
  {
    key: 'spo2',
    label: 'SpO₂ (oxygen saturation)',
    regex: /\b(?:spo2|sp\s*o2|oxygen\s*saturation|o2\s*sat)\b\s*[:\-]?\s*(\d{2,3})\s*%?/i,
    unit: '%',
    assess(value) {
      if (value <= 90) return result('low', `An oxygen saturation of ${fmt(value)}% is low. Go to an emergency department now.`, 'emergency');
      if (value <= 94) return result('low', `An oxygen saturation of ${fmt(value)}% is below the commonly used normal range. Get a same-day medical review.`, 'urgent');
      return result('normal', `An oxygen saturation of ${fmt(value)}% is within the commonly used normal range.`);
    },
  },
  {
    key: 'temperature',
    label: 'Temperature',
    regex: /\b(?:body\s*)?(?:temperature|temp)\b\s*[:\-]?\s*(\d{2,3}(?:\.\d+)?)\s*(°?\s*[fc])?/i,
    unit: '°F',
    normalize(value, match) {
      const unit = (match[1] || '').toLowerCase().replace(/[°\s]/g, '');
      return unit === 'c' || value < 50 ? (value * 9) / 5 + 32 : value;
    },
    assess(value) {
      if (value >= 104) return result('high', `A temperature of ${fmt(value)}°F is high and needs same-day medical review, especially with confusion, rash, stiff neck or breathlessness.`, 'urgent');
      if (value >= 100.4) return result('high', `A temperature of ${fmt(value)}°F is a fever. How long it lasts and what accompanies it matters more than the number alone.`, 'routine');
      if (value < 95) return result('low', `A temperature of ${fmt(value)}°F is low. If you feel cold, drowsy or confused, seek urgent care.`, 'urgent');
      return result('normal', `A temperature of ${fmt(value)}°F is within the commonly used normal range.`);
    },
  },
];

function findBloodPressure(text) {
  const match = /\b(?:bp|blood\s*pressure)\b\s*[:\-]?\s*(\d{2,3})\s*\/\s*(\d{2,3})/i.exec(text);
  if (!match) return null;
  const systolic = Number(match[1]);
  const diastolic = Number(match[2]);
  if (systolic < 50 || systolic > 300 || diastolic < 30 || diastolic > 200) return null;
  return { systolic, diastolic };
}

function assessBloodPressure({ systolic, diastolic }) {
  if (systolic >= 180 || diastolic >= 120) {
    return result('high', 'A blood pressure this high needs urgent medical review, especially with chest pain, breathlessness, weakness or vision changes.', 'emergency');
  }
  if (systolic >= 140 || diastolic >= 90) {
    return result('high', 'This reading is above the commonly used home threshold (140/90). One reading does not diagnose high blood pressure; repeat it and discuss with a clinician.', 'routine');
  }
  if (systolic < 90 || diastolic < 60) {
    return result('low', 'This reading is low on commonly used ranges. If you feel dizzy or faint, sit or lie down and seek advice.', 'routine');
  }
  return result('normal', 'This reading is within the commonly used normal range.');
}

function runAnalyte(analyte, text) {
  const match = analyte.regex.exec(text);
  if (!match) return null;
  const raw = Number(match[1]);
  if (!Number.isFinite(raw)) return null;
  const value = analyte.normalize ? analyte.normalize(raw, match) : raw;
  if (!Number.isFinite(value) || value <= 0) return null;
  const assessment = analyte.assess(value);
  if (!assessment) return null;
  return {
    key: analyte.key,
    label: analyte.label,
    value: `${fmt(value)} ${analyte.unit}`,
    flag: assessment.flag,
    note: `${assessment.note} ${RANGE_NOTE}`,
    urgency: assessment.urgency || null,
  };
}

/**
 * Pull a handful of common lab values out of uploaded report text.
 * This is a reading aid, not an interpretation. The full text still goes to
 * the clinician and (when configured) to the AI model.
 */
export function extractReportHighlights(reports = []) {
  const text = reports
    .map((report) => [report?.extractedText, report?.notes].filter(Boolean).join('\n'))
    .filter(Boolean)
    .join('\n');

  const highlights = [];
  const reasons = [];
  let urgency = null;

  if (!text.trim()) return { highlights, reasons, urgency };

  for (const analyte of ANALYTES) {
    const item = runAnalyte(analyte, text);
    if (!item) continue;
    highlights.push({
      label: item.label,
      value: item.value,
      flag: item.flag,
      note: item.note,
    });
    // Routine findings are shown in the highlights list but do not raise the
    // consultation's urgency. Only urgent/emergency values do that.
    if (item.urgency === 'urgent' || item.urgency === 'emergency') {
      reasons.push(`${item.label} is ${item.value}, which needs ${item.urgency === 'emergency' ? 'emergency' : 'urgent'} medical review.`);
      if (item.urgency === 'emergency') urgency = 'emergency';
      else if (urgency !== 'emergency') urgency = 'urgent';
    }
  }

  const bp = findBloodPressure(text);
  if (bp) {
    const assessment = assessBloodPressure(bp);
    highlights.push({
      label: 'Blood pressure',
      value: `${bp.systolic}/${bp.diastolic} mmHg`,
      flag: assessment.flag,
      note: `${assessment.note} ${RANGE_NOTE}`,
    });
    if (assessment.urgency === 'urgent' || assessment.urgency === 'emergency') {
      reasons.push(`Blood pressure is ${bp.systolic}/${bp.diastolic} mmHg, which needs ${assessment.urgency === 'emergency' ? 'emergency' : 'urgent'} medical review.`);
      if (assessment.urgency === 'emergency') urgency = 'emergency';
      else if (urgency !== 'emergency') urgency = 'urgent';
    }
  }

  return {
    highlights: highlights.slice(0, 12),
    reasons,
    urgency,
  };
}
