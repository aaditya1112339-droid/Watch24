import type { CountryProfile, DetectedLocation } from '../types/watch24';

export interface EmergencyNumbersInfo {
  police: string;
  ambulance: string;
  fire: string;
  universal?: string;
  localNotes?: string;
  localHelplines?: Array<{ label: string; number: string }>;
  areaMatched?: string;
}

const COUNTRY_EMERGENCY_MAP: Record<string, EmergencyNumbersInfo> = {
  // South Asia
  NP: {
    police: '100',
    ambulance: '102',
    fire: '101',
    universal: '100 / 112',
    localHelplines: [
      { label: 'Traffic Police', number: '103' },
      { label: 'Armed Police', number: '1114' },
      { label: 'Tourist Police', number: '1144' },
      { label: 'Child Helpline', number: '1098' },
    ],
    localNotes: 'Nepal Police (100), Fire Brigade (101), Ambulance (102). Red Cross Ambulance in Kathmandu: 01-4228094.',
  },
  IN: {
    police: '100 / 112',
    ambulance: '108 / 102',
    fire: '101',
    universal: '112',
    localHelplines: [
      { label: 'Disaster Management', number: '1078' },
      { label: 'Women Helpline', number: '1091' },
      { label: 'Highway Patrol', number: '1033' },
    ],
    localNotes: 'Unified Emergency Response Support System (ERSS) 112 works nationwide alongside Police (100), Fire (101), and Ambulance (102/108).',
  },
  PK: {
    police: '15',
    ambulance: '1122 / 115',
    fire: '16',
    universal: '1122',
    localHelplines: [
      { label: 'Edhi Ambulance', number: '115' },
      { label: 'Motorway Police', number: '130' },
    ],
    localNotes: 'Rescue 1122 operates in Punjab, KP, Sindh, and major cities; Edhi Ambulance 115 operates nationwide.',
  },
  BD: {
    police: '999',
    ambulance: '999 / 199',
    fire: '999 / 16163',
    universal: '999',
    localHelplines: [{ label: 'Health Call Center', number: '16263' }],
    localNotes: 'National Emergency Service 999 connects Police, Fire Service & Civil Defence, and Ambulance.',
  },
  LK: {
    police: '119',
    ambulance: '1990',
    fire: '110',
    universal: '119',
    localNotes: 'Suwa Seriya Free Ambulance (1990) operates island-wide alongside Police (119) and Fire (110).',
  },
  BT: { police: '113', ambulance: '112', fire: '110', universal: '112' },
  MV: { police: '119', ambulance: '102', fire: '118', universal: '119' },
  AF: { police: '119', ambulance: '102', fire: '119', universal: '119' },

  // North America
  US: {
    police: '911',
    ambulance: '911',
    fire: '911',
    universal: '911',
    localHelplines: [
      { label: 'City Non-Emergency', number: '311' },
      { label: 'Mental Health Crisis', number: '988' },
      { label: 'Poison Control', number: '1-800-222-1222' },
    ],
    localNotes: '911 routes automatically to your local county/city Police, EMS Ambulance, and Fire dispatch.',
  },
  CA: {
    police: '911',
    ambulance: '911',
    fire: '911',
    universal: '911',
    localHelplines: [
      { label: 'Municipal Services', number: '311' },
      { label: 'Crisis Helpline', number: '988' },
    ],
    localNotes: '911 dispatches local Municipal/RCMP Police, Ambulance, and Fire services.',
  },
  MX: {
    police: '911',
    ambulance: '911',
    fire: '911',
    universal: '911',
    localHelplines: [{ label: 'Red Cross (Cruz Roja)', number: '065' }],
  },

  // Europe & UK
  GB: {
    police: '999 / 112',
    ambulance: '999 / 112',
    fire: '999 / 112',
    universal: '999',
    localHelplines: [
      { label: 'Police Non-Emergency', number: '101' },
      { label: 'NHS Medical Advice', number: '111' },
    ],
    localNotes: 'Both 999 and 112 connect to local UK Police, Ambulance, Fire Brigade, and Coastguard.',
  },
  IE: { police: '999 / 112', ambulance: '999 / 112', fire: '999 / 112', universal: '112' },
  DE: { police: '110', ambulance: '112', fire: '112', universal: '112' },
  FR: {
    police: '17',
    ambulance: '15',
    fire: '18',
    universal: '112',
    localNotes: 'SAMU Ambulance (15), Police (17), Sapeurs-Pompiers Fire (18), EU Emergency (112).',
  },
  IT: { police: '112 / 113', ambulance: '118 / 112', fire: '115 / 112', universal: '112' },
  ES: { police: '091 / 112', ambulance: '061 / 112', fire: '080 / 112', universal: '112' },
  PT: { police: '112', ambulance: '112', fire: '112', universal: '112' },
  NL: { police: '112', ambulance: '112', fire: '112', universal: '112' },
  BE: { police: '101 / 112', ambulance: '112', fire: '112', universal: '112' },
  CH: { police: '117', ambulance: '144', fire: '118', universal: '112' },
  AT: { police: '133', ambulance: '144', fire: '122', universal: '112' },
  SE: { police: '112', ambulance: '112', fire: '112', universal: '112' },
  NO: { police: '112', ambulance: '113', fire: '110', universal: '112' },
  DK: { police: '112', ambulance: '112', fire: '112', universal: '112' },
  FI: { police: '112', ambulance: '112', fire: '112', universal: '112' },
  PL: { police: '997 / 112', ambulance: '999 / 112', fire: '998 / 112', universal: '112' },
  UA: { police: '102', ambulance: '103', fire: '101', universal: '112' },
  RU: { police: '102', ambulance: '103', fire: '101', universal: '112' },
  TR: { police: '112 / 155', ambulance: '112', fire: '112 / 110', universal: '112' },
  GR: { police: '100', ambulance: '166', fire: '199', universal: '112' },
  RO: { police: '112', ambulance: '112', fire: '112', universal: '112' },
  CZ: { police: '158', ambulance: '155', fire: '150', universal: '112' },
  HU: { police: '107', ambulance: '104', fire: '105', universal: '112' },

  // East & Southeast Asia
  JP: {
    police: '110',
    ambulance: '119',
    fire: '119',
    universal: '110 / 119',
    localHelplines: [
      { label: 'Coast Guard', number: '118' },
      { label: 'Disaster Voice Box', number: '171' },
    ],
    localNotes: 'Police is 110; Fire and Ambulance share 119 nationwide across all prefectures.',
  },
  CN: {
    police: '110',
    ambulance: '120',
    fire: '119',
    universal: '110',
    localHelplines: [{ label: 'Traffic Accident', number: '122' }],
  },
  HK: { police: '999', ambulance: '999', fire: '999', universal: '999' },
  TW: { police: '110', ambulance: '119', fire: '119', universal: '110 / 119' },
  KR: {
    police: '112',
    ambulance: '119',
    fire: '119',
    universal: '112 / 119',
    localHelplines: [{ label: 'Coast Guard', number: '122' }],
  },
  SG: {
    police: '999',
    ambulance: '995',
    fire: '995',
    universal: '999 / 995',
    localHelplines: [{ label: 'Non-Emergency Ambulance', number: '1777' }],
  },
  MY: { police: '999', ambulance: '999', fire: '999 / 994', universal: '999' },
  TH: {
    police: '191',
    ambulance: '1669',
    fire: '199',
    universal: '191',
    localHelplines: [{ label: 'Tourist Police', number: '1155' }],
  },
  ID: {
    police: '110',
    ambulance: '118 / 119',
    fire: '113',
    universal: '112',
    localHelplines: [{ label: 'BASARNAS Search & Rescue', number: '115' }],
  },
  PH: { police: '911', ambulance: '911', fire: '911', universal: '911' },
  VN: { police: '113', ambulance: '115', fire: '114', universal: '113 / 114 / 115' },
  MM: { police: '199', ambulance: '192', fire: '191', universal: '199' },
  KH: { police: '117', ambulance: '119', fire: '118', universal: '117' },
  LA: { police: '191', ambulance: '195', fire: '190', universal: '191' },

  // Middle East
  AE: { police: '999', ambulance: '998', fire: '997', universal: '999' },
  SA: { police: '999', ambulance: '997', fire: '998', universal: '911 / 999' },
  QA: { police: '999', ambulance: '999', fire: '999', universal: '999' },
  KW: { police: '112', ambulance: '112', fire: '112', universal: '112' },
  OM: { police: '9999', ambulance: '9999', fire: '9999', universal: '9999' },
  BH: { police: '999', ambulance: '999', fire: '999', universal: '999' },
  JO: { police: '911', ambulance: '911', fire: '911', universal: '911' },
  IL: { police: '100', ambulance: '101', fire: '102', universal: '100' },
  IR: { police: '110', ambulance: '115', fire: '125', universal: '110' },
  IQ: { police: '104', ambulance: '122', fire: '115', universal: '112' },

  // Africa
  EG: { police: '122', ambulance: '123', fire: '180', universal: '122' },
  ZA: { police: '10111', ambulance: '10177', fire: '10177', universal: '112' },
  NG: { police: '112 / 199', ambulance: '112 / 199', fire: '112 / 199', universal: '112' },
  KE: { police: '999 / 112', ambulance: '999 / 112', fire: '999 / 112', universal: '999' },
  ET: { police: '991', ambulance: '907', fire: '939', universal: '911' },
  GH: { police: '191 / 112', ambulance: '193 / 112', fire: '192 / 112', universal: '112' },
  TZ: { police: '112', ambulance: '114', fire: '115', universal: '112' },
  MA: { police: '19', ambulance: '15', fire: '15', universal: '112' },
  DZ: { police: '17', ambulance: '14', fire: '14', universal: '14' },
  TN: { police: '197', ambulance: '190', fire: '198', universal: '197' },

  // South & Central America
  BR: {
    police: '190',
    ambulance: '192',
    fire: '193',
    universal: '190',
    localHelplines: [{ label: 'Civil Defense', number: '199' }],
  },
  AR: { police: '911 / 101', ambulance: '107', fire: '100', universal: '911' },
  CL: { police: '133', ambulance: '131', fire: '132', universal: '133' },
  CO: { police: '123', ambulance: '123', fire: '123', universal: '123' },
  PE: { police: '105', ambulance: '106 / 116', fire: '116', universal: '105' },
  VE: { police: '911', ambulance: '911', fire: '911', universal: '911' },
  EC: { police: '911', ambulance: '911', fire: '911', universal: '911' },

  // Oceania
  AU: {
    police: '000',
    ambulance: '000',
    fire: '000',
    universal: '000 / 112',
    localHelplines: [
      { label: 'Police Assistance', number: '131 444' },
      { label: 'SES Storm & Flood', number: '132 500' },
    ],
  },
  NZ: { police: '111', ambulance: '111', fire: '111', universal: '111' },
  FJ: { police: '917', ambulance: '911', fire: '910', universal: '911' },
  PG: { police: '112', ambulance: '111', fire: '110', universal: '112' },
};

const LOCAL_AREA_OVERRIDES: Array<{
  countryCode: string;
  keywords: string[];
  areaLabel: string;
  patch: Partial<EmergencyNumbersInfo>;
}> = [
  {
    countryCode: 'NP',
    keywords: ['kathmandu', 'lalitpur', 'bhaktapur', 'patan', 'kirtipur'],
    areaLabel: 'Kathmandu Valley Local Dispatch',
    patch: {
      localHelplines: [
        { label: 'Traffic Police', number: '103' },
        { label: 'Kathmandu Fire', number: '101 / 01-4221177' },
        { label: 'Red Cross Ambulance', number: '01-4228094' },
        { label: 'Tourist Police', number: '1144' },
      ],
      localNotes: 'Kathmandu Valley: Police 100 · Juddha Fire Brigade 101 (01-4221177) · Red Cross Ambulance 102 / 01-4228094.',
    },
  },
  {
    countryCode: 'NP',
    keywords: ['pokhara', 'kaski'],
    areaLabel: 'Pokhara / Kaski District Dispatch',
    patch: {
      localHelplines: [
        { label: 'Kaski Police Control', number: '100' },
        { label: 'Tourist Police Pokhara', number: '1144' },
        { label: 'Traffic Police', number: '103' },
      ],
    },
  },
  {
    countryCode: 'IN',
    keywords: ['delhi', 'new delhi', 'noida', 'gurugram', 'gurgaon'],
    areaLabel: 'Delhi NCR Local Dispatch',
    patch: {
      ambulance: '102 / 108 / 112',
      localHelplines: [
        { label: 'CATS Ambulance', number: '102' },
        { label: 'Disaster / Relief', number: '1077' },
        { label: 'Women Helpline', number: '1091' },
      ],
    },
  },
  {
    countryCode: 'IN',
    keywords: ['mumbai', 'pune', 'thane', 'maharashtra'],
    areaLabel: 'Maharashtra / Mumbai Local Dispatch',
    patch: {
      ambulance: '108 / 112',
      localHelplines: [
        { label: 'BMC Disaster Control', number: '1916' },
        { label: 'Maharashtra MEMS', number: '108' },
      ],
    },
  },
  {
    countryCode: 'IN',
    keywords: ['bengaluru', 'bangalore', 'karnataka'],
    areaLabel: 'Bengaluru / Karnataka Dispatch',
    patch: {
      police: '112 / 100',
      ambulance: '108 / 112',
      localHelplines: [{ label: 'Namma 112', number: '112' }],
    },
  },
  {
    countryCode: 'JP',
    keywords: ['tokyo', 'shinjuku', 'shibuya', 'osaka'],
    areaLabel: 'Tokyo / Osaka Metro Triage',
    patch: {
      localHelplines: [
        { label: 'Medical Consultation', number: '#7119' },
        { label: 'Coast Guard', number: '118' },
      ],
    },
  },
  {
    countryCode: 'GB',
    keywords: ['london', 'westminster', 'camden', 'manchester', 'birmingham'],
    areaLabel: 'UK Metro Police & NHS Dispatch',
    patch: {
      localHelplines: [
        { label: 'Met / Local Non-Emergency', number: '101' },
        { label: 'NHS Urgent Medical', number: '111' },
      ],
    },
  },
  {
    countryCode: 'US',
    keywords: ['new york', 'manhattan', 'brooklyn', 'queens', 'los angeles', 'chicago', 'san francisco'],
    areaLabel: 'US Municipal 911 / 311 Dispatch',
    patch: {
      localHelplines: [
        { label: 'City 311 Services', number: '311' },
        { label: '988 Crisis Line', number: '988' },
      ],
    },
  },
];

export function getEmergencyNumbersForLocation(
  country?: CountryProfile | null,
  detectedLocation?: DetectedLocation | null
): EmergencyNumbersInfo {
  const code = (country?.code || detectedLocation?.countryCode || '').toUpperCase();

  let base: EmergencyNumbersInfo;
  if (code && COUNTRY_EMERGENCY_MAP[code]) {
    base = { ...COUNTRY_EMERGENCY_MAP[code] };
  } else if (country?.region === 'Europe') {
    base = {
      police: '112',
      ambulance: '112',
      fire: '112',
      universal: '112',
      localNotes: 'Pan-European emergency number 112 connects Police, Ambulance, and Fire services.',
    };
  } else if (country?.region === 'America') {
    base = {
      police: '911',
      ambulance: '911',
      fire: '911',
      universal: '911',
      localNotes: '911 serves as the primary emergency dispatch across much of the Americas (verify local municipal line when traveling).',
    };
  } else if (country?.region === 'Oceania') {
    base = {
      police: '112 / 911',
      ambulance: '112 / 911',
      fire: '112 / 911',
      universal: '112',
      localNotes: '112 works from mobile phones across most GSM networks worldwide.',
    };
  } else {
    base = {
      police: '112 / 999',
      ambulance: '112 / 999',
      fire: '112 / 999',
      universal: '112',
      localNotes: 'Mobile GSM emergency 112 routes to nearest local emergency dispatch where supported.',
    };
  }

  const areaCandidates = [
    detectedLocation?.localAreaLabel,
    detectedLocation?.city,
    detectedLocation?.district,
    detectedLocation?.state,
    country?.capital,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (code && areaCandidates) {
    const match = LOCAL_AREA_OVERRIDES.find(
      (item) =>
        item.countryCode === code &&
        item.keywords.some((kw) => areaCandidates.includes(kw))
    );
    if (match) {
      base = {
        ...base,
        ...match.patch,
        areaMatched: match.areaLabel,
      };
    }
  }

  return base;
}

export function buildNearbyMapSearchUrl(
  serviceType: 'police' | 'hospital' | 'fire station',
  lat: number,
  lng: number
): string {
  const query = encodeURIComponent(`${serviceType}`);
  return `https://www.openstreetmap.org/search?query=${query}#map=14/${lat.toFixed(4)}/${lng.toFixed(4)}`;
}
