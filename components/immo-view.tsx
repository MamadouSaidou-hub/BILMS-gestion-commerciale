'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, Banknote, Building2, CheckCircle2, FileText, Home, Pencil, Plus, ReceiptText, RefreshCw, Trash2, TrendingDown, TrendingUp } from 'lucide-react'
import { AppShell } from '@/components/app-shell'
import { Modal } from '@/components/modal'
import { LoadError } from '@/components/load-error'
import { fetchJson } from '@/lib/fetch-json'
import { periodToFrenchLabel } from '@/lib/format'

type Payment = { id: number; period: string; status: 'paid' | 'late' | 'unpaid'; amountFormatted: string }
type ActiveLease = { id: number; tenantId: number; tenantName: string; tenantPhone: string | null; startDate: string; endDate: string; daysRemaining: number; monthlyRent: number; monthlyRentFormatted: string; depositAmount: number; depositAmountFormatted: string; payments: Payment[] }
type TenantOption = { id: number; name: string; phone: string }
type Unit = { id: number; label: string; floor: number; monthlyRent: number; monthlyRentFormatted: string; status: 'vacant' | 'occupied'; activeLease: ActiveLease | null }
type Building = { id: number; name: string; address: string; units: Unit[] }
type Deadline = { leaseId: number; unitLabel: string; buildingName: string; tenantName: string; endDate: string; daysRemaining: number }
type UnpaidRent = { leaseId: number; unitLabel: string; buildingName: string; tenantName: string; period: string; amountFormatted: string; daysOverdue: number }
type Expense = { id: number; buildingId: number | null; buildingName: string; date: string; category: string; amount: number; amountFormatted: string; notes: string | null }
type Summary = {
  rentCollectedFormatted: string
  totalExpensesFormatted: string
  netFormatted: string
  net: number
  unitsTotal: number
  occupiedCount: number
  vacantCount: number
  occupancyRate: number
}
type Data = { buildings: Building[]; upcomingDeadlines: Deadline[]; unpaidRent: UnpaidRent[]; expenses: Expense[]; summary: Summary }

const rentStatusLabel = { paid: 'Payé', late: 'En retard', unpaid: 'Non payé' }
const rentStatusBadge = { paid: 'badge-green', late: 'badge-red', unpaid: 'badge-orange' }

function MetricCard({ label, value, icon: Icon, tone }: { label: string; value: string; icon: typeof Building2; tone: 'navy' | 'green' | 'orange' | 'blue' }) {
  return (
    <article className="metric-card">
      <div className="metric-topline"><span className={`metric-icon metric-icon-${tone}`}><Icon aria-hidden="true" /></span></div>
      <p className="metric-label">{label}</p>
      <p className="metric-value">{value}</p>
    </article>
  )
}

function currentPeriod() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

function NewBuildingForm({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [servicesIncluded, setServicesIncluded] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const res = await fetch('/api/immeubles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, address, servicesIncluded }),
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error ?? 'Une erreur est survenue.')
        return
      }
      onCreated()
    } catch {
      setError('Connexion instable — impossible de contacter le serveur. Réessayez.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && <p className="form-error">{error}</p>}
      <div className="form-field"><label>Immeuble</label><input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex : Immeuble A" /></div>
      <div className="form-field"><label>Adresse</label><input required value={address} onChange={(event) => setAddress(event.target.value)} /></div>
      <div className="form-field">
        <label>Services inclus (optionnel)</label>
        <input value={servicesIncluded} onChange={(event) => setServicesIncluded(event.target.value)} placeholder="Ex : Accès au parking (1 place), gardiennage, nettoyage des parties communes" />
      </div>
      <div className="form-actions"><button type="submit" className="btn-primary" disabled={submitting}>{submitting ? 'Création...' : 'Ajouter l’immeuble'}</button></div>
    </form>
  )
}

function NewUnitForm({ building, onCreated }: { building: Building; onCreated: () => void }) {
  const [label, setLabel] = useState('')
  const [floor, setFloor] = useState('0')
  const [monthlyRent, setMonthlyRent] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const res = await fetch(`/api/immeubles/${building.id}/logements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label, floor, monthlyRent, description }),
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error ?? 'Une erreur est survenue.')
        return
      }
      onCreated()
    } catch {
      setError('Connexion instable — impossible de contacter le serveur. Réessayez.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && <p className="form-error">{error}</p>}
      <div className="form-row">
        <div className="form-field"><label>Logement</label><input required value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Ex : Appt 201" /></div>
        <div className="form-field"><label>Étage</label><input required type="number" min="0" value={floor} onChange={(event) => setFloor(event.target.value)} /></div>
      </div>
      <div className="form-field"><label>Loyer mensuel (GNF)</label><input required type="number" min="1" value={monthlyRent} onChange={(event) => setMonthlyRent(event.target.value)} /></div>
      <div className="form-field">
        <label>Composition (optionnel)</label>
        <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Ex : Deux (02) chambres, un (01) salon, une (01) cuisine équipée" />
      </div>
      <div className="form-actions"><button type="submit" className="btn-primary" disabled={submitting}>{submitting ? 'Création...' : 'Ajouter le logement'}</button></div>
    </form>
  )
}

function NewLeaseForm({ unit, tenantOptions, onCreated }: { unit: Unit; tenantOptions: TenantOption[]; onCreated: () => void }) {
  const [creatingTenant, setCreatingTenant] = useState(tenantOptions.length === 0)
  const [tenantId, setTenantId] = useState('')
  const [tenantName, setTenantName] = useState('')
  const [tenantPhone, setTenantPhone] = useState('')
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [months, setMonths] = useState('12')
  const [depositAmount, setDepositAmount] = useState('')
  const [noticeMonths, setNoticeMonths] = useState('3')
  const [latePenaltyPct, setLatePenaltyPct] = useState('10')
  const [hasGuarantor, setHasGuarantor] = useState(false)
  const [guarantorName, setGuarantorName] = useState('')
  const [guarantorPhone, setGuarantorPhone] = useState('')
  const [guarantorEmail, setGuarantorEmail] = useState('')
  const [guarantorResidence, setGuarantorResidence] = useState('')
  const [guarantorNationality, setGuarantorNationality] = useState('')
  const [guarantorCin, setGuarantorCin] = useState('')
  const [guarantorCinValidUntil, setGuarantorCinValidUntil] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    if (!creatingTenant && !tenantId) {
      setError('Choisissez un locataire ou créez-en un nouveau.')
      return
    }
    setSubmitting(true)
    try {
      const guarantorFields = hasGuarantor
        ? { guarantorName, guarantorPhone, guarantorEmail, guarantorResidence, guarantorNationality, guarantorCin, guarantorCinValidUntil }
        : {}
      const res = await fetch(`/api/logements/${unit.id}/bail`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(creatingTenant ? { tenantName, tenantPhone } : { tenantId }),
          startDate,
          months,
          depositAmount,
          noticeMonths,
          latePenaltyPct,
          ...guarantorFields,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error ?? 'Une erreur est survenue.')
        return
      }
      onCreated()
    } catch {
      setError('Connexion instable — impossible de contacter le serveur. Réessayez.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && <p className="form-error">{error}</p>}
      <p className="section-subtitle">Loyer : <strong>{unit.monthlyRentFormatted}</strong></p>
      <div className="form-field">
        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span>Locataire</span>
          {tenantOptions.length > 0 && (
            <button type="button" className="item-add-link" style={{ fontSize: 11 }} onClick={() => setCreatingTenant((value) => !value)}>
              {creatingTenant ? 'Choisir un locataire existant' : '+ Nouveau locataire'}
            </button>
          )}
        </label>
        {creatingTenant ? (
          <div className="form-row" style={{ marginTop: 6 }}>
            <input required placeholder="Nom du locataire" value={tenantName} onChange={(event) => setTenantName(event.target.value)} />
            <input placeholder="Téléphone (optionnel)" value={tenantPhone} onChange={(event) => setTenantPhone(event.target.value)} />
          </div>
        ) : (
          <select required value={tenantId} onChange={(event) => setTenantId(event.target.value)}>
            <option value="">Sélectionner...</option>
            {tenantOptions.map((option) => <option key={option.id} value={option.id}>{option.name}{option.phone !== '—' ? ` — ${option.phone}` : ''}</option>)}
          </select>
        )}
      </div>
      <div className="form-row">
        <div className="form-field"><label>Date d’entrée</label><input required type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></div>
        <div className="form-field"><label>Durée du bail (mois)</label><input required type="number" min="1" value={months} onChange={(event) => setMonths(event.target.value)} /></div>
      </div>
      <div className="form-field"><label>Caution / dépôt de garantie (optionnel)</label><input type="number" min="0" value={depositAmount} onChange={(event) => setDepositAmount(event.target.value)} placeholder="0" /></div>
      <div className="form-row">
        <div className="form-field"><label>Préavis (mois)</label><input required type="number" min="1" value={noticeMonths} onChange={(event) => setNoticeMonths(event.target.value)} /></div>
        <div className="form-field"><label>Pénalité de retard (%)</label><input required type="number" min="0" value={latePenaltyPct} onChange={(event) => setLatePenaltyPct(event.target.value)} /></div>
      </div>

      <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--muted)', margin: '4px 0 10px' }}>
        <input type="checkbox" checked={hasGuarantor} onChange={(event) => setHasGuarantor(event.target.checked)} /> Avec un garant (caution solidaire)
      </label>
      {hasGuarantor && (
        <>
          <div className="form-row">
            <div className="form-field"><label>Nom du garant</label><input value={guarantorName} onChange={(event) => setGuarantorName(event.target.value)} /></div>
            <div className="form-field"><label>Téléphone</label><input value={guarantorPhone} onChange={(event) => setGuarantorPhone(event.target.value)} /></div>
          </div>
          <div className="form-row">
            <div className="form-field"><label>Email</label><input type="email" value={guarantorEmail} onChange={(event) => setGuarantorEmail(event.target.value)} /></div>
            <div className="form-field"><label>Résidence</label><input value={guarantorResidence} onChange={(event) => setGuarantorResidence(event.target.value)} /></div>
          </div>
          <div className="form-row">
            <div className="form-field"><label>Nationalité</label><input value={guarantorNationality} onChange={(event) => setGuarantorNationality(event.target.value)} placeholder="Guinéenne" /></div>
            <div className="form-field"><label>N° CIN</label><input value={guarantorCin} onChange={(event) => setGuarantorCin(event.target.value)} /></div>
          </div>
          <div className="form-field"><label>CIN valable jusqu’au</label><input type="date" value={guarantorCinValidUntil} onChange={(event) => setGuarantorCinValidUntil(event.target.value)} /></div>
        </>
      )}
      <div className="form-actions"><button type="submit" className="btn-primary" disabled={submitting}>{submitting ? 'Création...' : 'Créer le bail'}</button></div>
    </form>
  )
}

function RenewLeaseForm({ leaseId, currentEndDate, onDone }: { leaseId: number; currentEndDate: string; onDone: () => void }) {
  const [months, setMonths] = useState('12')
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const res = await fetch(`/api/baux/${leaseId}/renouveler`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ months, date: date || undefined }),
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error ?? 'Une erreur est survenue.')
        return
      }
      onDone()
    } catch {
      setError('Connexion instable — impossible de contacter le serveur. Réessayez.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && <p className="form-error">{error}</p>}
      <p className="section-subtitle">Fin actuelle : <strong>{currentEndDate}</strong></p>
      <div className="form-row">
        <div className="form-field"><label>Mois supplémentaires</label><input required type="number" min="1" value={months} onChange={(event) => setMonths(event.target.value)} /></div>
        <div className="form-field"><label>Date du renouvellement</label><input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></div>
      </div>
      <div className="form-actions"><button type="submit" className="btn-primary" disabled={submitting}>{submitting ? 'Renouvellement...' : 'Renouveler le bail'}</button></div>
    </form>
  )
}

function EndLeaseForm({ lease, onDone }: { lease: ActiveLease; onDone: () => void }) {
  const [depositReturnedAmount, setDepositReturnedAmount] = useState(String(lease.depositAmount))
  const [depositNotes, setDepositNotes] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const res = await fetch(`/api/baux/${lease.id}/terminer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ depositReturnedAmount, depositNotes }),
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error ?? 'Une erreur est survenue.')
        return
      }
      onDone()
    } catch {
      setError('Connexion instable — impossible de contacter le serveur. Réessayez.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && <p className="form-error">{error}</p>}
      <p className="section-subtitle">Caution perçue : <strong>{lease.depositAmountFormatted}</strong></p>
      <div className="form-field">
        <label>Montant de la caution restitué</label>
        <input required type="number" min="0" max={lease.depositAmount} value={depositReturnedAmount} onChange={(event) => setDepositReturnedAmount(event.target.value)} />
      </div>
      <div className="form-field"><label>Motif de retenue (optionnel)</label><input value={depositNotes} onChange={(event) => setDepositNotes(event.target.value)} placeholder="Ex : réparations, loyer impayé..." /></div>
      <div className="form-actions"><button type="submit" className="btn-primary" disabled={submitting}>{submitting ? 'Clôture...' : 'Terminer le bail'}</button></div>
    </form>
  )
}

function EditLeaseRentForm({ lease, onDone }: { lease: ActiveLease; onDone: () => void }) {
  const [monthlyRent, setMonthlyRent] = useState(String(lease.monthlyRent))
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const res = await fetch(`/api/baux/${lease.id}/loyer-montant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ monthlyRent }),
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error ?? 'Une erreur est survenue.')
        return
      }
      onDone()
    } catch {
      setError('Connexion instable — impossible de contacter le serveur. Réessayez.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && <p className="form-error">{error}</p>}
      <p className="section-subtitle">Loyer actuel : <strong>{lease.monthlyRentFormatted}</strong></p>
      <div className="form-field"><label>Nouveau loyer mensuel</label><input required type="number" min="1" value={monthlyRent} onChange={(event) => setMonthlyRent(event.target.value)} /></div>
      <p className="section-subtitle" style={{ fontSize: 11 }}>S’applique aux prochains loyers enregistrés pour ce bail — les périodes déjà enregistrées gardent leur montant d’origine.</p>
      <div className="form-actions"><button type="submit" className="btn-primary" disabled={submitting}>{submitting ? 'Mise à jour...' : 'Mettre à jour le loyer'}</button></div>
    </form>
  )
}

function EditUnitRentForm({ unit, onDone }: { unit: Unit; onDone: () => void }) {
  const [monthlyRent, setMonthlyRent] = useState(String(unit.monthlyRent))
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const res = await fetch(`/api/logements/${unit.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ monthlyRent }),
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error ?? 'Une erreur est survenue.')
        return
      }
      onDone()
    } catch {
      setError('Connexion instable — impossible de contacter le serveur. Réessayez.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && <p className="form-error">{error}</p>}
      <p className="section-subtitle">Loyer actuel : <strong>{unit.monthlyRentFormatted}</strong></p>
      <div className="form-field"><label>Nouveau loyer de base</label><input required type="number" min="1" value={monthlyRent} onChange={(event) => setMonthlyRent(event.target.value)} /></div>
      {unit.activeLease && (
        <p className="section-subtitle" style={{ fontSize: 11 }}>
          Ce logement est occupé — ce loyer de base ne s’appliquera qu’au prochain bail. Pour changer ce que paie le locataire actuel, utilisez « Modifier le loyer » sur son bail.
        </p>
      )}
      <div className="form-actions"><button type="submit" className="btn-primary" disabled={submitting}>{submitting ? 'Mise à jour...' : 'Mettre à jour le loyer'}</button></div>
    </form>
  )
}

function NewBuildingExpenseForm({ buildings, onCreated }: { buildings: Building[]; onCreated: () => void }) {
  const [buildingId, setBuildingId] = useState('')
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [category, setCategory] = useState('')
  const [amount, setAmount] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const res = await fetch('/api/immeubles/depenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ buildingId: buildingId || null, date, category, amount, notes }),
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error ?? 'Une erreur est survenue.')
        return
      }
      onCreated()
    } catch {
      setError('Connexion instable — impossible de contacter le serveur. Réessayez.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && <p className="form-error">{error}</p>}
      <div className="form-field">
        <label>Immeuble concerné (optionnel)</label>
        <select value={buildingId} onChange={(event) => setBuildingId(event.target.value)}>
          <option value="">Dépense générale</option>
          {buildings.map((building) => <option key={building.id} value={building.id}>{building.name}</option>)}
        </select>
      </div>
      <div className="form-row">
        <div className="form-field"><label>Date</label><input required type="date" value={date} onChange={(event) => setDate(event.target.value)} /></div>
        <div className="form-field"><label>Catégorie</label><input required value={category} onChange={(event) => setCategory(event.target.value)} placeholder="Ex : Plomberie, Électricité, Taxes" /></div>
      </div>
      <div className="form-field"><label>Montant (GNF)</label><input required type="number" min="1" value={amount} onChange={(event) => setAmount(event.target.value)} /></div>
      <div className="form-field"><label>Notes (optionnel)</label><input value={notes} onChange={(event) => setNotes(event.target.value)} /></div>
      <div className="form-actions"><button type="submit" className="btn-primary" disabled={submitting}>{submitting ? 'Enregistrement...' : 'Enregistrer la dépense'}</button></div>
    </form>
  )
}

function EditBuildingExpenseForm({ expense, buildings, onSaved }: { expense: Expense; buildings: Building[]; onSaved: () => void }) {
  const [buildingId, setBuildingId] = useState(expense.buildingId ? String(expense.buildingId) : '')
  const [date, setDate] = useState(expense.date)
  const [category, setCategory] = useState(expense.category)
  const [amount, setAmount] = useState(String(expense.amount))
  const [notes, setNotes] = useState(expense.notes ?? '')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const res = await fetch(`/api/immeubles/depenses/${expense.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ buildingId: buildingId || null, date, category, amount, notes, reason: reason || undefined }),
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error ?? 'Une erreur est survenue.')
        return
      }
      onSaved()
    } catch {
      setError('Connexion instable — impossible de contacter le serveur. Réessayez.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && <p className="form-error">{error}</p>}
      <div className="form-field">
        <label>Immeuble concerné (optionnel)</label>
        <select value={buildingId} onChange={(event) => setBuildingId(event.target.value)}>
          <option value="">Dépense générale</option>
          {buildings.map((building) => <option key={building.id} value={building.id}>{building.name}</option>)}
        </select>
      </div>
      <div className="form-row">
        <div className="form-field"><label>Date</label><input required type="date" value={date} onChange={(event) => setDate(event.target.value)} /></div>
        <div className="form-field"><label>Catégorie</label><input required value={category} onChange={(event) => setCategory(event.target.value)} /></div>
      </div>
      <div className="form-field"><label>Montant (GNF)</label><input required type="number" min="1" value={amount} onChange={(event) => setAmount(event.target.value)} /></div>
      <div className="form-field"><label>Notes (optionnel)</label><input value={notes} onChange={(event) => setNotes(event.target.value)} /></div>
      <div className="form-field"><label>Motif de la correction (optionnel)</label><input value={reason} onChange={(event) => setReason(event.target.value)} /></div>
      <div className="form-actions"><button type="submit" className="btn-primary" disabled={submitting}>{submitting ? 'Enregistrement...' : 'Enregistrer les modifications'}</button></div>
    </form>
  )
}

function DeleteBuildingExpenseConfirm({ expense, onClose, onDone }: { expense: Expense; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleDelete() {
    setError('')
    setSubmitting(true)
    try {
      const res = await fetch(`/api/immeubles/depenses/${expense.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reason || undefined }),
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error ?? 'Une erreur est survenue.')
        return
      }
      onDone()
    } catch {
      setError('Connexion instable — impossible de contacter le serveur. Réessayez.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      {error && <p className="form-error">{error}</p>}
      <p className="section-subtitle">Cette dépense ({expense.amountFormatted}) reste visible en base (avec qui et quand) à des fins d’audit, mais disparaît de la liste et des totaux.</p>
      <div className="form-field"><label>Motif (optionnel)</label><input value={reason} onChange={(event) => setReason(event.target.value)} /></div>
      <div className="form-actions">
        <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>Garder la dépense</button>
        <button type="button" className="btn-primary" onClick={handleDelete} disabled={submitting}>{submitting ? 'Suppression...' : 'Supprimer la dépense'}</button>
      </div>
    </div>
  )
}

function RecordRentForm({ lease, period, onSaved }: { lease: ActiveLease; period: string; onSaved: () => void }) {
  const [amount, setAmount] = useState('')
  const [paidDate, setPaidDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const res = await fetch(`/api/baux/${lease.id}/loyers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ period, status: 'paid', amount: amount || undefined, paidDate }),
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error ?? 'Une erreur est survenue.')
        return
      }
      onSaved()
    } catch {
      setError('Connexion instable — impossible de contacter le serveur. Réessayez.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && <p className="form-error">{error}</p>}
      <p className="section-subtitle">Loyer de base : <strong>{lease.monthlyRentFormatted}</strong> — période {periodToFrenchLabel(period)}.</p>
      <div className="form-field">
        <label>Montant personnalisé (optionnel)</label>
        <input type="number" min="0" placeholder={String(lease.monthlyRent)} value={amount} onChange={(event) => setAmount(event.target.value)} />
      </div>
      <div className="form-field"><label>Date de paiement</label><input required type="date" value={paidDate} onChange={(event) => setPaidDate(event.target.value)} /></div>
      <div className="form-actions"><button type="submit" className="btn-primary" disabled={submitting}>{submitting ? 'Enregistrement...' : 'Enregistrer le loyer'}</button></div>
    </form>
  )
}

export function ImmoView() {
  const [data, setData] = useState<Data | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tenantOptions, setTenantOptions] = useState<TenantOption[]>([])
  const [buildingModalOpen, setBuildingModalOpen] = useState(false)
  const [unitBuilding, setUnitBuilding] = useState<Building | null>(null)
  const [leaseUnit, setLeaseUnit] = useState<Unit | null>(null)
  const [renewingLease, setRenewingLease] = useState<{ id: number; endDate: string } | null>(null)
  const [endingLease, setEndingLease] = useState<ActiveLease | null>(null)
  const [editingLeaseRent, setEditingLeaseRent] = useState<ActiveLease | null>(null)
  const [editingUnitRent, setEditingUnitRent] = useState<Unit | null>(null)
  const [expenseModalOpen, setExpenseModalOpen] = useState(false)
  const [recordingRentLease, setRecordingRentLease] = useState<ActiveLease | null>(null)
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null)
  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [period, setPeriod] = useState(currentPeriod())

  useEffect(() => {
    setLoading(true)
    setError('')
    fetchJson<Data>('/api/immeubles')
      .then((json) => setData(json))
      .catch((err) => setError(err instanceof Error ? err.message : 'Erreur inconnue.'))
      .finally(() => setLoading(false))
    fetchJson<{ tenants: TenantOption[] }>('/api/locataires').then((json) => setTenantOptions(json.tenants)).catch(() => {})
  }, [refreshKey])

  function shiftPeriod(delta: number) {
    const [year, month] = period.split('-').map(Number)
    const next = new Date(year, month - 1 + delta, 1)
    setPeriod(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`)
  }

  async function endLease(lease: ActiveLease) {
    // A lease with no deposit has nothing to settle — end it directly, no need to interrupt the
    // admin with a modal asking about a caution that was never taken.
    if (lease.depositAmount <= 0) {
      await fetch(`/api/baux/${lease.id}/terminer`, { method: 'POST' })
      setRefreshKey((key) => key + 1)
      return
    }
    setEndingLease(lease)
  }

  async function setRentStatus(leaseId: number, status: 'paid' | 'late' | 'unpaid') {
    await fetch(`/api/baux/${leaseId}/loyers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ period, status }),
    })
    setRefreshKey((key) => key + 1)
  }

  return (
    <AppShell breadcrumb="Immo" section="Immeubles">
      <section className="page-heading">
        <div><p className="eyebrow">IMMO</p><h1>Immeubles <span>et locataires</span></h1><p className="heading-subtitle">Logements, baux et suivi des loyers du mois.</p></div>
      </section>

      {error && <LoadError message={error} onRetry={() => setRefreshKey((key) => key + 1)} />}

      <section className="metrics-grid" aria-label="Indicateurs immobilier">
        <MetricCard label="Loyers encaissés" value={data?.summary.rentCollectedFormatted ?? '—'} icon={Banknote} tone="green" />
        <MetricCard label="Total dépenses" value={data?.summary.totalExpensesFormatted ?? '—'} icon={TrendingDown} tone="orange" />
        <MetricCard label="Résultat net" value={data?.summary.netFormatted ?? '—'} icon={TrendingUp} tone={data && data.summary.net < 0 ? 'orange' : 'navy'} />
        <MetricCard label="Taux d'occupation" value={data ? `${data.summary.occupancyRate}% (${data.summary.occupiedCount}/${data.summary.unitsTotal})` : '—'} icon={Building2} tone="blue" />
      </section>

      {(data?.upcomingDeadlines ?? []).length > 0 && (
        <section className="table-panel" style={{ marginBottom: 20, borderColor: 'var(--orange)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 16px', fontWeight: 700, color: 'var(--orange)' }}>
            <AlertTriangle size={15} /> Échéances à venir (7 prochains jours)
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Logement</th><th>Locataire</th><th>Fin de bail</th><th></th></tr></thead>
              <tbody>
                {(data?.upcomingDeadlines ?? []).map((deadline) => (
                  <tr key={deadline.leaseId}>
                    <td data-label="Logement">{deadline.buildingName} — {deadline.unitLabel}</td>
                    <td data-label="Locataire">{deadline.tenantName}</td>
                    <td data-label="Fin de bail">{deadline.endDate} {deadline.daysRemaining <= 0 ? <span className="badge badge-red">En retard</span> : <span className="badge badge-orange">Dans {deadline.daysRemaining} j</span>}</td>
                    <td><button className="btn-ghost" onClick={() => setRenewingLease({ id: deadline.leaseId, endDate: deadline.endDate })}><RefreshCw size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />Renouveler</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {(data?.unpaidRent ?? []).length > 0 && (
        <section className="table-panel" style={{ marginBottom: 20, borderColor: 'var(--red)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 16px', fontWeight: 700, color: 'var(--red)' }}>
            <AlertTriangle size={15} /> Loyers impayés — {(data?.unpaidRent ?? [])[0]?.period}
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Logement</th><th>Locataire</th><th>Montant</th><th>Retard</th></tr></thead>
              <tbody>
                {(data?.unpaidRent ?? []).map((unpaid) => (
                  <tr key={unpaid.leaseId}>
                    <td data-label="Logement">{unpaid.buildingName} — {unpaid.unitLabel}</td>
                    <td data-label="Locataire">{unpaid.tenantName}</td>
                    <td data-label="Montant">{unpaid.amountFormatted}</td>
                    <td data-label="Retard"><span className="badge badge-red">{unpaid.daysOverdue} j</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="toolbar-panel">
        <div className="date-range-row">
          <button type="button" className="btn-ghost" onClick={() => shiftPeriod(-1)} title="Mois précédent">◀</button>
          <input
            type="month"
            value={period}
            onChange={(event) => event.target.value && setPeriod(event.target.value)}
            style={{ border: '1px solid var(--border)', background: 'var(--card)', borderRadius: 6, height: 35, padding: '0 10px', color: 'var(--text)', fontSize: 11, fontWeight: 700 }}
          />
          <button type="button" className="btn-ghost" onClick={() => shiftPeriod(1)} title="Mois suivant">▶</button>
          {period !== currentPeriod() && (
            <button type="button" className="btn-ghost" onClick={() => setPeriod(currentPeriod())}>Aujourd’hui</button>
          )}
          <span style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 700, marginLeft: 4 }}>— Loyers de {periodToFrenchLabel(period)}</span>
        </div>
        <span className="toolbar-spacer" />
        <button className="btn-primary" onClick={() => setBuildingModalOpen(true)}><Plus size={14} /> Nouvel immeuble</button>
      </div>

      {(data?.buildings ?? []).map((building) => (
        <div key={building.id} className="table-panel" style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}><Building2 size={15} />{building.name} <span style={{ fontWeight: 400, color: 'var(--muted)' }}>— {building.address}</span></span>
            <button className="btn-ghost" onClick={() => setUnitBuilding(building)}><Plus size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />Logement</button>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr><th>Logement</th><th>Étage</th><th>Loyer</th><th>Statut</th><th>Locataire</th><th>Fin de bail</th><th>Caution</th><th>Loyer {periodToFrenchLabel(period)}</th><th></th></tr>
              </thead>
              <tbody>
                {building.units.map((unit) => (
                  <tr key={unit.id}>
                    <td data-label="Logement"><span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Home size={13} color="var(--faint)" />{unit.label}</span></td>
                    <td data-label="Étage">{unit.floor}</td>
                    <td data-label="Loyer">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        {unit.activeLease ? unit.activeLease.monthlyRentFormatted : unit.monthlyRentFormatted}
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ padding: 2 }}
                          title={unit.activeLease ? 'Modifier le loyer de ce bail' : 'Modifier le loyer de base'}
                          onClick={() => (unit.activeLease ? setEditingLeaseRent(unit.activeLease) : setEditingUnitRent(unit))}
                        >
                          <Pencil size={12} />
                        </button>
                      </span>
                    </td>
                    <td data-label="Statut"><span className={`badge ${unit.status === 'occupied' ? 'badge-blue' : 'badge-green'}`}>{unit.status === 'occupied' ? 'Occupé' : 'Vacant'}</span></td>
                    <td data-label="Locataire">{unit.activeLease ? <Link href={`/immo/locataires/${unit.activeLease.tenantId}`}>{unit.activeLease.tenantName}</Link> : '—'}</td>
                    <td data-label="Fin de bail">{unit.activeLease?.endDate ?? '—'}</td>
                    <td data-label="Caution">{unit.activeLease && unit.activeLease.depositAmount > 0 ? unit.activeLease.depositAmountFormatted : '—'}</td>
                    <td data-label={`Loyer ${period}`}>
                      {unit.activeLease ? (() => {
                        const payment = unit.activeLease.payments.find((p) => p.period === period)
                        return (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <span className={`badge ${rentStatusBadge[payment?.status ?? 'unpaid']}`}>{rentStatusLabel[payment?.status ?? 'unpaid']}</span>
                            {payment?.status === 'paid' && (
                              <Link
                                href={`/immo/quittances/${payment.id}`}
                                target="_blank"
                                title="Voir la quittance"
                                className="btn-ghost"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 8px' }}
                              >
                                <FileText size={13} /> Quittance
                              </Link>
                            )}
                          </span>
                        )
                      })() : '—'}
                    </td>
                    <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {!unit.activeLease && <button className="btn-ghost" onClick={() => setLeaseUnit(unit)}>Louer</button>}
                      {unit.activeLease && (
                        <>
                          <button className="btn-ghost" onClick={() => setRecordingRentLease(unit.activeLease!)}><CheckCircle2 size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />Marquer payé</button>
                          <button className="btn-ghost" onClick={() => setRentStatus(unit.activeLease!.id, 'late')}>En retard</button>
                          <button className="btn-ghost" onClick={() => setRenewingLease({ id: unit.activeLease!.id, endDate: unit.activeLease!.endDate })}><RefreshCw size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />Renouveler</button>
                          <button className="btn-ghost" onClick={() => endLease(unit.activeLease!)}>Terminer le bail</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {building.units.length === 0 && <p className="table-empty">Aucun logement.</p>}
          </div>
        </div>
      ))}
      {!loading && (data?.buildings ?? []).length === 0 && <p className="table-empty">Aucun immeuble enregistré.</p>}

      <section className="page-heading" style={{ marginTop: 32 }}>
        <div><h1 style={{ fontSize: 18 }}>Dépenses</h1></div>
      </section>
      <div className="toolbar-panel">
        <p className="heading-subtitle">Entretien, réparations, taxes...</p>
        <button className="btn-primary" onClick={() => setExpenseModalOpen(true)}><ReceiptText size={14} /> Nouvelle dépense</button>
      </div>
      <div className="table-panel">
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>Date</th><th>Immeuble</th><th>Catégorie</th><th>Montant</th><th>Notes</th><th></th></tr></thead>
            <tbody>
              {(data?.expenses ?? []).map((expense) => (
                <tr key={expense.id}>
                  <td data-label="Date">{expense.date}</td>
                  <td data-label="Immeuble">{expense.buildingName}</td>
                  <td data-label="Catégorie">{expense.category}</td>
                  <td data-label="Montant">{expense.amountFormatted}</td>
                  <td data-label="Notes">{expense.notes ?? '—'}</td>
                  <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button className="btn-ghost" onClick={() => setEditingExpense(expense)}><Pencil size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />Modifier</button>
                    <button className="btn-ghost" onClick={() => setDeletingExpense(expense)}><Trash2 size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />Supprimer</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && (data?.expenses ?? []).length === 0 && <p className="table-empty">Aucune dépense enregistrée.</p>}
        </div>
      </div>

      <Modal open={buildingModalOpen} onClose={() => setBuildingModalOpen(false)} title="Nouvel immeuble" subtitle="Ajoutez un immeuble.">
        <NewBuildingForm onCreated={() => { setBuildingModalOpen(false); setRefreshKey((key) => key + 1) }} />
      </Modal>
      <Modal open={unitBuilding !== null} onClose={() => setUnitBuilding(null)} title={`Nouveau logement — ${unitBuilding?.name ?? ''}`} subtitle="Ajoutez un logement à cet immeuble.">
        {unitBuilding && <NewUnitForm building={unitBuilding} onCreated={() => { setUnitBuilding(null); setRefreshKey((key) => key + 1) }} />}
      </Modal>
      <Modal open={leaseUnit !== null} onClose={() => setLeaseUnit(null)} title={`Nouveau bail — ${leaseUnit?.label ?? ''}`} subtitle="Enregistrez un nouveau locataire.">
        {leaseUnit && <NewLeaseForm unit={leaseUnit} tenantOptions={tenantOptions} onCreated={() => { setLeaseUnit(null); setRefreshKey((key) => key + 1) }} />}
      </Modal>
      <Modal open={renewingLease !== null} onClose={() => setRenewingLease(null)} title="Renouveler le bail" subtitle="">
        {renewingLease && <RenewLeaseForm leaseId={renewingLease.id} currentEndDate={renewingLease.endDate} onDone={() => { setRenewingLease(null); setRefreshKey((key) => key + 1) }} />}
      </Modal>
      <Modal open={endingLease !== null} onClose={() => setEndingLease(null)} title="Terminer le bail" subtitle="Réglez la caution avant de libérer le logement.">
        {endingLease && <EndLeaseForm lease={endingLease} onDone={() => { setEndingLease(null); setRefreshKey((key) => key + 1) }} />}
      </Modal>
      <Modal open={editingLeaseRent !== null} onClose={() => setEditingLeaseRent(null)} title="Modifier le loyer" subtitle={editingLeaseRent?.tenantName ?? ''}>
        {editingLeaseRent && <EditLeaseRentForm lease={editingLeaseRent} onDone={() => { setEditingLeaseRent(null); setRefreshKey((key) => key + 1) }} />}
      </Modal>
      <Modal open={editingUnitRent !== null} onClose={() => setEditingUnitRent(null)} title="Modifier le loyer de base" subtitle={editingUnitRent?.label ?? ''}>
        {editingUnitRent && <EditUnitRentForm unit={editingUnitRent} onDone={() => { setEditingUnitRent(null); setRefreshKey((key) => key + 1) }} />}
      </Modal>
      <Modal open={expenseModalOpen} onClose={() => setExpenseModalOpen(false)} title="Nouvelle dépense" subtitle="Entretien, réparations, taxes...">
        <NewBuildingExpenseForm buildings={data?.buildings ?? []} onCreated={() => { setExpenseModalOpen(false); setRefreshKey((key) => key + 1) }} />
      </Modal>
      <Modal open={editingExpense !== null} onClose={() => setEditingExpense(null)} title="Modifier la dépense" subtitle="">
        {editingExpense && (
          <EditBuildingExpenseForm
            expense={editingExpense}
            buildings={data?.buildings ?? []}
            onSaved={() => { setEditingExpense(null); setRefreshKey((key) => key + 1) }}
          />
        )}
      </Modal>
      <Modal open={deletingExpense !== null} onClose={() => setDeletingExpense(null)} title="Supprimer cette dépense ?" subtitle="">
        {deletingExpense && (
          <DeleteBuildingExpenseConfirm
            expense={deletingExpense}
            onClose={() => setDeletingExpense(null)}
            onDone={() => { setDeletingExpense(null); setRefreshKey((key) => key + 1) }}
          />
        )}
      </Modal>
      <Modal open={recordingRentLease !== null} onClose={() => setRecordingRentLease(null)} title="Enregistrer le loyer" subtitle={recordingRentLease?.tenantName ?? ''}>
        {recordingRentLease && (
          <RecordRentForm
            lease={recordingRentLease}
            period={period}
            onSaved={() => { setRecordingRentLease(null); setRefreshKey((key) => key + 1) }}
          />
        )}
      </Modal>
    </AppShell>
  )
}
