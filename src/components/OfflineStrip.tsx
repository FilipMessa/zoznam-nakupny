import { Flex } from '@chakra-ui/react'
import { WifiOff } from 'lucide-react'
import { useOnlineStatus } from '@/lib/useOnlineStatus'

export const OFFLINE_MESSAGE = 'Ste offline'

// The app-wide "you are offline" signal: a thin strip above whatever screen
// is showing, there only while the browser reports no connection. The
// status region itself stays mounted so screen readers announce the text
// when it appears.
export function OfflineStrip() {
  const isOnline = useOnlineStatus()

  return (
    <Flex
      role="status"
      flex="0 0 auto"
      alignItems="center"
      justifyContent="center"
      gap="6px"
      bg="fg.secondary"
      color="bg"
      fontSize="0.8125rem"
      fontWeight="800"
      lineHeight="1.2"
      {...(!isOnline && {
        padding: '6px 16px',
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 6px)',
      })}
    >
      {!isOnline && (
        <>
          <WifiOff size={14} aria-hidden="true" />
          {OFFLINE_MESSAGE}
        </>
      )}
    </Flex>
  )
}
