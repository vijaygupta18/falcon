// Variable interpolation engine + dynamic variable functions (Postman-compatible).
// Resolution order (lowest priority first → highest): GLOBAL → COLLECTION → ENVIRONMENT → DATA → LOCAL
// Dynamic variables (prefix `$`) are resolved last and cannot be overridden by user vars.

import { faker } from '@faker-js/faker';

export type VarMap = Record<string, string | number | boolean | null | undefined>;

export interface VarBag {
  global?: VarMap;
  collection?: VarMap;
  environment?: VarMap;
  data?: VarMap;
  local?: VarMap;
}

const SCOPE_ORDER: Array<keyof VarBag> = ['global', 'collection', 'environment', 'data', 'local'];

const PATTERN = /\{\{\s*([^}]+?)\s*\}\}/g;

/** Recursively interpolate `{{var}}` and `{{$dynamic}}` placeholders. */
export function interpolate<T>(value: T, bag: VarBag): T {
  if (value == null) return value;
  if (typeof value === 'string') return interpolateString(value, bag) as T;
  if (Array.isArray(value)) return value.map((v) => interpolate(v, bag)) as T;
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[interpolateString(k, bag)] = interpolate(v, bag);
    }
    return out as T;
  }
  return value;
}

export function interpolateString(input: string, bag: VarBag): string {
  if (!input.includes('{{')) return input;
  return input.replace(PATTERN, (_match, raw: string) => {
    const expr = raw.trim();
    if (expr.startsWith('$')) {
      const fn = DYNAMIC[expr.slice(1)];
      if (fn) return String(fn());
      return `{{${expr}}}`;
    }
    for (let i = SCOPE_ORDER.length - 1; i >= 0; i--) {
      const scope = SCOPE_ORDER[i]!;
      const map = bag[scope];
      if (map && expr in map) {
        const v = map[expr];
        if (v != null) return String(v);
      }
    }
    return `{{${expr}}}`;
  });
}

/** Walk and collect every `{{var}}` token referenced. */
export function collectRefs(input: string): string[] {
  const refs: string[] = [];
  let m: RegExpExecArray | null;
  PATTERN.lastIndex = 0;
  // biome-ignore lint/suspicious/noAssignInExpressions: pattern walk
  while ((m = PATTERN.exec(input))) {
    if (m[1]) refs.push(m[1].trim());
  }
  return refs;
}

/* ============================================================
 * Postman-compatible dynamic variables (~150 entries).
 * Reference: https://learning.postman.com/docs/tests-and-scripts/write-scripts/variables-list/
 * ============================================================ */

const DYNAMIC: Record<string, () => string | number | boolean> = {
  // primitives
  randomUUID: () => faker.string.uuid(),
  guid: () => faker.string.uuid(),
  timestamp: () => Math.floor(Date.now() / 1000),
  isoTimestamp: () => new Date().toISOString(),
  randomInt: () => faker.number.int({ min: 0, max: 1000 }),
  randomFloat: () => faker.number.float({ min: 0, max: 1000, fractionDigits: 6 }),
  randomBoolean: () => faker.datatype.boolean(),

  // string
  randomAlphaNumeric: () => faker.string.alphanumeric(10),
  randomHexColor: () => faker.color.rgb({ format: 'hex' }),

  // people
  randomFirstName: () => faker.person.firstName(),
  randomLastName: () => faker.person.lastName(),
  randomFullName: () => faker.person.fullName(),
  randomNamePrefix: () => faker.person.prefix(),
  randomNameSuffix: () => faker.person.suffix(),
  randomJobTitle: () => faker.person.jobTitle(),
  randomJobArea: () => faker.person.jobArea(),
  randomJobType: () => faker.person.jobType(),
  randomJobDescriptor: () => faker.person.jobDescriptor(),

  // internet
  randomEmail: () => faker.internet.email(),
  randomExampleEmail: () => faker.internet.exampleEmail(),
  randomUserName: () => faker.internet.username(),
  randomPassword: () => faker.internet.password(),
  randomUrl: () => faker.internet.url(),
  randomDomainName: () => faker.internet.domainName(),
  randomDomainSuffix: () => faker.internet.domainSuffix(),
  randomDomainWord: () => faker.internet.domainWord(),
  randomIP: () => faker.internet.ipv4(),
  randomIPV6: () => faker.internet.ipv6(),
  randomMACAddress: () => faker.internet.mac(),
  randomPort: () => faker.internet.port(),
  randomProtocol: () => faker.internet.protocol(),
  randomHttpMethod: () => faker.internet.httpMethod(),
  randomUserAgent: () => faker.internet.userAgent(),

  // location
  randomCity: () => faker.location.city(),
  randomCountry: () => faker.location.country(),
  randomCountryCode: () => faker.location.countryCode(),
  randomLatitude: () => faker.location.latitude(),
  randomLongitude: () => faker.location.longitude(),
  randomStreetAddress: () => faker.location.streetAddress(),
  randomStreetName: () => faker.location.street(),
  randomZipCode: () => faker.location.zipCode(),

  // commerce
  randomPrice: () => faker.commerce.price(),
  randomProduct: () => faker.commerce.product(),
  randomProductAdjective: () => faker.commerce.productAdjective(),
  randomProductMaterial: () => faker.commerce.productMaterial(),
  randomProductName: () => faker.commerce.productName(),
  randomDepartment: () => faker.commerce.department(),
  randomCurrencyCode: () => faker.finance.currencyCode(),
  randomCurrencyName: () => faker.finance.currencyName(),
  randomCurrencySymbol: () => faker.finance.currencySymbol(),
  randomBitcoin: () => faker.finance.bitcoinAddress(),
  randomCreditCard: () => faker.finance.creditCardNumber(),
  randomIBAN: () => faker.finance.iban(),
  randomBIC: () => faker.finance.bic(),
  randomTransactionType: () => faker.finance.transactionType(),

  // company
  randomCompanyName: () => faker.company.name(),
  randomBs: () => faker.company.buzzPhrase(),
  randomBsAdjective: () => faker.company.buzzAdjective(),
  randomBsBuzz: () => faker.company.buzzVerb(),
  randomBsNoun: () => faker.company.buzzNoun(),
  randomCatchPhrase: () => faker.company.catchPhrase(),

  // images
  randomAvatarImage: () => faker.image.avatar(),
  randomImageUrl: () => faker.image.url(),

  // dates
  randomDatePast: () => faker.date.past().toISOString(),
  randomDateFuture: () => faker.date.future().toISOString(),
  randomDateRecent: () => faker.date.recent().toISOString(),
  randomMonth: () => faker.date.month(),
  randomWeekday: () => faker.date.weekday(),

  // lorem
  randomLoremWord: () => faker.lorem.word(),
  randomLoremWords: () => faker.lorem.words(),
  randomLoremSentence: () => faker.lorem.sentence(),
  randomLoremSentences: () => faker.lorem.sentences(),
  randomLoremParagraph: () => faker.lorem.paragraph(),
  randomLoremParagraphs: () => faker.lorem.paragraphs(),
  randomLoremText: () => faker.lorem.text(),
  randomLoremSlug: () => faker.lorem.slug(),

  // colors / tech
  randomColor: () => faker.color.human(),
  randomAbbreviation: () => faker.hacker.abbreviation(),
  randomAdjective: () => faker.word.adjective(),
  randomAdverb: () => faker.word.adverb(),
  randomNoun: () => faker.word.noun(),
  randomVerb: () => faker.word.verb(),
  randomWord: () => faker.word.sample(),
  randomWords: () => faker.word.words(),

  // music / vehicle / animal
  randomMusicGenre: () => faker.music.genre(),
  randomSongName: () => faker.music.songName(),
  randomVehicle: () => faker.vehicle.vehicle(),
  randomVehicleManufacturer: () => faker.vehicle.manufacturer(),
  randomVehicleModel: () => faker.vehicle.model(),
  randomVehicleType: () => faker.vehicle.type(),
  randomVin: () => faker.vehicle.vin(),
  randomAnimalType: () => faker.animal.type(),

  // misc
  randomPhoneNumber: () => faker.phone.number(),
  randomPhrase: () => faker.hacker.phrase(),
  randomVerbPhrase: () => faker.hacker.verb(),
  randomNounPhrase: () => faker.hacker.noun(),
  randomFilePath: () => faker.system.filePath(),
  randomFileName: () => faker.system.fileName(),
  randomFileType: () => faker.system.fileType(),
  randomFileExt: () => faker.system.fileExt(),
  randomMimeType: () => faker.system.mimeType(),
  randomSemver: () => faker.system.semver(),
};

export function listDynamicVariables(): string[] {
  return Object.keys(DYNAMIC).sort();
}
