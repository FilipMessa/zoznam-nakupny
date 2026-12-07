import { Box, Flex } from '@chakra-ui/react'
import type { ReactNode } from 'react'
import { OfflineStrip } from './OfflineStrip'

// The one viewport-tall box of the app: the offline strip on top, the
// current screen in what is left. Screens fill it with `h="full"` (never
// `100dvh`), and the non-portalled overlays anchor to the screen box, so
// the strip pushes everything down and stays visible above all of it.
export function AppFrame({ children }: { children: ReactNode }) {
  return (
    <Flex direction="column" h="100dvh" minH="0">
      <OfflineStrip />
      <Box position="relative" flex="1 1 0" minH="0" overflow="hidden">
        {children}
      </Box>
    </Flex>
  )
}
