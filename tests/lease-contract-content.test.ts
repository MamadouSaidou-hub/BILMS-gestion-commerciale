import { describe, expect, it } from 'vitest'
import { buildLeaseContractContent, resolveContractDate, type LeaseContractDetail } from '@/lib/lease-contract-content'

function baseLease(overrides: Partial<LeaseContractDetail> = {}): LeaseContractDetail {
  return {
    id: 1,
    startDate: '2026-11-01',
    endDate: '2027-11-01',
    durationMonths: 12,
    noticeMonths: 3,
    latePenaltyPct: 10,
    monthlyRent: 5_000_000,
    monthlyRentFormatted: '5 000 000 GNF',
    depositAmount: 10_000_000,
    depositAmountFormatted: '10 000 000 GNF',
    tenant: { name: 'Thierno Barry', phone: '621364697', email: null, profession: 'Gestionnaire', birthDate: '1978-10-03', birthPlace: 'Pita', nationality: 'guinéenne', cin: 'CIN-1', cinValidUntil: '2026-08-09' },
    guarantor: { name: null, phone: null, email: null, residence: null, nationality: null, cin: null, cinValidUntil: null },
    unit: { label: 'Appartement B2', floor: 2, description: 'Deux chambres, un salon' },
    building: { name: 'Résidence BIMCO', address: 'Conakry', servicesIncluded: 'Parking, gardiennage' },
    ...overrides,
  }
}

describe('buildLeaseContractContent', () => {
  it('omits the guarantor party and signature box entirely when there is none', () => {
    const content = buildLeaseContractContent(baseLease())
    expect(content.parties).toHaveLength(2)
    expect(content.parties.some((p) => p.heading.includes('GARANT'))).toBe(false)
    expect(content.signatureLabels).toEqual(['LE BAILLEUR', 'LE LOCATAIRE'])
  })

  it('includes the guarantor as a third party and signature box when one is set', () => {
    const content = buildLeaseContractContent(
      baseLease({ guarantor: { name: 'Souleymane Diallo', phone: '622238070', email: null, residence: 'Kipé', nationality: 'Guinéenne', cin: null, cinValidUntil: null } }),
    )
    expect(content.parties).toHaveLength(3)
    expect(content.parties[2].heading).toContain('GARANT')
    expect(content.signatureLabels).toEqual(['LE BAILLEUR', 'LE LOCATAIRE', 'LE GARANT'])
    expect(content.signatureNames[2]).toBe('Souleymane Diallo')
  })

  it('reflects the lease\'s own duration/notice/penalty instead of hardcoding the sample contract\'s values', () => {
    const content = buildLeaseContractContent(baseLease({ durationMonths: 24, noticeMonths: 1, latePenaltyPct: 5 }))
    const article2 = content.articles.find((a) => a.title.includes('ARTICLE 2'))!
    const article3 = content.articles.find((a) => a.title.includes('ARTICLE 3'))!
    expect(article2.body.join(' ')).toContain('deux (02) ans')
    expect(article2.body.join(' ')).toContain('un (01) mois')
    expect(article3.body.join(' ')).toContain('5%')
  })

  it('spells out any term the landlord types, not just the three it used to know', () => {
    const article2 = (months: number, notice: number) =>
      buildLeaseContractContent(baseLease({ durationMonths: months, noticeMonths: notice }))
        .articles.find((a) => a.title.includes('ARTICLE 2'))!
        .body.join(' ')

    expect(article2(12, 3)).toContain('un (01) an')
    expect(article2(24, 3)).toContain('deux (02) ans')
    // Four years and an 18-month term used to fall back to bare numerals ("4 ans", "18 mois"),
    // which reads nothing like the rest of a deed.
    expect(article2(48, 6)).toContain('quatre (04) ans')
    expect(article2(18, 1)).toContain('dix-huit (18) mois')
    expect(article2(12, 6)).toContain('préavis de six (06) mois')
    // Beyond the words it knows, a bare numeral is still better than inventing one.
    expect(article2(37, 3)).toContain('37 mois')
  })

  it('states no deposit is required when depositAmount is 0', () => {
    const content = buildLeaseContractContent(baseLease({ depositAmount: 0 }))
    const article3 = content.articles.find((a) => a.title.includes('ARTICLE 3'))!
    expect(article3.body.join(' ')).toMatch(/aucune caution/i)
  })

  it('includes the unit description and building services when present, omits them when absent', () => {
    const withExtras = buildLeaseContractContent(baseLease())
    const article1 = withExtras.articles.find((a) => a.title.includes('ARTICLE 1'))!
    const article5 = withExtras.articles.find((a) => a.title.includes('ARTICLE 5'))!
    expect(article1.body).toContain('Deux chambres, un salon')
    expect(article5.body.join(' ')).toContain('Parking, gardiennage')

    const withoutExtras = buildLeaseContractContent(baseLease({ unit: { label: 'Appt', floor: 1, description: null }, building: { name: 'B', address: 'A', servicesIncluded: null } }))
    const article1b = withoutExtras.articles.find((a) => a.title.includes('ARTICLE 1'))!
    expect(article1b.body).toHaveLength(1)
  })

  it('states the borehole repair guarantee and the parking reservation whatever the building services say', () => {
    // Both clauses are standing contract terms, so they must hold even for a building that lists no
    // services at all — the parking reserve in particular must not depend on servicesIncluded text.
    const content = buildLeaseContractContent(baseLease({ building: { name: 'B', address: 'A', servicesIncluded: null } }))
    const article5 = content.articles.find((a) => a.title.includes('ARTICLE 5'))!.body.join(' ')
    expect(article5).toContain('réparation de toutes les pannes du forage')
    expect(article5).toContain('phénomènes naturels')
    expect(article5).toMatch(/aucune prise en charge de frais/i)
    expect(article5).toMatch(/véhicule en panne ne peut y stationner/i)
  })

  it('forbids the pestle mortar and notices the quarterly plumbing/electrical inspection', () => {
    const content = buildLeaseContractContent(baseLease())
    const article6 = content.articles.find((a) => a.title.includes('ARTICLE 6'))!.body.join(' ')
    expect(article6).toContain('mortier à piler')
    expect(article6).toMatch(/incommoder le voisinage/i)

    const article7 = content.articles.find((a) => a.title.includes('ARTICLE 7'))!.body.join(' ')
    expect(article7).toMatch(/tous les trois \(03\) mois/i)
    expect(article7).toMatch(/trois \(03\) jours à l’avance/i)
  })
})

describe('resolveContractDate', () => {
  const today = new Date('2026-12-25T10:00:00Z')

  it('keeps a chosen date, including one in the past, so a contract can be dated when it was signed', () => {
    expect(resolveContractDate('2026-03-15', today)).toBe('2026-03-15')
    expect(resolveContractDate('2019-01-02', today)).toBe('2019-01-02')
  })

  it('falls back to today when the date is missing, malformed or not a real day', () => {
    expect(resolveContractDate(undefined, today)).toBe('2026-12-25')
    expect(resolveContractDate('', today)).toBe('2026-12-25')
    expect(resolveContractDate('15/03/2026', today)).toBe('2026-12-25')
    expect(resolveContractDate('2026-02-31', today)).toBe('2026-12-25')
  })

  it('takes the first value when the query string repeats the parameter', () => {
    expect(resolveContractDate(['2026-03-15', '2026-04-01'], today)).toBe('2026-03-15')
  })
})
