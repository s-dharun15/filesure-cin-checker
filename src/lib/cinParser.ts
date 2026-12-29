export type EntityKind = 'Company' | 'LLP' | 'Unknown';

export interface ParsedIdentifier {
  lineNumber: number;
  rawInput: string;
  normalized: string;
  wasLowercaseOrSpaced: boolean;
  isValid: boolean;
  entityKind: EntityKind;
  listingStatus?: 'Listed' | 'Unlisted';
  listingCode?: string;
  nicCode?: string;
  industryHint?: string;
  stateCode?: string;
  stateName?: string;
  incorporationYear?: number;
  companyTypeCode?: string;
  companyType?: string;
  registrationNumber?: string;
  errorReason?: string;
  errorField?:
    | 'Format'
    | 'Length'
    | 'Listing'
    | 'Industry'
    | 'State'
    | 'Year'
    | 'CompanyType'
    | 'Registration';
  duplicateOfLine?: number;
}

export const STATE_CODES: Record<string, string> = {
  AN: 'Andaman & Nicobar Islands',
  AP: 'Andhra Pradesh',
  AR: 'Arunachal Pradesh',
  AS: 'Assam',
  BR: 'Bihar',
  CH: 'Chandigarh',
  CG: 'Chhattisgarh',
  CT: 'Chhattisgarh',
  DD: 'Dadra & Nagar Haveli and Daman & Diu',
  DN: 'Dadra & Nagar Haveli',
  DL: 'Delhi',
  GA: 'Goa',
  GJ: 'Gujarat',
  HR: 'Haryana',
  HP: 'Himachal Pradesh',
  JK: 'Jammu & Kashmir',
  JH: 'Jharkhand',
  KA: 'Karnataka',
  KL: 'Kerala',
  LA: 'Ladakh',
  LD: 'Lakshadweep',
  MP: 'Madhya Pradesh',
  MH: 'Maharashtra',
  PN: 'Maharashtra (Pune ROC)',
  MN: 'Manipur',
  ML: 'Meghalaya',
  MZ: 'Mizoram',
  NL: 'Nagaland',
  OR: 'Odisha',
  OD: 'Odisha',
  PY: 'Puducherry',
  PB: 'Punjab',
  RJ: 'Rajasthan',
  SK: 'Sikkim',
  TN: 'Tamil Nadu',
  TG: 'Telangana',
  TS: 'Telangana',
  TZ: 'Telangana',
  TR: 'Tripura',
  UP: 'Uttar Pradesh',
  UK: 'Uttarakhand',
  UR: 'Uttarakhand',
  UT: 'Uttarakhand',
  WB: 'West Bengal',
};

export const COMPANY_TYPES: Record<string, string> = {
  PLC: 'Public Limited Company',
  PTC: 'Private Limited Company',
  OPC: 'One Person Company',
  GOI: 'Government of India Company',
  SGC: 'State Government Company',
  NPL: 'Section 8 / Not-for-Profit Company',
  GAP: 'Public Company Limited by Guarantee',
  GAT: 'Private Company Limited by Guarantee',
  ULT: 'Unlimited Liability Company',
  ULL: 'Public Unlimited Liability Company',
  FTC: 'Foreign Company / Subsidiary',
};

function getIndustryHint(nic5: string): string {
  const div = parseInt(nic5.slice(0, 2), 10);
  if (isNaN(div)) return 'General Business Activity';
  if (div >= 1 && 3 >= div) return 'Agriculture, Forestry & Fishing';
  if (div >= 5 && 9 >= div) return 'Mining & Quarrying';
  if (div >= 10 && 33 >= div) return 'Manufacturing';
  if (div === 35) return 'Electricity, Gas & Power Supply';
  if (div >= 36 && 39 >= div) return 'Water Supply & Waste Management';
  if (div >= 41 && 43 >= div) return 'Construction & Infrastructure';
  if (div >= 45 && 47 >= div) return 'Wholesale & Retail Trade';
  if (div >= 49 && 53 >= div) return 'Transport & Logistics';
  if (div >= 55 && 56 >= div) return 'Hospitality & Food Services';
  if (div >= 58 && 63 >= div) return 'IT, Software & Information Services';
  if (div >= 64 && 66 >= div) return 'Financial, Banking & Insurance';
  if (div === 68) return 'Real Estate Activities';
  if (div >= 69 && 75 >= div) return 'Professional, Legal & Technical Services';
  if (div >= 77 && 82 >= div) return 'Administrative & Support Services';
  if (div === 85) return 'Education & Training';
  if (div >= 86 && 88 >= div) return 'Healthcare & Social Work';
  if (div >= 90 && 93 >= div) return 'Arts, Media & Entertainment';
  return 'Other Service Activities';
}

export function parseSingleIdentifier(rawLine: string, lineNumber: number): ParsedIdentifier {
  const trimmed = rawLine.trim();
  const normalized = trimmed.toUpperCase();
  const wasLowercaseOrSpaced = rawLine !== normalized;
  const currentYear = new Date().getFullYear();

  const isLikelyLlpin =
    normalized.includes('-') ||
    /^[A-Z]{3}[0-9]{4}$/.test(normalized) ||
    (normalized.length >= 6 && 10 >= normalized.length && /^[A-Z0-9-]+$/.test(normalized));

  if (isLikelyLlpin) {
    if (/^[A-Z]{3}-[0-9]{4}$/.test(normalized)) {
      const [prefix, regNum] = normalized.split('-');
      return {
        lineNumber,
        rawInput: rawLine,
        normalized,
        wasLowercaseOrSpaced,
        isValid: true,
        entityKind: 'LLP',
        registrationNumber: regNum,
        industryHint: `LLP Registry Series (${prefix})`,
      };
    }

    if (/^[A-Z]{3}[0-9]{4}$/.test(normalized)) {
      return {
        lineNumber,
        rawInput: rawLine,
        normalized,
        wasLowercaseOrSpaced,
        isValid: false,
        entityKind: 'LLP',
        errorField: 'Format',
        errorReason: `Missing hyphen in LLPIN: expected format 'AAA-1234' (3 letters, hyphen, 4 digits), got '${normalized}'.`,
      };
    }

    if (normalized.includes('-')) {
      const parts = normalized.split('-');
      if (parts.length !== 2) {
        return {
          lineNumber,
          rawInput: rawLine,
          normalized,
          wasLowercaseOrSpaced,
          isValid: false,
          entityKind: 'LLP',
          errorField: 'Format',
          errorReason: `Invalid LLPIN structure: expected a single hyphen separating 3 letters and 4 digits (e.g., AAA-1234).`,
        };
      }
      const [prefix, suffix] = parts;
      if (!/^[A-Z]{3}$/.test(prefix)) {
        return {
          lineNumber,
          rawInput: rawLine,
          normalized,
          wasLowercaseOrSpaced,
          isValid: false,
          entityKind: 'LLP',
          errorField: 'Format',
          errorReason: `Invalid LLPIN prefix '${prefix}': must be exactly 3 uppercase letters before the hyphen (e.g., AAA-1234).`,
        };
      }
      if (!/^[0-9]{4}$/.test(suffix)) {
        return {
          lineNumber,
          rawInput: rawLine,
          normalized,
          wasLowercaseOrSpaced,
          isValid: false,
          entityKind: 'LLP',
          errorField: 'Length',
          errorReason: `Invalid LLPIN number '${suffix}': must be exactly 4 digits after the hyphen (e.g., AAA-1234), got ${suffix.length} character(s).`,
        };
      }
    }

    return {
      lineNumber,
      rawInput: rawLine,
      normalized,
      wasLowercaseOrSpaced,
      isValid: false,
      entityKind: 'LLP',
      errorField: 'Format',
      errorReason: `Invalid LLPIN format: expected 8 characters in 'AAA-1234' format, got ${normalized.length} characters.`,
    };
  }

  if (normalized.length !== 21) {
    return {
      lineNumber,
      rawInput: rawLine,
      normalized,
      wasLowercaseOrSpaced,
      isValid: false,
      entityKind: 'Unknown',
      errorField: 'Length',
      errorReason: `Invalid length: expected 21 characters for a CIN (or 8 characters like AAA-1234 for an LLPIN), got ${normalized.length}.`,
    };
  }

  const listingCode = normalized[0];
  const nicCode = normalized.slice(1, 6);
  const stateCode = normalized.slice(6, 8);
  const yearStr = normalized.slice(8, 12);
  const companyTypeCode = normalized.slice(12, 15);
  const registrationNumber = normalized.slice(15, 21);

  const stateName = STATE_CODES[stateCode];
  const companyType = COMPANY_TYPES[companyTypeCode];
  const yearNum = parseInt(yearStr, 10);
  const listingStatus: 'Listed' | 'Unlisted' | undefined =
    listingCode === 'L' ? 'Listed' : listingCode === 'U' ? 'Unlisted' : undefined;

  const baseDetails = {
    lineNumber,
    rawInput: rawLine,
    normalized,
    wasLowercaseOrSpaced,
    entityKind: 'Company' as EntityKind,
    listingCode,
    listingStatus,
    nicCode,
    industryHint: /^\d{5}$/.test(nicCode) ? getIndustryHint(nicCode) : undefined,
    stateCode,
    stateName,
    incorporationYear: /^\d{4}$/.test(yearStr) ? yearNum : undefined,
    companyTypeCode,
    companyType,
    registrationNumber,
  };

  if (listingCode !== 'L' && listingCode !== 'U') {
    return {
      ...baseDetails,
      isValid: false,
      errorField: 'Listing',
      errorReason: `Invalid listing status '${listingCode}' at position 1 — must be 'L' (Listed) or 'U' (Unlisted).`,
    };
  }

  if (!/^\d{5}$/.test(nicCode)) {
    return {
      ...baseDetails,
      isValid: false,
      errorField: 'Industry',
      errorReason: `Invalid NIC industry code '${nicCode}' (positions 2–6) — must be 5 numeric digits.`,
    };
  }

  if (!stateName) {
    return {
      ...baseDetails,
      isValid: false,
      errorField: 'State',
      errorReason: `State code '${stateCode}' is not recognised under Indian MCA ROC jurisdictions.`,
    };
  }

  if (!/^\d{4}$/.test(yearStr)) {
    return {
      ...baseDetails,
      isValid: false,
      errorField: 'Year',
      errorReason: `Invalid incorporation year '${yearStr}' (positions 9–12) — must be a 4-digit year.`,
    };
  }

  if (yearNum > currentYear) {
    return {
      ...baseDetails,
      isValid: false,
      errorField: 'Year',
      errorReason: `Year ${yearNum} is in the future (current year is ${currentYear}).`,
    };
  }

  if (1850 > yearNum) {
    return {
      ...baseDetails,
      isValid: false,
      errorField: 'Year',
      errorReason: `Year ${yearNum} is earlier than Indian corporate registry records (pre-1850).`,
    };
  }

  if (!companyType) {
    return {
      ...baseDetails,
      isValid: false,
      errorField: 'CompanyType',
      errorReason: `Company type code '${companyTypeCode}' (positions 13–15) is not a valid MCA entity class (e.g., PTC, PLC, OPC, GOI, NPL).`,
    };
  }

  if (listingCode === 'L' && companyTypeCode === 'PTC') {
    return {
      ...baseDetails,
      isValid: false,
      errorField: 'CompanyType',
      errorReason: `Invalid entity combination: a Private Limited Company ('PTC') cannot have Listed status ('L') under Indian corporate law.`,
    };
  }

  if (!/^\d{6}$/.test(registrationNumber)) {
    return {
      ...baseDetails,
      isValid: false,
      errorField: 'Registration',
      errorReason: `Invalid ROC registration number '${registrationNumber}' (last 6 characters) — must be 6 numeric digits.`,
    };
  }
    return {
    ...baseDetails,
    isValid: true,
  };
}

export function parseBatchInput(rawText: string): ParsedIdentifier[] {
  const lines = rawText.split(/\r?\n/);
  const results: ParsedIdentifier[] = [];
  const seenLines = new Map<string, number>();

  lines.forEach((line, idx) => {
    if (!line.trim()) return;
    const lineNumber = idx + 1;
    const parsed = parseSingleIdentifier(line, lineNumber);

    const firstSeenLine = seenLines.get(parsed.normalized);
    if (firstSeenLine !== undefined) {
      parsed.duplicateOfLine = firstSeenLine;
    } else {
      seenLines.set(parsed.normalized, lineNumber);
    }

    results.push(parsed);
  });

  return results;
}

export const SAMPLE_BATCH_INPUT = [
  'U72900MH2019PLC318755',
  'L17110MH1973PLC019786',
  'U72200PN2018PTC175432',
  'AAA-1234',
  'U74999DL2021OPC401234',
  'u65999ka2018ptc112233',
  'U72200TZ2015GOI098765',
  'L72900MH2020PTC318755',
  'L71100XY1973PLC019786',
  'U72900MH2099PTC318755',
  'U72900MH2019PLC31875',
].join('\n');


