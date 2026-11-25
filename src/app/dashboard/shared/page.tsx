import { auth } from "@/auth"
import { listSplits, recentExpensesForSplit } from "@/server/services/splits"
import { listAccounts } from "@/server/services/accounts"
import SharedClient from "./SharedClient"

export default async function SharedPage() {
  const session = await auth()
  const userId = session!.user!.id!
  const [splits, accounts, recent] = await Promise.all([listSplits(userId), listAccounts(userId), recentExpensesForSplit(userId)])

  return (
    <div className="max-w-2xl mx-auto px-4 lg:px-8 py-6 lg:py-8">
      <SharedClient initial={splits} accounts={accounts.map(a => ({ id: a.id, name: a.name }))} recent={recent} />
    </div>
  )
}
