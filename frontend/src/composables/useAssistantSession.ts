import { useAuthStore } from '@/stores/auth'

export function useAssistantSession() {
  const auth = useAuthStore()
  const room = auth.user?.roomNumber
  const sessionToken = auth.token
  const controller = new AbortController()
  const cancel = () => controller.abort()
  onBeforeRouteLeave(cancel)
  onBeforeUnmount(cancel)
  watch(() => [auth.token, auth.user?.roomNumber], cancel, { flush: 'sync' })

  function session() {
    if (!room || !sessionToken || controller.signal.aborted ||
        auth.getTokenFromCookie() !== sessionToken) {
      cancel()
      throw Error('会话已结束')
    }
    return { sessionToken, signal: controller.signal }
  }
  return session
}
