// Draft for rook-dashboard: src/app/api/sarp/route.ts  (read-only)
import fs from 'node:fs/promises'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
const FILE = process.env.SARP_DASHBOARD_FILE || '/var/lib/rook-dashboard/sarp/sarp-dashboard-v1.json'

export async function GET() {
  try {
    const data = JSON.parse(await fs.readFile(FILE, 'utf8'))
    if (data?.schema !== 'sarp-dashboard-v1') throw new Error('unexpected schema')
    return NextResponse.json({ status: 'ok', data })
  } catch (error: any) {
    return NextResponse.json({ status: 'error', message: `SARP-Snapshot nicht lesbar: ${error.message}` }, { status: 503 })
  }
}
