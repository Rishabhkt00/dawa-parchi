export interface DemoSample {
  id: string;
  label: string;
  transcript: string;
}

export const PRIMARY_DEMO_SAMPLE: DemoSample = {
  id: 'complete-hinglish',
  label: 'Complete instruction (Hinglish)',
  transcript: 'Paracetamol 500 mg, ek tablet subah aur shaam, khane ke baad, paanch din.',
};

export const EXTRA_DEMO_SAMPLES: DemoSample[] = [
  {
    id: 'missing-dose',
    label: 'Missing dose',
    transcript: 'Paracetamol 500 mg, subah shaam, khane ke baad, paanch din.',
  },
  {
    id: 'ambiguous-strength',
    label: 'Ambiguous strength (no unit)',
    transcript: 'Paracetamol 500, ek tablet subah shaam.',
  },
  {
    id: 'no-exact-times',
    label: 'No exact times (twice daily)',
    transcript: 'Take one tablet twice daily for five days.',
  },
  {
    id: 'no-duration',
    label: 'No duration',
    transcript: 'Ek tablet subah aur shaam khane ke baad.',
  },
  {
    id: 'devanagari',
    label: 'Devanagari full instruction',
    transcript: 'पैरासिटामोल 500 मिलीग्राम एक गोली सुबह और शाम खाने के बाद पांच दिन',
  },
  {
    id: 'eye-drops',
    label: 'Eye drops',
    transcript: 'Do drops dono aankhon mein, teen baar roz.',
  },
  {
    id: 'hinglish-1',
    label: 'Hinglish: Morning & evening',
    transcript: 'Ek tablet morning mein aur ek evening mein.',
  },
  {
    id: 'hinglish-2',
    label: 'Hinglish: After food only',
    transcript: 'Dawai khane ke baad leni hai.',
  },
  {
    id: 'hinglish-3',
    label: 'Hinglish: Bedtime capsule',
    transcript: 'One capsule raat ko before sleeping.',
  },
  {
    id: 'hinglish-4',
    label: 'Hinglish: Both times',
    transcript: 'Subah aur shaam, dono time.',
  },
  {
    id: 'hinglish-5',
    label: 'Hinglish: Duration only',
    transcript: 'Paanch din tak continue karna.',
  },
  {
    id: 'hinglish-6',
    label: 'Hinglish: Eye drops (simple)',
    transcript: 'Do drops dono aankhon mein.',
  },
];
