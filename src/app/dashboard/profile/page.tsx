import { auth } from "@/auth"
import { getProfile } from "@/server/services/profile"
import { listAccounts } from "@/server/services/accounts"
import { listMyReports } from "@/server/services/problemReports"
import { isAdminUser } from "@/server/admin"
import ProfileClient from "./ProfileClient"

export default async function ProfilePage() {
  const session = await auth()
  const userId = session!.user!.id!

  const [user, allAccounts, reports, admin] = await Promise.all([
    getProfile(userId),
    listAccounts(userId),
    listMyReports(userId),
    isAdminUser(userId),
  ])
  const accounts = allAccounts.map(a => ({ id: a.id, name: a.name })).sort((x, y) => x.name.localeCompare(y.name))

  return (
    <ProfileClient
      initialSettings={{
        budgetCarryOver: user?.budgetCarryOver ?? false,
        notifSubscriptions: user?.notifSubscriptions ?? true,
        notifInactivity: user?.notifInactivity ?? true,
        notifBudget: user?.notifBudget ?? true,
        notifWeekly: user?.notifWeekly ?? true,
        hideAmountsOnStart: user?.hideAmountsOnStart ?? false,
        defaultAccountId: user?.defaultAccountId ?? null,
        country: user?.country ?? null,
      }}
      accounts={accounts}
      hasPassword={user.hasPassword}
      reports={reports}
      isAdmin={admin}
    />
  )
}
