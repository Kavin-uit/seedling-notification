import type { NotificationScenario } from '../types/notification'
import { getNotificationTiming } from './notificationTiming'

export interface TestCaseGroup {
  title: string
  points: string[]
}

/**
 * Builds the list of scenarios QA should test for one notification, derived from the
 * scenario's own data (event, trigger, channels, CTA) and its delivery timing.
 */
export function getTestCases(scenario: NotificationScenario | null): TestCaseGroup[] {
  if (!scenario) return []

  const event = scenario.governanceEvent || 'this event'
  const timing = getNotificationTiming(scenario)
  const groups: TestCaseGroup[] = []

  const trigger: string[] = [
    `Perform the action for "${event}" and confirm the notification is created`,
    'Confirm it is sent only once per action (no duplicates)',
    'Confirm it is NOT sent when the action does not happen or fails',
    'Confirm the right user receives it' + (scenario.audience ? ` (${scenario.audience})` : ''),
    'Confirm other users do not receive it',
  ]
  groups.push({ title: 'Trigger', points: trigger })

  const navigation: string[] = []
  if (scenario.cta) {
    navigation.push(`In-App tap: ${scenario.cta}`)
    navigation.push(`Push tap: ${scenario.cta}`)
    navigation.push(`Email button: ${scenario.cta}`)
  } else {
    navigation.push('Tapping the notification opens the correct screen')
  }
  navigation.push('Navigation works when the app is closed, in background and open')
  navigation.push('Navigation works when the user is logged out (login, then the right screen)')
  groups.push({ title: 'Navigation', points: navigation })

  const delivery: string[] = []
  if (timing.fullSchedule) delivery.push(`Timing: ${timing.fullSchedule}`)
  if (timing.quietHoursStatus) delivery.push(`Quiet Hours: ${timing.quietHoursStatus}`)
  if (/batch|15m/i.test(timing.badgeLabel)) {
    delivery.push('Trigger several times within 15 minutes and confirm they roll up into one notification with the correct count')
  }
  delivery.push('Push disabled by the user: email and in-app still arrive')
  delivery.push('Email opted out: push and in-app still arrive')
  groups.push({ title: 'Delivery', points: delivery })

  return groups
}
