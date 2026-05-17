import { NextResponse } from 'next/server'
import { getSession } from '../../../../../lib/auth/sessionGuard'
import { ROLES } from '../../../../../config/roles'
import {
  fetchOfferingInfo,
  fetchOfferingGrades,
  approveOfferingGrades,
  rejectOfferingGrades,
} from '../../../../(super-admin)/super-admin/grade-oversight/grade-status/services/gradeStatusService'

async function ensureSuperAdmin() {
  const session = await getSession()
  if (!session) return NextResponse.json({ message: 'Unauthorized.' }, { status: 401 })
  if (session.role !== ROLES.SUPER_ADMIN) return NextResponse.json({ message: 'Forbidden.' }, { status: 403 })
  return null
}

export async function GET(request) {
  const denied = await ensureSuperAdmin()
  if (denied) return denied

  const { searchParams } = new URL(request.url)
  const offeringId = searchParams.get('offeringId')

  if (!offeringId) {
    return NextResponse.json({ message: 'offeringId is required.' }, { status: 400 })
  }

  try {
    const [info, grades] = await Promise.all([
      fetchOfferingInfo(offeringId),
      fetchOfferingGrades(offeringId),
    ])
    return NextResponse.json({ info, grades })
  } catch (err) {
    console.error('[api/grade-status][GET]', err)
    return NextResponse.json({ message: 'Failed to load grades.' }, { status: 500 })
  }
}

export async function POST(request) {
  const denied = await ensureSuperAdmin()
  if (denied) return denied

  let body
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ message: 'Invalid JSON body.' }, { status: 400 })
  }

  const { action, offeringId, reason } = body

  if (!offeringId || !action) {
    return NextResponse.json({ message: 'offeringId and action are required.' }, { status: 400 })
  }

  if (!['approve', 'reject'].includes(action)) {
    return NextResponse.json({ message: 'action must be approve or reject.' }, { status: 400 })
  }

  if (action === 'reject' && !reason?.trim()) {
    return NextResponse.json({ message: 'A reason is required when returning grades.' }, { status: 400 })
  }

  try {
    if (action === 'approve') {
      await approveOfferingGrades(offeringId)
    } else {
      await rejectOfferingGrades(offeringId, reason.trim())
    }
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[api/grade-status][POST]', err)
    return NextResponse.json({ message: err?.message || 'Action failed. Please try again.' }, { status: 500 })
  }
}
